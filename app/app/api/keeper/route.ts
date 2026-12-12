import { NextResponse } from "next/server";
import { runKeeperPass } from "@/lib/keeper";

export const maxDuration = 60;

/**
 * Hit by Vercel Cron (see vercel.json) once a day at UTC midnight - Hobby-
 * plan projects only get daily crons, not sub-daily ones. Vercel adds
 * `Authorization: Bearer $CRON_SECRET` automatically to cron-triggered
 * requests when CRON_SECRET is set as an env var - reject anything else so
 * this can't be used to drain the keeper wallet's fee balance by spam.
 */
export async function GET(request: Request) {
  const expected = process.env.CRON_SECRET;
  if (expected) {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${expected}`) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
  }

  try {
    const summary = await runKeeperPass();
    return NextResponse.json(summary);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
