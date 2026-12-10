import { NextRequest, NextResponse } from "next/server";
import { generateFarmerAiReply, type AiTopic } from "@/lib/farmerAi";
import type { Locale } from "@/lib/i18n";

export type AiMode =
  | "crop_recommendation"
  | "market_weather"
  | "profit_optimization"
  | "chat";

interface CropContextPayload {
  farmerName?: string;
  district?: string;
  totalAcres?: number;
  cents?: number;
  landInUse?: number;
  primaryCrops?: string[];
}

interface HistoryItem {
  sender: "ai" | "farmer";
  text: string;
}

interface AiRequestBody {
  mode?: AiMode;
  language?: Locale;
  cropContext?: CropContextPayload;
  prompt?: string;
  history?: HistoryItem[];
}

const LANGUAGE_NAME: Record<Locale, string> = {
  en: "English",
  ta: "Tamil (தமிழ் script)",
  hi: "Hindi (हिन्दी Devanagari script)",
};

const MODE_TO_TOPIC: Record<AiMode, AiTopic> = {
  crop_recommendation: "crop",
  market_weather: "market",
  profit_optimization: "profit",
  chat: "crop",
};

function buildSystemInstruction(
  language: Locale,
  mode: AiMode,
  ctx: CropContextPayload
): string {
  const totalAcres = Number(ctx.totalAcres ?? 2);
  const cents = Number(ctx.cents ?? 0);
  const inUse = Number(ctx.landInUse ?? 1.5);
  const freeAcres = Math.max(
    0,
    Number((totalAcres + cents / 100 - inUse).toFixed(2))
  );
  const crops =
    ctx.primaryCrops && ctx.primaryCrops.length > 0
      ? ctx.primaryCrops.join(", ")
      : "Paddy, Banana";

  return [
    "You are Seva Bot, a helpful agricultural advisor for Indian farmers built by GreenTech Innovations.",
    `CRITICAL RULE: Respond STRICTLY in ${LANGUAGE_NAME[language]}. Do not mix other languages.`,
    "Keep the answer concise, structured, warm, and farmer-friendly (3 to 5 short sentences or numbered points, plain text suitable for audio read-aloud).",
    `Farmer profile: Name=${ctx.farmerName || "Farmer"}, District=${ctx.district || "Thanjavur"}, Total Land=${totalAcres} acres ${cents} cents, Land Currently in Use=${inUse} acres, Uncultivated/Free Land=${freeAcres} acres, Primary Crops=${crops}.`,
    `Requested advisory mode: ${mode}.`,
    mode === "crop_recommendation"
      ? "Focus on optimal crops/intercrops for their free & active land, soil health, and irrigation."
      : mode === "market_weather"
      ? "Focus on harvest timing, mandi price demand trends, and short-term weather preparedness."
      : mode === "profit_optimization"
      ? "Focus on reducing middleman leakage, batch sizing, direct Marketer orders, and transport planning."
      : "Answer the farmer's follow-up question directly using their farm details.",
  ].join("\n");
}

export async function POST(req: NextRequest) {
  let body: AiRequestBody = {};
  try {
    body = (await req.json()) as AiRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body" },
      { status: 400 }
    );
  }

  const language: Locale =
    body.language === "ta" || body.language === "hi" ? body.language : "en";
  const mode: AiMode =
    body.mode === "market_weather" ||
    body.mode === "profit_optimization" ||
    body.mode === "chat"
      ? body.mode
      : "crop_recommendation";
  const ctx = body.cropContext ?? {};
  const promptText = body.prompt?.trim() ?? "";
  const history = Array.isArray(body.history) ? body.history.slice(-6) : [];

  const fallbackText = generateFarmerAiReply({
    locale: language,
    farmerName: ctx.farmerName || "Farmer",
    land: {
      id: "ctx-land",
      farmerId: "ctx-farmer",
      totalAcres: Number(ctx.totalAcres ?? 2),
      cents: Number(ctx.cents ?? 0),
      landInUse: Number(ctx.landInUse ?? 1.5),
      district: ctx.district || "Thanjavur",
      primaryCrops:
        ctx.primaryCrops && ctx.primaryCrops.length > 0
          ? ctx.primaryCrops
          : ["Paddy", "Banana"],
    },
    topic: MODE_TO_TOPIC[mode],
    question: mode === "chat" ? promptText : undefined,
  });

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({
      text: fallbackText,
      source: "local-fallback",
      mode,
      language,
    });
  }

  try {
    const contents = [
      ...history.map((item) => ({
        role: item.sender === "farmer" ? "user" : "model",
        parts: [{ text: item.text }],
      })),
      {
        role: "user",
        parts: [
          {
            text:
              promptText ||
              `Provide a ${mode.replace("_", " ")} recommendation for my farm.`,
          },
        ],
      },
    ];

    const geminiRes = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: buildSystemInstruction(language, mode, ctx) }],
          },
          contents,
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 320,
          },
        }),
      }
    );

    if (!geminiRes.ok) {
      return NextResponse.json({
        text: fallbackText,
        source: "local-fallback",
        mode,
        language,
      });
    }

    const json = (await geminiRes.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const generatedText = json.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();

    return NextResponse.json({
      text: generatedText || fallbackText,
      source: generatedText ? "gemini-2.5-flash" : "local-fallback",
      mode,
      language,
    });
  } catch {
    return NextResponse.json({
      text: fallbackText,
      source: "local-fallback",
      mode,
      language,
    });
  }
}
