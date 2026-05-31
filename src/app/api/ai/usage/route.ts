import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDailyUsage } from "@/lib/ai/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth" }, { status: 401 });

  const usage = await getDailyUsage(user.id);
  return NextResponse.json(usage);
}
