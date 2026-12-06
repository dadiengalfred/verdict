import type { Metadata } from "next";
import { connection } from "next/server";
import { AppShell } from "@/components/dashboard/app-shell";
import { ReceiptView } from "./receipt-view";

// This page reads live on-chain state via a client component, so it must
// block on connection() to get a fresh request-time render instead of a
// cached static shell.
export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `Receipt: market #${id}`,
    description: `Public, on-chain proof of why Verdict market #${id} paid out the way it did. No wallet required.`,
  };
}

export default async function ReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // This page reads live on-chain state client-side; prerendering a static
  // shell lets Vercel cache a stale "doesn't exist" response. Force request-time
  // rendering so every load gets a fresh client fetch instead of a cached shell.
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
      title={`Receipt: market #${id}`}
      description="Public proof of why this market paid out the way it did. No wallet needed; everything here is read directly from the chain."
    >
      {marketId >= 0n ? (
        <ReceiptView marketId={marketId} />
      ) : (
        <p className="text-sm text-destructive">Invalid market id.</p>
      )}
    </AppShell>
  );
}
