import { NextRequest, NextResponse } from "next/server";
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

const ERROR_MESSAGES: Record<
  Locale,
  { missingKey: string; quota: string; timeout: string; upstream: string }
> = {
  en: {
    missingKey:
      "AI service is not configured right now (missing GEMINI_API_KEY). Please ask the admin to configure it.",
    quota:
      "AI service hit its usage quota right now. Please wait a minute and try again.",
    timeout:
      "AI service took too long to respond. Please check your connection and try again.",
    upstream:
      "AI service could not generate a response right now. Please try again shortly.",
  },
  ta: {
    missingKey:
      "AI சேவை தற்போது அமைக்கப்படவில்லை (GEMINI_API_KEY இல்லை). நிர்வாகியிடம் தெரிவிக்கவும்.",
    quota:
      "AI சேவை பயன்பாட்டு வரம்பை எட்டியுள்ளது. சிறிது நேரம் கழித்து மீண்டும் முயற்சிக்கவும்.",
    timeout:
      "AI பதிலளிக்க அதிக நேரம் எடுத்தது. இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.",
    upstream:
      "AI சேவையிலிருந்து பதில் பெற முடியவில்லை. சிறிது நேரம் கழித்து முயற்சிக்கவும்.",
  },
  hi: {
    missingKey:
      "AI सेवा अभी कॉन्फ़िगर नहीं है (GEMINI_API_KEY उपलब्ध नहीं है)। कृपया व्यवस्थापक से संपर्क करें।",
    quota:
      "AI सेवा की उपयोग सीमा पूरी हो गई है। कृपया एक मिनट बाद पुनः प्रयास करें।",
    timeout:
      "AI सेवा से उत्तर मिलने में बहुत समय लगा। कृपया अपना कनेक्शन जांचें और पुनः प्रयास करें।",
    upstream:
      "AI सेवा अभी उत्तर नहीं दे सकी। कृपया थोड़ी देर बाद पुनः प्रयास करें।",
  },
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

const REQUEST_TIMEOUT_MS = 20_000;

export async function POST(req: NextRequest) {
  let body: AiRequestBody = {};
  try {
    body = (await req.json()) as AiRequestBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON request body" },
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

  if (mode === "chat" && !promptText) {
    return NextResponse.json(
      { ok: false, error: "Prompt is required for chat mode." },
      { status: 400 }
    );
  }
  if (promptText.length > 2000) {
    return NextResponse.json(
      { ok: false, error: "Prompt exceeds maximum length (2000 chars)." },
      { status: 400 }
    );
  }

  const history = Array.isArray(body.history)
    ? body.history
        .filter((h) => h && typeof h.text === "string" && h.text.trim().length > 0)
        .slice(-6)
    : [];

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error("[api/ai] Missing GEMINI_API_KEY environment variable.");
    return NextResponse.json(
      {
        ok: false,
        code: "missing_api_key",
        error: ERROR_MESSAGES[language].missingKey,
      },
      { status: 503 }
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const contents = [
      ...history.map((item) => ({
        role: item.sender === "farmer" ? "user" : "model",
        parts: [{ text: item.text.slice(0, 1500) }],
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
        signal: controller.signal,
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
      const errorText = await geminiRes.text().catch(() => "");
      console.error(
        `[api/ai] Gemini HTTP ${geminiRes.status} (${mode}/${language}):`,
        errorText.slice(0, 300)
      );
      if (geminiRes.status === 429) {
        return NextResponse.json(
          {
            ok: false,
            code: "quota_exceeded",
            error: ERROR_MESSAGES[language].quota,
          },
          { status: 429 }
        );
      }
      return NextResponse.json(
        {
          ok: false,
          code: `gemini_http_${geminiRes.status}`,
          error: ERROR_MESSAGES[language].upstream,
        },
        { status: 502 }
      );
    }

    const json = (await geminiRes.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
        finishReason?: string;
      }>;
    };
    const generatedText = json.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();

    if (!generatedText) {
      console.error(
        `[api/ai] Empty Gemini response (finishReason=${json.candidates?.[0]?.finishReason ?? "unknown"})`
      );
      return NextResponse.json(
        {
          ok: false,
          code: "empty_response",
          error: ERROR_MESSAGES[language].upstream,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      text: generatedText,
      source: "gemini-2.5-flash",
      mode,
      language,
    });
  } catch (err) {
    const isAbort =
      err instanceof Error &&
      (err.name === "AbortError" || err.message.toLowerCase().includes("abort"));
    console.error(
      `[api/ai] Request failed (${isAbort ? "timeout" : "network"}):`,
      err instanceof Error ? err.message : String(err)
    );
    return NextResponse.json(
      {
        ok: false,
        code: isAbort ? "timeout" : "network_error",
        error: isAbort
          ? ERROR_MESSAGES[language].timeout
          : ERROR_MESSAGES[language].upstream,
      },
      { status: isAbort ? 504 : 502 }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
