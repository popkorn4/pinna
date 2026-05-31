import Anthropic from "@anthropic-ai/sdk";

import { prisma } from "@/lib/db/prisma";
import { assertBoardAccess } from "@/lib/auth/permissions";
import { buildSystemPrompt } from "@/lib/ai/system-prompt";
import {
  type AiToolContext,
  executeTool,
  getToolDefinitions,
} from "@/lib/ai/tools";

const SONNET = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";
const HAIKU = process.env.ANTHROPIC_HAIKU_MODEL || "claude-haiku-4-5-20251001";

// Простые запросы (короткие, без глаголов действий) → Haiku. Остальное → Sonnet.
function selectModel(message: string): string {
  const actionWords =
    /создай|сделай|перенеси|удали|добавь|обнови|перемести|архивируй|создать|удалить|переместить|добавить|обновить/i;
  if (message.length < 100 && !actionWords.test(message)) return HAIKU;
  return SONNET;
}

const MAX_ITERATIONS = 10;

export type AgentStreamEvent =
  | { type: "text_delta"; text: string }
  | { type: "tool_call_start"; tool: string; input: Record<string, unknown> }
  | { type: "tool_call_result"; tool: string; result: unknown }
  | { type: "pending_action"; action_id: string; summary: string }
  | { type: "done"; usage?: Record<string, number> }
  | { type: "error"; message: string };

type RunInput = {
  conversationId: string;
  userId: string;
  boardId: string;
  userMessage: string;
};

/**
 * Главный цикл агента: загружает историю → шлёт в Claude → выполняет
 * tool_use'ы → повторяет до stop_reason: end_turn (или max iterations).
 *
 * Роутинг моделей: короткие информационные запросы → Haiku, остальное → Sonnet.
 * Prompt caching: системный промпт и определения инструментов помечены ephemeral.
 * Логирование: по завершению пишет AiUsageLog с итоговым расходом токенов.
 */
export async function* runAgent(input: RunInput): AsyncGenerator<AgentStreamEvent> {
  if (!process.env.ANTHROPIC_API_KEY) {
    yield {
      type: "error",
      message: "ANTHROPIC_API_KEY не задан в .env.local",
    };
    return;
  }

  await prisma.aiMessage.create({
    data: {
      conversationId: input.conversationId,
      role: "USER",
      content: input.userMessage,
    },
  });

  await assertBoardAccess(input.userId, input.boardId);
  const myRole = await prisma.boardMember.findUnique({
    where: {
      boardId_userId: { boardId: input.boardId, userId: input.userId },
    },
    select: { role: true, user: { select: { name: true, email: true } } },
  });
  if (!myRole) {
    yield { type: "error", message: "Нет доступа к доске" };
    return;
  }

  const systemText = await buildSystemPrompt({
    boardId: input.boardId,
    user: { name: myRole.user.name, email: myRole.user.email },
    role: myRole.role,
  });

  // Системный промпт с кэшированием — весь блок помечается ephemeral.
  // Кэш живёт 5 минут; при повторном запросе с тем же контекстом входные
  // токены не тарифицируются повторно.
  const systemWithCache: Anthropic.TextBlockParam[] = [
    {
      type: "text",
      text: systemText,
      cache_control: { type: "ephemeral" },
    },
  ];

  const recentMessages = await prisma.aiMessage.findMany({
    where: { conversationId: input.conversationId },
    orderBy: { createdAt: "asc" },
    take: 40,
    select: { role: true, content: true, toolCalls: true, toolResults: true },
  });

  type Block =
    | { type: "text"; text: string }
    | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
    | { type: "tool_result"; tool_use_id: string; content: string };
  const messages: Anthropic.MessageParam[] = [];
  for (const m of recentMessages) {
    if (m.role === "USER") {
      messages.push({ role: "user", content: m.content });
    } else if (m.role === "ASSISTANT") {
      const blocks: Block[] = [];
      if (m.content) blocks.push({ type: "text", text: m.content });
      if (m.toolCalls && Array.isArray(m.toolCalls)) {
        for (const tc of m.toolCalls as Array<{
          id: string;
          name: string;
          input: Record<string, unknown>;
        }>) {
          blocks.push({
            type: "tool_use",
            id: tc.id,
            name: tc.name,
            input: tc.input,
          });
        }
      }
      messages.push({ role: "assistant", content: blocks as never });
    } else if (m.role === "TOOL") {
      const results = (m.toolResults ?? []) as Array<{
        tool_use_id: string;
        content: string;
      }>;
      messages.push({
        role: "user",
        content: results.map((r) => ({
          type: "tool_result" as const,
          tool_use_id: r.tool_use_id,
          content: r.content,
        })) as never,
      });
    }
  }

  const client = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
    ...(process.env.ANTHROPIC_BASE_URL
      ? { baseURL: process.env.ANTHROPIC_BASE_URL }
      : {}),
  });

  const rawTools = getToolDefinitions();
  // Помечаем последний инструмент для кэширования всего списка.
  const toolsWithCache = rawTools.map((tool, idx) =>
    idx === rawTools.length - 1
      ? { ...tool, cache_control: { type: "ephemeral" as const } }
      : tool,
  );

  const ctx: AiToolContext = { userId: input.userId, boardId: input.boardId };
  const model = selectModel(input.userMessage);
  // Haiku не поддерживает extended thinking
  const useThinking = model !== HAIKU;

  let iteration = 0;
  const totalUsage = { input: 0, output: 0 };

  while (iteration < MAX_ITERATIONS) {
    iteration++;

    const stream = client.messages.stream({
      model,
      max_tokens: 2000,
      system: systemWithCache as never,
      tools: toolsWithCache as never,
      messages,
      ...(useThinking ? { thinking: { type: "adaptive" } as never } : {}),
    });

    for await (const event of stream) {
      if (
        event.type === "content_block_delta" &&
        event.delta.type === "text_delta"
      ) {
        yield { type: "text_delta", text: event.delta.text };
      }
    }

    const finalMessage = await stream.finalMessage();
    totalUsage.input += finalMessage.usage.input_tokens;
    totalUsage.output += finalMessage.usage.output_tokens;

    const toolUses: Array<{
      id: string;
      name: string;
      input: Record<string, unknown>;
    }> = [];
    let assistantText = "";
    for (const block of finalMessage.content) {
      if (block.type === "text") assistantText += block.text;
      if (block.type === "tool_use") {
        toolUses.push({
          id: block.id,
          name: block.name,
          input: block.input as Record<string, unknown>,
        });
      }
    }

    await prisma.aiMessage.create({
      data: {
        conversationId: input.conversationId,
        role: "ASSISTANT",
        content: assistantText,
        ...(toolUses.length > 0
          ? { toolCalls: toolUses as unknown as object }
          : {}),
      },
    });

    if (toolUses.length === 0 || finalMessage.stop_reason === "end_turn") {
      // Сохраняем расход токенов в лог
      await prisma.aiUsageLog.create({
        data: {
          userId: input.userId,
          boardId: input.boardId,
          model,
          inputTokens: totalUsage.input,
          outputTokens: totalUsage.output,
        },
      });
      yield { type: "done", usage: totalUsage };
      return;
    }

    const assistantBlocks: Block[] = [];
    if (assistantText) assistantBlocks.push({ type: "text", text: assistantText });
    for (const tu of toolUses) {
      assistantBlocks.push({
        type: "tool_use",
        id: tu.id,
        name: tu.name,
        input: tu.input,
      });
    }
    messages.push({ role: "assistant", content: assistantBlocks as never });

    const toolResults: Array<{ tool_use_id: string; content: string }> = [];
    for (const tu of toolUses) {
      yield { type: "tool_call_start", tool: tu.name, input: tu.input };
      const r = await executeTool(tu.name, tu.input, ctx);
      yield { type: "tool_call_result", tool: tu.name, result: r };

      if (
        r.ok &&
        typeof r.data === "object" &&
        r.data !== null &&
        "status" in r.data &&
        (r.data as { status?: string }).status === "pending_confirmation"
      ) {
        const d = r.data as unknown as {
          action_id: string;
          summary: string;
        };
        yield {
          type: "pending_action",
          action_id: d.action_id,
          summary: d.summary,
        };
      }

      toolResults.push({
        tool_use_id: tu.id,
        content: JSON.stringify(r),
      });
    }

    await prisma.aiMessage.create({
      data: {
        conversationId: input.conversationId,
        role: "TOOL",
        content: "",
        toolResults,
      },
    });

    messages.push({
      role: "user",
      content: toolResults.map((r) => ({
        type: "tool_result" as const,
        tool_use_id: r.tool_use_id,
        content: r.content,
      })) as never,
    });
  }

  // Если вышли по max iterations — тоже логируем
  await prisma.aiUsageLog.create({
    data: {
      userId: input.userId,
      boardId: input.boardId,
      model,
      inputTokens: totalUsage.input,
      outputTokens: totalUsage.output,
    },
  });
  yield { type: "done", usage: totalUsage };
}
