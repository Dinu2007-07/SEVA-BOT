"use client";

import React, { useState } from "react";
import {
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  Search,
  ShieldCheck,
  ShoppingBasket,
  Sprout,
  Truck,
  X,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { computeTripFare, isListingExpired } from "@/lib/compliance";
import { useTranslation } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import type { CropListing, MarketerAccount } from "@/lib/types";

type MarketerTab = "marketplace" | "orders";

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if ((window as unknown as { Razorpay?: unknown }).Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function MarketerDashboard({ marketer }: { marketer: MarketerAccount }) {
  const { t } = useTranslation();
  const {
    state,
    createMarketerOrder,
    payMarketerOrder,
    verifyMarketerDeliveryAndReleaseEscrow,
    logoutRole,
  } = useStore();

  const md = t.marketerDashboard;
  const [activeTab, setActiveTab] = useState<MarketerTab>("marketplace");

  // Marketplace filters
  const [searchCrop, setSearchCrop] = useState("");
  const [districtFilter, setDistrictFilter] = useState("all");
  const [maxPriceFilter, setMaxPriceFilter] = useState("");

  // 3-Step Order Flow state
  const [selectedListing, setSelectedListing] = useState<CropListing | null>(
    null
  );
  const [flowStep, setFlowStep] = useState<1 | 2 | 3>(1);
  const [orderQty, setOrderQty] = useState("100");
  const [transportOption, setTransportOption] = useState<
    "sevabot_transporter" | "farmer_requested"
  >("sevabot_transporter");
  const [vehicleType, setVehicleType] = useState(
    state.kmRates[0]?.vehicleType ?? "Mini Truck"
  );
  const [kmDistance, setKmDistance] = useState("24");
  const [deliveryAddress, setDeliveryAddress] = useState(
    marketer.deliveryAddress
  );
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<"UPI" | "Card" | "NetBanking">(
    "UPI"
  );
  const [paidToast, setPaidToast] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  // Only verified farmer, active, non-expired listings
  const verifiedListings = state.cropListings.filter((crop) => {
    const farmer = state.farmers.find((f) => f.id === crop.farmerId);
    return (
      crop.isActive &&
      !isListingExpired(crop.expiresAt) &&
      crop.availableQuantityKg > 0 &&
      farmer?.verifiedBadge
    );
  });

  const districts = Array.from(
    new Set(verifiedListings.map((c) => c.district))
  );

  const filteredListings = verifiedListings.filter((crop) => {
    const matchesSearch =
      !searchCrop.trim() ||
      crop.cropName.toLowerCase().includes(searchCrop.trim().toLowerCase());
    const matchesDistrict =
      districtFilter === "all" || crop.district === districtFilter;
    const maxP = Number(maxPriceFilter);
    const matchesPrice = !maxPriceFilter || !maxP || crop.expectedPricePerKg <= maxP;
    return matchesSearch && matchesDistrict && matchesPrice;
  });

  const myOrders = state.marketerOrders.filter(
    (ord) => ord.marketerId === marketer.id
  );
  const mySmsAlerts = state.smsNotifications.filter(
    (sms) =>
      sms.recipientRole === "marketer" && sms.recipientPhone === marketer.phone
  );

  const liveActiveOrder = activeOrderId
    ? state.marketerOrders.find((o) => o.id === activeOrderId) ?? null
    : null;

  const selectedRate =
    state.kmRates.find((r) => r.vehicleType === vehicleType) ?? state.kmRates[0];
  const numericKm = Math.max(1, Number(kmDistance) || 1);
  const calculatedTransportFare = computeTripFare(selectedRate, numericKm);

  const openOrderForListing = (listing: CropListing) => {
    setSelectedListing(listing);
    setActiveOrderId(null);
    setPayError(null);
    setOrderQty(String(Math.min(100, listing.availableQuantityKg)));
    setTransportOption("sevabot_transporter");
    setFlowStep(1);
  };

  const handleConfirmStep2 = (
    mode: "farmer_provided" | "sevabot_transporter" | "farmer_requested"
  ) => {
    if (!selectedListing) return;
    const res = createMarketerOrder({
      marketerId: marketer.id,
      listingId: selectedListing.id,
      quantityKg: Number(orderQty) || 50,
      transportMode: mode,
      vehicleType: mode === "sevabot_transporter" ? vehicleType : undefined,
      kmDistance: mode === "sevabot_transporter" ? numericKm : undefined,
      transportFare:
        mode === "sevabot_transporter" ? calculatedTransportFare : 0,
      deliveryAddress,
    });
    if (res.ok) {
      setActiveOrderId(res.data.id);
      setFlowStep(3);
    }
  };

  const completeLocalOrder = (orderId: string) => {
    const res = payMarketerOrder(orderId, payMethod);
    if (res.ok) {
      setSelectedListing(null);
      setActiveOrderId(null);
      setActiveTab("orders");
      setPaidToast(true);
      setTimeout(() => setPaidToast(false), 3500);
    }
  };

  const handlePayOrder = async () => {
    if (!liveActiveOrder || liveActiveOrder.status !== "ready_for_payment" || paying) {
      return;
    }
    setPaying(true);
    setPayError(null);

    try {
      const grandTotal =
        liveActiveOrder.totalAmount + (liveActiveOrder.transportFare ?? 0);

      const orderRes = await fetch("/api/razorpay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountInRupees: grandTotal,
          receipt: liveActiveOrder.id,
          notes: {
            crop: liveActiveOrder.cropName,
            marketer: marketer.businessName,
            method: payMethod,
          },
        }),
      });

      const orderData = await orderRes.json();

      // Safe fallback if Razorpay env keys are missing in local dev
      if (orderRes.status === 500 && orderData?.error === "Razorpay keys not configured") {
        setPaying(false);
        completeLocalOrder(liveActiveOrder.id);
        return;
      }

      if (!orderRes.ok || !orderData?.orderId) {
        setPayError(orderData?.error || "Could not start payment");
        setPaying(false);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded) {
        setPayError("Failed to load Razorpay Checkout");
        setPaying(false);
        return;
      }

      const RazorpayCtor = (
        window as unknown as {
          Razorpay: new (opts: Record<string, unknown>) => { open: () => void };
        }
      ).Razorpay;

      const rzp = new RazorpayCtor({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "Seva Bot — GreenTech Innovations",
        description: `${liveActiveOrder.cropName} (${liveActiveOrder.quantityKg} kg)`,
        order_id: orderData.orderId,
        prefill: {
          name: marketer.businessName,
          contact: marketer.phone,
        },
        theme: { color: "#1B4332" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/razorpay", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(response),
          });
          const verifyData = await verifyRes.json();
          setPaying(false);
          if (verifyData?.verified) {
            completeLocalOrder(liveActiveOrder.id);
          } else {
            setPayError("Payment signature verification failed");
          }
        },
        modal: {
          ondismiss: () => setPaying(false),
        },
      });

      rzp.open();
    } catch {
      setPayError("Payment failed. Please try again.");
      setPaying(false);
    }
  };

  const inputCls =
    "min-h-11 w-full rounded-xl border border-[#CFC5B0] bg-white px-3.5 text-sm font-medium text-[#1B261E] focus:border-[#1B4332] focus:outline-none";

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader showBackHome />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 space-y-6">
        {/* Header Bar */}
        <section className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#1B4332] text-[#52B788]">
                <ShoppingBasket className="h-7 w-7" aria-hidden="true" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B4332] px-3 py-0.5 text-xs font-bold text-[#FAF7F0]">
                  <BadgeCheck className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
                  <span>{t.auth.marketers.verifiedBadge}</span>
                </span>
                <h1 className="mt-1 text-xl font-extrabold text-[#1B261E]">
                  {marketer.businessName}
                </h1>
                <p className="text-xs font-semibold text-[#4C5E52]">
                  {t.auth.marketers.categories[marketer.buyerCategory]} ·{" "}
                  {marketer.deliveryAddress}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => logoutRole("marketers")}
              className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-2xl border border-[#DFD7C4] bg-white px-4 text-sm font-bold text-[#1B261E] hover:bg-[#EBE3D2] cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{t.common.logout}</span>
            </button>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab("marketplace")}
              className={`min-h-12 rounded-2xl border px-4 text-sm font-bold transition cursor-pointer ${activeTab === "marketplace"
                ? "border-[#1B4332] bg-[#1B4332] text-[#FAF7F0]"
                : "border-[#DFD7C4] bg-[#F4EFE4] text-[#1B261E] hover:bg-[#EBE3D2]"
                }`}
            >
              {md.tabs.marketplace}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("orders")}
              className={`flex min-h-12 items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-bold transition cursor-pointer ${activeTab === "orders"
                ? "border-[#1B4332] bg-[#1B4332] text-[#FAF7F0]"
                : "border-[#DFD7C4] bg-[#F4EFE4] text-[#1B261E] hover:bg-[#EBE3D2]"
                }`}
            >
              <span>{md.tabs.orders}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${activeTab === "orders"
                  ? "bg-[#52B788] text-[#0F291E]"
                  : "bg-[#DFD7C4] text-[#1B261E]"
                  }`}
              >
                {myOrders.length}
              </span>
            </button>
          </div>
        </section>

        {/* 3-Step Order Flow Panel (when active) */}
        {(selectedListing || liveActiveOrder) && (
          <section className="rounded-3xl border-2 border-[#40916C] bg-[#FAF7F0] p-5 sm:p-6 shadow-md space-y-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold text-[#1B4332]">
                {md.orderFlow.title}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setSelectedListing(null);
                  setActiveOrderId(null);
                  setPayError(null);
                }}
                className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[#DFD7C4] bg-white px-3 text-xs font-bold text-[#1B261E] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{md.orderFlow.closeBtn}</span>
              </button>
            </div>

            {/* 3-Step Indicator */}
            <div className="grid grid-cols-3 gap-2 text-center text-xs font-extrabold">
              {[
                { num: 1, label: md.orderFlow.step1 },
                { num: 2, label: md.orderFlow.step2 },
                { num: 3, label: md.orderFlow.step3 },
              ].map((s) => (
                <div
                  key={s.num}
                  className={`rounded-xl border px-2 py-2.5 ${flowStep >= s.num
                    ? "border-[#1B4332] bg-[#1B4332] text-[#FAF7F0]"
                    : "border-[#DFD7C4] bg-white text-[#4C5E52]"
                    }`}
                >
                  {s.label}
                </div>
              ))}
            </div>

            {/* Step 1: Quantity */}
            {flowStep === 1 && selectedListing && (
              <div className="rounded-2xl border border-[#DFD7C4] bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-base font-extrabold text-[#1B261E]">
                    {selectedListing.cropName} ({selectedListing.district})
                  </div>
                  <div className="text-sm font-extrabold text-[#1B4332]">
                    ₹{selectedListing.expectedPricePerKg}/kg ·{" "}
                    {selectedListing.availableQuantityKg} kg max
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-bold text-[#1B261E]">
                      {md.orderFlow.qtyLabel}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={selectedListing.availableQuantityKg}
                      value={orderQty}
                      onChange={(e) => setOrderQty(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="rounded-xl bg-[#E5F3EB] p-3.5 flex flex-col justify-center">
                    <span className="text-xs font-bold text-[#1B4332]">
                      {md.orderFlow.cropSubtotal}
                    </span>
                    <span className="text-2xl font-extrabold text-[#1B4332]">
                      ₹
                      {(
                        Math.min(
                          selectedListing.availableQuantityKg,
                          Math.max(1, Number(orderQty) || 1)
                        ) * selectedListing.expectedPricePerKg
                      ).toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setFlowStep(2)}
                  className="min-h-12 w-full rounded-2xl bg-[#1B4332] px-6 text-sm font-extrabold text-[#FAF7F0] hover:bg-[#245741] cursor-pointer"
                >
                  {md.orderFlow.nextBtn}
                </button>
              </div>
            )}

            {/* Step 2: Choose Transport */}
            {flowStep === 2 && selectedListing && (
              <div className="rounded-2xl border border-[#DFD7C4] bg-white p-5 space-y-4">
                {selectedListing.transportAvailable ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2.5 rounded-2xl border border-[#B7DFC7] bg-[#E5F3EB] p-4 text-sm font-bold text-[#1B4332]">
                      <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>{md.orderFlow.farmerTransportReady}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleConfirmStep2("farmer_provided")}
                      className="min-h-12 w-full rounded-2xl bg-[#1B4332] px-6 text-sm font-extrabold text-[#FAF7F0] hover:bg-[#245741] cursor-pointer"
                    >
                      {md.orderFlow.skipToPayBtn}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="text-sm font-extrabold text-[#1B261E]">
                      {md.orderFlow.chooseOptionLabel}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setTransportOption("sevabot_transporter")}
                        className={`rounded-2xl border-2 p-4 text-left transition cursor-pointer ${transportOption === "sevabot_transporter"
                          ? "border-[#1B4332] bg-[#E5F3EB]"
                          : "border-[#DFD7C4] bg-[#FAF7F0]"
                          }`}
                      >
                        <div className="text-sm font-extrabold text-[#1B261E]">
                          {md.orderFlow.bookSevaBotTitle}
                        </div>
                        <p className="mt-1 text-xs text-[#4C5E52]">
                          {md.orderFlow.bookSevaBotDesc}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setTransportOption("farmer_requested")}
                        className={`rounded-2xl border-2 p-4 text-left transition cursor-pointer ${transportOption === "farmer_requested"
                          ? "border-[#B45309] bg-[#FFFBEB]"
                          : "border-[#DFD7C4] bg-[#FAF7F0]"
                          }`}
                      >
                        <div className="text-sm font-extrabold text-[#1B261E]">
                          {md.orderFlow.requestFarmerTitle}
                        </div>
                        <p className="mt-1 text-xs text-[#4C5E52]">
                          {md.orderFlow.requestFarmerDesc}
                        </p>
                      </button>
                    </div>

                    {transportOption === "sevabot_transporter" ? (
                      <div className="space-y-3 rounded-2xl border border-[#DFD7C4] bg-[#FAF7F0] p-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-bold text-[#4C5E52]">
                              {md.orderFlow.vehicleLabel}
                            </label>
                            <select
                              value={vehicleType}
                              onChange={(e) => setVehicleType(e.target.value)}
                              className={inputCls}
                            >
                              {state.kmRates.map((rate) => (
                                <option key={rate.id} value={rate.vehicleType}>
                                  {rate.vehicleType} (Base Pickup ₹
                                  {rate.baseFare} + ₹{rate.ratePerKm}/km)
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-bold text-[#4C5E52]">
                              {md.orderFlow.distanceLabel}
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={kmDistance}
                              onChange={(e) => setKmDistance(e.target.value)}
                              className={inputCls}
                            />
                          </div>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold text-[#4C5E52]">
                            {md.orderFlow.deliveryLabel}
                          </label>
                          <input
                            type="text"
                            value={deliveryAddress}
                            onChange={(e) => setDeliveryAddress(e.target.value)}
                            className={inputCls}
                          />
                        </div>
                        <div className="flex items-center justify-between rounded-xl bg-[#E5F3EB] px-4 py-2.5 text-sm font-extrabold text-[#1B4332]">
                          <span>
                            {md.orderFlow.transportFare} (Base + KM)
                          </span>
                          <span>
                            ₹{calculatedTransportFare.toLocaleString("en-IN")}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleConfirmStep2("sevabot_transporter")
                          }
                          className="min-h-12 w-full rounded-2xl bg-[#1B4332] px-6 text-sm font-extrabold text-[#FAF7F0] hover:bg-[#245741] cursor-pointer"
                        >
                          {md.orderFlow.proceedPayBtn}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleConfirmStep2("farmer_requested")}
                        className="min-h-12 w-full rounded-2xl bg-[#B45309] px-6 text-sm font-extrabold text-white hover:bg-[#92400E] cursor-pointer"
                      >
                        {md.orderFlow.sendFarmerReqBtn}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Step 3: Confirm Order + Escrow Online Payment */}
            {flowStep === 3 && liveActiveOrder && (
              <div className="rounded-2xl border border-[#DFD7C4] bg-white p-5 space-y-4">
                {liveActiveOrder.status === "pending_farmer_price" ? (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-[#FCD34D] bg-