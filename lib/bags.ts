import { BagsSDK } from "@bagsfm/bags-sdk";
import { Connection, PublicKey, LAMPORTS_PER_SOL } from "@solana/web3.js";

const connection = new Connection(
  process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com",
);

const sdk = new BagsSDK(process.env.BAGS_API_KEY!, connection, "processed");

export interface ClaimEvent {
  wallet: string;
  isCreator: boolean;
  amountSol: number;
  timestamp: string;
}

export interface HolderActivity {
  wallet: string;
  totalClaimedSol: number;
  claimCount: number;
  firstClaim: string;
  lastClaim: string;
  isCreator: boolean;
}

export interface TokenFeeData {
  tokenMint: string;
  lifetimeFeeSol: number;
  claimableSol: number;
  holders: HolderActivity[];
  rawEvents: ClaimEvent[];
}

export async function getTokenFeeData(
  tokenMint: string,
  walletPublicKey: PublicKey,
): Promise<TokenFeeData> {
  const mintPubkey = new PublicKey(tokenMint);

  // 1. Lifetime fees
  const lifetimeLamports = await sdk.state.getTokenLifetimeFees(mintPubkey);
  const lifetimeFeeSol = lifetimeLamports / LAMPORTS_PER_SOL;

  // 2. Claimable right now
  const positions = await sdk.fee.getAllClaimablePositions(walletPublicKey);
  const thisPosition = positions.find((p) => p.baseMint === tokenMint);
  const claimableSol = thisPosition
    ? thisPosition.totalClaimableLamportsUserShare / LAMPORTS_PER_SOL
    : 0;

  // 3. Last 30 days of claim events
  const now = Math.floor(Date.now() / 1000);
  const thirtyDaysAgo = now - 30 * 24 * 60 * 60;

  const events = await sdk.state.getTokenClaimEvents(mintPubkey, {
    mode: "time",
    from: thirtyDaysAgo,
    to: now,
  });

  // Map raw events
  const rawEvents: ClaimEvent[] = events.map((e) => ({
    wallet: e.wallet,
    isCreator: e.isCreator,
    amountSol: Number(e.amount) / LAMPORTS_PER_SOL,
    timestamp: e.timestamp,
  }));

  // Aggregate per holder, exclude creator
  const holderMap = new Map<string, HolderActivity>();

  for (const event of rawEvents) {
    if (event.isCreator) continue;

    const existing = holderMap.get(event.wallet);
    if (!existing) {
      holderMap.set(event.wallet, {
        wallet: event.wallet,
        totalClaimedSol: event.amountSol,
        claimCount: 1,
        firstClaim: event.timestamp,
        lastClaim: event.timestamp,
        isCreator: false,
      });
    } else {
      existing.totalClaimedSol += event.amountSol;
      existing.claimCount += 1;
      if (event.timestamp < existing.firstClaim)
        existing.firstClaim = event.timestamp;
      if (event.timestamp > existing.lastClaim)
        existing.lastClaim = event.timestamp;
    }
  }

  const holders = Array.from(holderMap.values()).sort(
    (a, b) => b.totalClaimedSol - a.totalClaimedSol,
  );

  return {
    tokenMint,
    lifetimeFeeSol,
    claimableSol,
    holders,
    rawEvents,
  };
}

export async function getClaimTransactions(
  tokenMint: string,
  walletPublicKey: PublicKey,
) {
  return sdk.fee.getClaimTransactions(
    walletPublicKey,
    new PublicKey(tokenMint),
  );
}
