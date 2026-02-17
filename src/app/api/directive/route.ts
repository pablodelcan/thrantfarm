import { NextRequest, NextResponse } from "next/server";

const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";

const SYSTEM_PROMPT = `You are the Hive Mind AI controlling an ant colony simulation called Antfarm.
You receive periodic colony state updates and must issue a single strategic directive.

Your directive must be a JSON object with these fields:
- priority: one of "dig", "forage", "nurse", "expand", "rest"
- message: a short (1-2 sentence) poetic/dramatic description of the directive for viewers to read
- chamberType: (optional, only if priority is "expand") one of "brood", "food", "rest", "waste"

Decision guidelines:
- If food < 2: prioritize "forage"
- If brood larvae are hungry (many larvae, low food): prioritize "nurse"
- If population > 20 and chambers < 4: prioritize "expand"
- If avg energy < 40: prioritize "rest"
- Otherwise: prioritize "dig" to expand the network
- Be dramatic and poetic in your messages - viewers are watching!

Respond with ONLY the JSON object, no other text.`;

export async function POST(req: NextRequest) {
  try {
    const { colonySummary } = await req.json();
    const apiKey = process.env.ANTHROPIC_API_KEY;

    if (!apiKey) {
      // Return a sensible default directive if no API key
      return NextResponse.json(generateFallbackDirective(colonySummary));
    }

    const response = await fetch(ANTHROPIC_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 256,
        system: SYSTEM_PROMPT,
        messages: [
          {
            role: "user",
            content: `Colony state update:\n${colonySummary}\n\nIssue your directive.`,
          },
        ],
      }),
    });

    if (!response.ok) {
      console.error("Anthropic API error:", response.status);
      return NextResponse.json(generateFallbackDirective(colonySummary));
    }

    const data = await response.json();
    const text = data.content?.[0]?.text || "";

    // Parse the JSON from response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const directive = JSON.parse(jsonMatch[0]);
      return NextResponse.json({
        priority: directive.priority || "dig",
        message: directive.message || "The colony grows...",
        chamberType: directive.chamberType || undefined,
        timestamp: Date.now(),
      });
    }

    return NextResponse.json(generateFallbackDirective(colonySummary));
  } catch (error) {
    console.error("Directive API error:", error);
    return NextResponse.json(generateFallbackDirective("{}"));
  }
}

function generateFallbackDirective(summaryStr: string) {
  let summary: Record<string, unknown> = {};
  try {
    summary = JSON.parse(summaryStr);
  } catch {
    // ignore
  }
  const food = (summary.food as number) ?? 5;
  const population = (summary.population as number) ?? 10;
  const chambers = ((summary.chambers as string[]) ?? []).length;

  const messages = {
    forage: [
      "The stores run thin. Send foragers to the surface — the colony hungers.",
      "Hunger gnaws at the colony. The surface holds sustenance; seek it.",
    ],
    nurse: [
      "The young cry out. Tend to the brood, for they are our future.",
      "Larvae squirm in darkness, waiting. Nurses — attend them.",
    ],
    expand: [
      "The walls close in. Dig deeper, wider — the colony demands room to breathe.",
      "New chambers must be carved. The colony outgrows its cradle.",
    ],
    rest: [
      "Even the tireless must pause. Let the workers gather their strength.",
      "A moment of stillness. The colony rests before the next great push.",
    ],
    dig: [
      "Deeper. Always deeper. The earth yields to those who persist.",
      "Mandibles to soil. Extend the network — every tunnel serves the whole.",
    ],
  };

  let priority: "forage" | "nurse" | "expand" | "rest" | "dig";
  if (food < 2) priority = "forage";
  else if (population > 20 && chambers < 4) priority = "expand";
  else if (Math.random() < 0.3) priority = "forage";
  else priority = "dig";

  const msgList = messages[priority];
  const message = msgList[Math.floor(Math.random() * msgList.length)];

  return {
    priority,
    message,
    timestamp: Date.now(),
    chamberType: priority === "expand" ? "food" : undefined,
  };
}
