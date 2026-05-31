import "server-only";
import type { PlanTier } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getPlanLimits, type PlanLimits } from "@/lib/plans";

export async function getUserPlan(userId: string): Promise<PlanTier> {
  try {
    const sub = await prisma.userSubscription.findUnique({
      where: { userId },
      select: { plan: true, expiresAt: true, isLifetime: true, source: true },
    });
    if (!sub) return "FREE";
    // Пожизненный или comped premim — никогда не истекает
    if (sub.isLifetime || sub.source === "GRANDFATHERED" || sub.source === "WHITELIST") {
      return sub.plan;
    }
    // Если срок истёк — откатываем на FREE
    if (sub.expiresAt && sub.expiresAt < new Date()) return "FREE";
    return sub.plan;
  } catch {
    // Fallback: если БД недоступна — показываем FREE, не крашим страницу
    return "FREE";
  }
}

export async function getUserLimits(userId: string): Promise<PlanLimits> {
  const plan = await getUserPlan(userId);
  return getPlanLimits(plan);
}

/** Считает активные (не архивные) доски пользователя */
export async function countUserBoards(userId: string): Promise<number> {
  return prisma.boardMember.count({
    where: {
      userId,
      role: "OWNER",
      board: { archivedAt: null },
    },
  });
}

/** Считает доски с >1 участником (т.е. «расшаренные») */
export async function countSharedBoards(userId: string): Promise<number> {
  const boards = await prisma.board.findMany({
    where: { ownerId: userId, archivedAt: null },
    select: { _count: { select: { members: true } } },
  });
  return boards.filter((b) => b._count.members > 1).length;
}

/** Считает участников доски (включая владельца) */
export async function countBoardMembers(boardId: string): Promise<number> {
  return prisma.boardMember.count({ where: { boardId } });
}
