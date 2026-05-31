// Стандартный тип ответа Server Action.
// почему: на клиенте удобнее единый формат — не нужно ловить throw,
// можно сразу различать ok/error и показывать field-ошибки в форме.
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string>; upgradeRequired?: boolean };

export const actionOk = <T>(data: T): ActionResult<T> => ({ ok: true, data });

export const actionError = (
  error: string,
  fieldErrors?: Record<string, string>,
): ActionResult<never> => ({ ok: false, error, fieldErrors });

export const actionUpgradeRequired = (error: string): ActionResult<never> => ({
  ok: false,
  error,
  upgradeRequired: true,
});
