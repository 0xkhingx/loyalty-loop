import { NextRequest, NextResponse } from "next/server";

const SYSTEM_PROMPT = `You are a loyalty analysis engine for a creator token on Bags.fm, a Solana-based creator economy platform.

You receive data about a token's fee history and holder claim activity over the last 30 days.
Your job is to:
1. Score each holder's loyalty based on claim frequency, total claimed, and recency
2. Recommend how the creator should distribute a portion of their claimable fees back to loyal holders
3. Surface one key insight the creator should act on

Loyalty scoring factors:
- Claim frequency (how often they claim = engagement signal)
- Total claimed (proportional stake)
- Recency (recent activity weighted higher than old activity)
- Consistency (steady claimers beat one-time large claimers)

Rules:
- Never recommend distributing more than 50% of claimable fees
- Always recommend holding back at least 50% for the creator
- If fewer than 2 holders exist, recommend holding all fees and explain why
- Keep wallet addresses shortened to first 4 + last 4 characters in your reasoning
- Be direct and specific, not generic

You must respond with valid JSON only, no markdown, no explanation outside the JSON.

Response schema:
{
  "summary": "2-3 sentence plain English summary of what you found",
  "topHolders": [
    {
      "wallet": "full wallet address",
      "loyaltyScore": 0-100,
      "reason": "one sentence why this score",
      "recommendedSharePercent": percentage of distribution pool this holder should receive
    }
  ],
  "distributionRecommendation": {
    "totalToDistributeSol": number,
    "holdBackPercent": number,
    "insight": "one actionable insight for the creator"
  },
  "warning": "string if there is a risk or anomaly, null if clean"
}`;

export async function POST(req: NextRequest) {
  try {
    const feeData = await req.json();

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY!,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 1000,
        system: SYSTEM_PROMPT,
        messages: [
          {
            role: "user",
            content: `Analyze this token fee data and return your loyalty analysis as JSON:\n\n${JSON.stringify(feeData, null, 2)}`,
          },
        ],
      }),
    });

    const data = await response.json();
    const text = data.content[0].text;

    const clean = text.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(clean);

    return NextResponse.json(parsed);
  } catch (error) {
    console.error("Claude API error:", error);
    return NextResponse.json(
      { error: "Analysis failed" },
      { status: 500 }
    );
  }
}