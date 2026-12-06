import type { Metadata } from "next";
import { connection } from "next/server";
import { AppShell } from "@/components/dashboard/app-shell";
import { MarketDetail } from "./market-detail";

// This page renders live on-chain state via a client component, so it must
// block on connection() to get a fresh request-time render instead of a
// cached static shell (see receipt/[id]/page.tsx for the same issue).
export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `Market #${id}`,
    description: `Live status, resolution timeline, and on-chain data for Verdict market #${id}.`,
  };
}

export default async function MarketPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Same stale-shell risk as the receipt page: force request-time rendering
  // so Vercel never caches a cold-load shot of live on-chain state.
  await connection();
  const { id } = await params;
  let marketId: bigint;
  try {
    marketId = BigInt(id);
  } catch {
    marketId = -1n;
  }

  return (
    <AppShell
      title={`Market #${id}`}
      description="Trade on pm-AMM, watch the resolution timeline, and act on whichever step is next, all read directly from the account, live."
    >
      {marketId >= 0n ? (
        <MarketDetail marketId={marketId} />
      ) : (
        <p className="text-sm text-destructive">Invalid market id.</p>
      )}
    </AppShell>
  );
}
