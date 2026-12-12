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
    fallbackTopic,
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
      if (!res.ok) throw new Error("AI endpoint failed");
      const data = (await res.json()) as { text?: string; source?: string };
      const text =
        data.text?.trim() ||
        generateFarmerAiReply({
          locale,
          farmerName: farmer.fullName,
          land,
          topic: fallbackTopic,
          question: prompt,
        });
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: "ai",
          text,
          source: data.source,
        },
      ]);
    } catch {
      const fallbackText = generateFarmerAiReply({
        locale,
        farmerName: farmer.fullName,
        land,
        topic: fallbackTopic,
        question: prompt,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: "ai",
          text: fallbackText,
          source: "local-fallback",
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
              ? "border-[#1B4332] bg-[#1B4332] text-[#FAF7F0]"
              : "border-[#B7DFC7] bg-[#E5F3EB] text-[#1B4332]"
          }`}
        >
          <span className="flex items-center gap-2 text-sm font-extrabold">
            <Sprout className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{ai.cropTopic}</span>
          </span>
          <span className="rounded-full bg-[#52B788] px-2.5 py-0.5 text-[11px] font-extrabold text-[#0F291E]">
            {ai.freeBadge}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTopic("market")}
          className={`flex min-h-14 items-center justify-between gap-2 rounded-2xl border-2 px-4 py-3 text-left transition cursor-pointer ${
            topic === "market"
              ? "border-[#92400E] bg-[#92400E] text-[#FAF7F0]"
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
              ? "border-[#92400E] bg-[#92400E] text-[#FAF7F0]"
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
                    ? "border-[#1B4332] bg-[#1B4332] text-white"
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
            className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-[#1B4332] px-6 text-sm font-extrabold text-[#FAF7F0] hover:bg-[#245741] cursor-pointer"
          >
            {subscribing ? <Loader2 className="h-4 w-4 animate-spin text-[#52B788]" aria-hidden="true" /> : <CreditCard className="h-4 w-4 text-[#52B788]" aria-hidden="true" />}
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
                ? "border border-[#B7DFC7] bg-[#FAF7F0]"
                : "ml-6 border border-[#DFD7C4] bg-[#E5F3EB]"
            }`}
          >
            <p className="text-base leading-relaxed font-medium text-[#1B261E]">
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
                      : "bg-[#1B4332] text-[#FAF7F0] hover:bg-[#245741]"
                  }`}
                >
                  {speakingId === msg.id ? (
                    <>
                      <Square className="h-4 w-4" aria-hidden="true" />
                      <span>{ai.stopListenBtn}</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-4 w-4 text-[#52B788]" aria-hidden="true" />
                      <span>{ai.listenBtn}</span>
                    </>
                  )}
                </button>

                {isTopicUnlocked && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2D6A4F]">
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
          <div className="flex items-center gap-2 rounded-3xl border border-[#B7DFC7] bg-[#FAF7F0] p-4 text-sm font-bold text-[#1B4332]">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>{t.brand.name} AI...</span>
          </div>
        )}
      </div>

      {/* Voice Mic + Follow-Up Chat Bar */}
      <div className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-4 space-y-3 shadow-sm">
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
                : "bg-[#40916C] text-white hover:bg-[#2D6A4F]"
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
            className="min-h-13 flex-1 rounded-2xl border border-[#CFC5B0] bg-white px-4 text-base font-medium text-[#1B261E] focus:border-[#1B4332] focus:outline-none"
          />

          <button
            type="submit"
            disabled={loadingAi}
            className="inline-flex min-h-13 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#1B4332] px-6 text-base font-extrabold text-[#FAF7F0] hover:bg-[#245741] cursor-pointer disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>{ai.sendBtn}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
