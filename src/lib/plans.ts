import type { PlanTier } from "@prisma/client";

export interface PlanLimits {
  maxBoards: number;
  maxSharedBoards: number;
  maxMembersPerBoard: number;
  maxAiRequestsPerDay: number;
}

const LIMITS: Record<PlanTier, PlanLimits> = {
  FREE: {
    maxBoards: 3,
    maxSharedBoards: 2,
    maxMembersPerBoard: 3,
    maxAiRequestsPerDay: 5,
  },
  STANDARD: {
    maxBoards: 10,
    maxSharedBoards: 10,
    maxMembersPerBoard: 8,
    maxAiRequestsPerDay: 15,
  },
  PREMIUM: {
    maxBoards: Infinity,
    maxSharedBoards: Infinity,
    maxMembersPerBoard: 30,
    maxAiRequestsPerDay: 50,
  },
};

export function getPlanLimits(plan: PlanTier): PlanLimits {
  return LIMITS[plan];
}

export const PLAN_NAMES: Record<PlanTier, string> = {
  FREE: "Бесплатный",
  STANDARD: "Стандарт",
  PREMIUM: "Премиум",
};

export const PLAN_PRICES: Record<PlanTier, number | null> = {
  FREE: null,
  STANDARD: 500,
  PREMIUM: 2500,
};
