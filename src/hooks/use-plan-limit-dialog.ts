"use client";

import { useState } from "react";
import type { ActionResult } from "@/types/action-result";

export function usePlanLimitDialog() {
  const [state, setState] = useState({ open: false, message: "" });

  // Возвращает true если лимит сработал (нужно прекратить обработку).
  function checkResult(result: ActionResult<unknown>): boolean {
    if (!result.ok && result.upgradeRequired) {
      setState({ open: true, message: result.error });
      return true;
    }
    return false;
  }

  // Открыть напрямую (для HTTP-ошибок, например 429 из AI-панели).
  function open(message: string) {
    setState({ open: true, message });
  }

  function close() {
    setState((s) => ({ ...s, open: false }));
  }

  return { isOpen: state.open, message: state.message, checkResult, open, close };
}
