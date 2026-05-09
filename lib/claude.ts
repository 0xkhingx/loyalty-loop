export interface LoyaltyAnalysis {
  summary: string;
  topHolders: {
    wallet: string;
    loyaltyScore: number;
    reason: string;
    recommendedSharePercent: number;
  }[];
  distributionRecommendation: {
    totalToDistributeSol: number;
    holdBackPercent: number;
    insight: string;
  };
  warning: string | null;
}

export async function analyzeLoyalty(feeData: {
  tokenMint: string;
  lifetimeFeeSol: number;
  claimableSol: number;
  holders: {
    wallet: string;
    totalClaimedSol: number;
    claimCount: number;
    firstClaim: string;
    lastClaim: string;
  }[];
}): Promise<LoyaltyAnalysis> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(feeData),
  });

  if (!response.ok) {
    throw new Error("Claude analysis failed");
  }

  return response.json();
}