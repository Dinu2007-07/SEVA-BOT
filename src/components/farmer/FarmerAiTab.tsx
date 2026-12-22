"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  CloudSun,
  CreditCard,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Sprout,
  Square,
  TrendingUp,
  Volume2,
} from "lucide-react";
import type { AiMode } from "@/app/api/ai/route";
import {
  generateFarmerAiReply,
  getSpeechLocaleTag,
  type AiTopic,
} from "@/lib/farmerAi";
import { useTranslation } from "@/lib/i18n";
import { startRazorpayCheckout } from "@/lib/razorpayClient";
import { useStore } from "@/lib/store";
import type { FarmerAccount } from "@/lib/types";

interface ChatMessage {
  id: string;
  sender: "ai" | "farmer";
  text: string;
  source?: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

const TOPIC_TO_MODE: Record<AiTopic, AiMode> = {
  crop: "crop_recommendation",
  market: "market_weather",
  profit: "profit_optimization",
};

export function FarmerAiTab({ farmer }: { farmer: FarmerAccount }) {
  const { locale, t } = useTranslation();
  const { state, subscribeFarmerAiPlan } = useStore();
  const ai = t.farmerDashboard.ai;

  const land = state.farmerLands.find((l) => l.farmerId === farmer.id);
  const [topic, setTopic] = useState<AiTopic>("crop");
  const [payMethod, setPayMethod] = useState<"UPI" | "Card" | "NetBanking">(
    "UPI"
  );

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "init-crop",
      sender: "ai",
      text: generateFarmerAiReply({
        locale,
        farmerName: farmer.fullName,
        land,
        topic: "crop",
      }),
    },
  ]);

  const [question, setQuestion] = useState("");
  const [loadingAi, setLoadingAi] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const hasMarketPlan = state.aiSubscriptions.some(
    (s) =>
      s.farmerId === farmer.id &&
      s.planName === "Market & Weather Intelligence" &&
      s.status === "active"
  );
  const hasProfitPlan = state.aiSubscriptions.some(
    (s) =>
      s.farmerId === farmer.id &&
      s.planName === "Profit Optimization" &&
      s.status === "active"
  );

  const isTopicUnlocked =
    topic === "crop" ||
    (topic === "market" && hasMarketPlan) ||
    (topic === "profit" && hasProfitPlan);

  const requestAiReply = async ({
    mode,
    prompt,
    history,
  }: {
    mode: AiMode;
    prompt?: string;
    history: ChatMessage[];
    fallbackTopic: AiTopic;
  }) => {
    setLoadingAi(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          language: locale,
          cropContext: {
            farmerName: farmer.fullName,
            district: land?.district || farmer.city,
            totalAcres: land?.totalAcres ?? 2,
            cents: land?.cents ?? 0,
            landInUse: land?.landInUse ?? 1.5,
            primaryCrops: land?.primaryCrops ?? ["Paddy", "Banana"],
          },
          prompt: prompt ?? "",
          history: history.map((m) => ({ sender: m.sender, text: m.text })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        text?: string;
        error?: string;
        source?: string;
      };
      const replyText = data.text?.trim() ?? "";
      if (!res.ok || data.ok === false || !replyText) {
        const errorText =
          data.error?.trim() ||
          (locale === "ta"
            ? "AI சேவையிலிருந்து பதில் பெற முடியவில்லை. மீண்டும் முயற்சிக்கவும்."
            : locale === "hi"
            ? "AI सेवा से उत्तर प्राप्त नहीं हो सका। कृपया पुनः प्रयास करें।"
            : "Could not get a response from AI right now. Please try again.");
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-err-${Date.now()}`,
            sender: "ai",
            text: errorText,
            source: "error",
          },
        ]);
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: "ai",
          text: replyText,
          source: data.source || "gemini-2.5-flash",
        },
      ]);
    } catch {
      const netErr =
        locale === "ta"
          ? "இணைய இணைப்புப் பிழை. சிறிது நேரம் கழித்து முயற்சிக்கவும்."
          : locale === "hi"
          ? "नेटवर्क त्रुटि। कृपया थोड़ी देर बाद पुनः प्रयास करें।"
          : "Network error while contacting AI service. Please try again.";
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-err-${Date.now()}`,
          sender: "ai",
          text: netErr,
          source: "error",
        },
      ]);
    } finally {
      setLoadingAi(false);
    }
  };

  const handleSelectTopic = (nextTopic: AiTopic) => {
    setTopic(nextTopic);
    void requestAiReply({
      mode: TOPIC_TO_MODE[nextTopic],
      history: messages,
      fallbackTopic: nextTopic,
    });
  };

  const handleListen = (msg: ChatMessage) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    const synth = window.speechSynthesis;
    if (speakingId === msg.id) {
      synth.cancel();
      setSpeakingId(null);
      return;
    }
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(msg.text);
    utterance.lang = getSpeechLocaleTag(locale);
    utterance.rate = 0.95;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(msg.id);
    synth.speak(utterance);
  };

  const sendFollowUp = (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || loadingAi) return;
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: "farmer",
      text: clean,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setQuestion("");
    void requestAiReply({
      mode: "chat",
      prompt: clean,
      history: nextHistory,
      fallbackTopic: topic,
    });
  };

  const handleVoiceMic = () => {
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecCtor) {
      setVoiceError(true);
      return;
    }
    setVoiceError(false);
    const recognition = new RecCtor();
    recognition.lang = getSpeechLocaleTag(locale);
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setListening(true);

    recognition.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript ?? "";
      if (spoken.trim()) {
        sendFollowUp(spoken);
      }
      setListening(false);
    };
    recognition.onerror = () => {
      setListening(false);
      setVoiceError(true);
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognition.start();
  };

  const activePaidPlanName =
    topic === "market"
      ? "Market & Weather Intelligence"
      : "Profit Optimization";
  const activePaidPrice = topic === "market" ? 149 : 199;

  const handleSubscribePaidPlan = async () => {
    setPayError(null);
    setSubscribing(true);
    const activatePlan = () => {
      subscribeFarmerAiPlan(
        farmer.id,
        activePaidPlanName,
        activePaidPrice,
        payMethod
      );
      setSubscribing(false);
    };

    await startRazorpayCheckout({
      amountInRupees: activePaidPrice,
      description: `${activePaidPlanName} (Monthly)`,
      receipt: `ai_${farmer.id.slice(0, 8)}_${Date.now()}`,
      notes: {
        farmerId: farmer.id,
        planName: activePaidPlanName,
        paymentMethod: payMethod,
      },
      prefill: {
        name: farmer.fullName,
      },
      onSuccess: () => {
        activatePlan();
      },
      onFallback: () => {
        activatePlan();
      },
      onDismiss: () => {
        setSubscribing(false);
      },
      onError: (message) => {
        setSubscribing(false);
        setPayError(message);
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* 3 Color-Coded AI Feature Pills */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => handleSelectTopic("crop")}
          className={`flex min-h-14 items-center justify-between gap-2 rounded-2xl border-2 px-4 py-3 text-left transition cursor-pointer ${
            topic === "crop"
              ? "border-[#059669] bg-[#059669] text-white"
              : "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
          }`}
        >
          <span className="flex items-center gap-2 text-sm font-extrabold">
            <Sprout className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{ai.cropTopic}</span>
          </span>
          <span className="rounded-full bg-[#10B981] px-2.5 py-0.5 text-[11px] font-extrabold text-[#06140F]">
            {ai.freeBadge}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTopic("market")}
          className={`flex min-h-14 items-center justify-between gap-2 rounded-2xl border-2 px-4 py-3 text-left transition cursor-pointer ${
            topic === "market"
              ? "border-[#92400E] bg-[#92400E] text-white"
              : "border-[#FCD34D] bg-[#FFFBEB] text-[#78350F]"
          }`}
        >
          <span className="flex items-center gap-2 text-sm font-extrabold">
            <CloudSun className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{ai.marketTopic}</span>
          </span>
          <span className="rounded-full bg-[#FDE68A] px-2.5 py-0.5 text-[11px] font-extrabold text-[#78350F]">
            {hasMarketPlan ? ai.activePlanTag : ai.paidBadge}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTopic("profit")}
          className={`flex min-h-14 items-center justify-between gap-2 rounded-2xl border-2 px-4 py-3 text-left transition cursor-pointer ${
            topic === "profit"
              ? "border-[#92400E] bg-[#92400E] text-white"
              : "border-[#FCD34D] bg-[#FFFBEB] text-[#78350F]"
          }`}
        >
          <span className="flex items-center gap-2 text-sm font-extrabold">
            <TrendingUp className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{ai.profitTopic}</span>
          </span>
          <span className="rounded-full bg-[#FDE68A] px-2.5 py-0.5 text-[11px] font-extrabold text-[#78350F]">
            {hasProfitPlan ? ai.activePlanTag : ai.paidBadge}
          </span>
        </button>
      </div>

      {/* Paid Plan Upgrade Banner if locked */}
      {!isTopicUnlocked && (
        <div className="rounded-3xl border border-[#FCD34D] bg-[#FFFBEB] p-5 space-y-4">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 h-6 w-6 text-[#B45309]" aria-hidden="true" />
            <div>
              <h3 className="text-base font-extrabold text-[#451A03]">
                {ai.upgradeTitle}: {activePaidPlanName}
              </h3>
              <p className="mt-1 text-xs font-medium text-[#78350F]">
                {ai.upgradeDesc}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(["UPI", "Card", "NetBanking"] as const).map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => setPayMethod(method)}
                className={`min-h-10 rounded-xl border px-4 text-xs font-extrabold cursor-pointer ${
                  payMethod === method
                    ? "border-[#059669] bg-[#059669] text-white"
                    : "border-[#FDE68A] bg-white text-[#78350F]"
                }`}
              >
                {method}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={subscribing}
            onClick={() => void handleSubscribePaidPlan()}
            className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-[#059669] px-6 text-sm font-extrabold text-white hover:bg-[#047857] cursor-pointer"
          >
            {subscribing ? <Loader2 className="h-4 w-4 animate-spin text-[#ECFDF5]" aria-hidden="true" /> : <CreditCard className="h-4 w-4 text-[#ECFDF5]" aria-hidden="true" />}
            <span>
              {ai.unlockPlanBtn.replace("{price}", String(activePaidPrice))}
            </span>
          </button>
          {payError && (
            <p className="text-xs font-bold text-red-700">{payError}</p>
          )}
        </div>
      )}

      {/* Conversation Answer Cards */}
      <div className="space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`rounded-3xl p-5 shadow-xs ${
              msg.sender === "ai"
                ? "border border-[#A7F3D0] bg-white"
                : "ml-6 border border-[#D8E4DD] bg-[#ECFDF5]"
            }`}
          >
            <p className="text-base leading-relaxed font-medium text-[#0F1F18]">
              {msg.text}
            </p>

            {msg.sender === "ai" && (
              <div className="mt-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleListen(msg)}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-2xl px-4 py-2 text-sm font-extrabold transition cursor-pointer ${
                    speakingId === msg.id
                      ? "bg-[#B91C1C] text-white"
                      : "bg-[#059669] text-white hover:bg-[#047857]"
                  }`}
                >
                  {speakingId === msg.id ? (
                    <>
                      <Square className="h-4 w-4" aria-hidden="true" />
                      <span>{ai.stopListenBtn}</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-4 w-4 text-[#ECFDF5]" aria-hidden="true" />
                      <span>{ai.listenBtn}</span>
                    </>
                  )}
                </button>

                {isTopicUnlocked && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#059669]">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {t.brand.name} AI
                      {msg.source === "gemini-2.5-flash" ? " · Gemini" : ""}
                    </span>
                  </span>
                )}
              </div>
            )}
          </div>
        ))}

        {loadingAi && (
          <div className="flex items-center gap-2 rounded-3xl border border-[#A7F3D0] bg-white p-4 text-sm font-bold text-[#065F46]">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>{t.brand.name} AI...</span>
          </div>
        )}
      </div>

      {/* Voice Mic + Follow-Up Chat Bar */}
      <div className="rounded-3xl border border-[#D8E4DD] bg-white p-4 space-y-3 shadow-sm">
        {voiceError && (
          <p className="text-xs font-semibold text-[#92400E]">
            {ai.voiceUnsupported}
          </p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendFollowUp(question);
          }}
          className="flex flex-col gap-2.5 sm:flex-row"
        >
          <button
            type="button"
            onClick={handleVoiceMic}
            disabled={loadingAi}
            className={`inline-flex min-h-13 shrink-0 items-center justify-center gap-2 rounded-2xl px-5 text-base font-extrabold transition cursor-pointer disabled:opacity-50 ${
              listening
                ? "bg-[#B91C1C] text-white animate-pulse"
                : "bg-[#10B981] text-white hover:bg-[#059669]"
            }`}
          >
            {listening ? (
              <MicOff className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Mic className="h-5 w-5" aria-hidden="true" />
            )}
            <span>{listening ? ai.listeningBtn : ai.voiceBtn}</span>
          </button>

          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={ai.inputPlaceholder}
            className="min-h-13 flex-1 rounded-2xl border border-[#C7D6CE] bg-white px-4 text-base font-medium text-[#0F1F18] focus:border-[#059669] focus:outline-none"
          />

          <button
            type="submit"
            disabled={loadingAi}
            className="inline-flex min-h-13 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#059669] px-6 text-base font-extrabold text-white hover:bg-[#047857] cursor-pointer disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>{ai.sendBtn}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
