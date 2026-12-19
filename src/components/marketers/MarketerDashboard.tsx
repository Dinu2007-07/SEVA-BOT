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
import { startRazorpayCheckout } from "@/lib/razorpayClient";
import { useStore } from "@/lib/store";
import type { CropListing, MarketerAccount } from "@/lib/types";

type MarketerTab = "marketplace" | "orders";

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
  const [payingOrder, setPayingOrder] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paidToast, setPaidToast] = useState(false);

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

  const completeMarketerPayment = () => {
    if (!liveActiveOrder) return;
    const res = payMarketerOrder(liveActiveOrder.id, payMethod);
    setPayingOrder(false);
    if (res.ok) {
      setPaymentError(null);
      setSelectedListing(null);
      setActiveOrderId(null);
      setActiveTab("orders");
      setPaidToast(true);
      setTimeout(() => setPaidToast(false), 3500);
    }
  };

  const handlePayOrder = async () => {
    if (
      !liveActiveOrder ||
      liveActiveOrder.status !== "ready_for_payment" ||
      payingOrder
    ) {
      return;
    }
    setPaymentError(null);
    setPayingOrder(true);
    const grandTotal =
      liveActiveOrder.totalAmount + (liveActiveOrder.transportFare ?? 0);

    await startRazorpayCheckout({
      amountInRupees: grandTotal,
      description: `${liveActiveOrder.cropName} (${liveActiveOrder.quantityKg} kg)`,
      receipt: liveActiveOrder.id,
      notes: {
        orderId: liveActiveOrder.id,
        cropName: liveActiveOrder.cropName,
        paymentMethod: payMethod,
      },
      prefill: {
        name: marketer.businessName,
        contact: marketer.phone,
      },
      onSuccess: () => {
        completeMarketerPayment();
      },
      onFallback: () => {
        completeMarketerPayment();
      },
      onDismiss: () => {
        setPayingOrder(false);
      },
      onError: (message) => {
        setPaymentError(message);
        setPayingOrder(false);
      },
    });
  };

  const inputCls =
    "min-h-11 w-full rounded-xl border border-[#C7D6CE] bg-white px-3.5 text-sm font-medium text-[#0F1F18] focus:border-[#059669] focus:outline-none";

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F8F5]">
      <SiteHeader showBackHome />

      <main className="seva-fade-in mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 space-y-6">
        {/* Header Bar — Obsidian Forest */}
        <section className="rounded-3xl border border-[#10B981]/25 bg-gradient-to-br from-[#06140F] via-[#0B261C] to-[#06140F] p-5 text-white shadow-md sm:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#10B981]/35 bg-[#06140F] text-[#10B981]">
                <ShoppingBasket className="h-7 w-7" aria-hidden="true" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#059669] px-3 py-0.5 text-xs font-bold text-white">
                  <BadgeCheck className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                  <span>{t.auth.marketers.verifiedBadge}</span>
                </span>
                <h1 className="mt-1 text-xl font-extrabold text-white">
                  {marketer.businessName}
                </h1>
                <p className="text-xs font-semibold text-[#D1E7DC]">
                  {t.auth.marketers.categories[marketer.buyerCategory]} ·{" "}
                  {marketer.deliveryAddress}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => logoutRole("marketers")}
              className="seva-interactive inline-flex min-h-11 items-center gap-1.5 self-start rounded-2xl border border-[#10B981]/30 bg-[#0B261C] px-4 text-sm font-bold text-white hover:bg-[#12382A] cursor-pointer"
            >
              <LogOut className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
              <span>{t.common.logout}</span>
            </button>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab("marketplace")}
              className={`seva-interactive min-h-12 rounded-2xl border px-4 text-sm font-bold cursor-pointer ${
                activeTab === "marketplace"
                  ? "border-[#10B981] bg-[#059669] text-white shadow-sm"
                  : "border-[#10B981]/25 bg-[#06140F]/70 text-[#D1E7DC] hover:bg-[#12382A] hover:text-white"
              }`}
            >
              {md.tabs.marketplace}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("orders")}
              className={`seva-interactive flex min-h-12 items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-bold cursor-pointer ${
                activeTab === "orders"
                  ? "border-[#10B981] bg-[#059669] text-white shadow-sm"
                  : "border-[#10B981]/25 bg-[#06140F]/70 text-[#D1E7DC] hover:bg-[#12382A] hover:text-white"
              }`}
            >
              <span>{md.tabs.orders}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${
                  activeTab === "orders"
                    ? "bg-[#06140F] text-[#D4AF37]"
                    : "bg-[#D4AF37]/20 text-[#FDE68A]"
                }`}
              >
                {myOrders.length}
              </span>
            </button>
          </div>
        </section>

        {/* 3-Step Order Flow Panel (when active) */}
        {(selectedListing || liveActiveOrder) && (
          <section className="rounded-3xl border-2 border-[#40916C] bg-white p-5 sm:p-6 shadow-md space-y-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold text-[#065F46]">
                {md.orderFlow.title}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setSelectedListing(null);
                  setActiveOrderId(null);
                }}
                className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[#D8E4DD] bg-white px-3 text-xs font-bold text-[#0F1F18] cursor-pointer"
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
                  className={`rounded-xl border px-2 py-2.5 ${
                    flowStep >= s.num
                      ? "border-[#059669] bg-[#059669] text-white"
                      : "border-[#D8E4DD] bg-white text-[#435A4E]"
                  }`}
                >
                  {s.label}
                </div>
              ))}
            </div>

            {/* Step 1: Quantity */}
            {flowStep === 1 && selectedListing && (
              <div className="rounded-2xl border border-[#D8E4DD] bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-base font-extrabold text-[#0F1F18]">
                    {selectedListing.cropName} ({selectedListing.district})
                  </div>
                  <div className="text-sm font-extrabold text-[#065F46]">
                    ₹{selectedListing.expectedPricePerKg}/kg ·{" "}
                    {selectedListing.availableQuantityKg} kg max
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-bold text-[#0F1F18]">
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
                  <div className="rounded-xl bg-[#ECFDF5] p-3.5 flex flex-col justify-center">
                    <span className="text-xs font-bold text-[#065F46]">
                      {md.orderFlow.cropSubtotal}
                    </span>
                    <span className="text-2xl font-extrabold text-[#065F46]">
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
                  className="min-h-12 w-full rounded-2xl bg-[#059669] px-6 text-sm font-extrabold text-white hover:bg-[#047857] cursor-pointer"
                >
                  {md.orderFlow.nextBtn}
                </button>
              </div>
            )}

            {/* Step 2: Choose Transport */}
            {flowStep === 2 && selectedListing && (
              <div className="rounded-2xl border border-[#D8E4DD] bg-white p-5 space-y-4">
                {selectedListing.transportAvailable ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2.5 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-sm font-bold text-[#065F46]">
                      <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>{md.orderFlow.farmerTransportReady}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleConfirmStep2("farmer_provided")}
                      className="min-h-12 w-full rounded-2xl bg-[#059669] px-6 text-sm font-extrabold text-white hover:bg-[#047857] cursor-pointer"
                    >
                      {md.orderFlow.skipToPayBtn}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="text-sm font-extrabold text-[#0F1F18]">
                      {md.orderFlow.chooseOptionLabel}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setTransportOption("sevabot_transporter")}
                        className={`rounded-2xl border-2 p-4 text-left transition cursor-pointer ${
                          transportOption === "sevabot_transporter"
                            ? "border-[#059669] bg-[#ECFDF5]"
                            : "border-[#D8E4DD] bg-white"
                        }`}
                      >
                        <div className="text-sm font-extrabold text-[#0F1F18]">
                          {md.orderFlow.bookSevaBotTitle}
                        </div>
                        <p className="mt-1 text-xs text-[#435A4E]">
                          {md.orderFlow.bookSevaBotDesc}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setTransportOption("farmer_requested")}
                        className={`rounded-2xl border-2 p-4 text-left transition cursor-pointer ${
                          transportOption === "farmer_requested"
                            ? "border-[#B45309] bg-[#FFFBEB]"
                            : "border-[#D8E4DD] bg-white"
                        }`}
                      >
                        <div className="text-sm font-extrabold text-[#0F1F18]">
                          {md.orderFlow.requestFarmerTitle}
                        </div>
                        <p className="mt-1 text-xs text-[#435A4E]">
                          {md.orderFlow.requestFarmerDesc}
                        </p>
                      </button>
                    </div>

                    {transportOption === "sevabot_transporter" ? (
                      <div className="space-y-3 rounded-2xl border border-[#D8E4DD] bg-white p-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-bold text-[#435A4E]">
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
                            <label className="mb-1 block text-xs font-bold text-[#435A4E]">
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
                          <label className="mb-1 block text-xs font-bold text-[#435A4E]">
                            {md.orderFlow.deliveryLabel}
                          </label>
                          <input
                            type="text"
                            value={deliveryAddress}
                            onChange={(e) => setDeliveryAddress(e.target.value)}
                            className={inputCls}
                          />
                        </div>
                        <div className="flex items-center justify-between rounded-xl bg-[#ECFDF5] px-4 py-2.5 text-sm font-extrabold text-[#065F46]">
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
                          className="min-h-12 w-full rounded-2xl bg-[#059669] px-6 text-sm font-extrabold text-white hover:bg-[#047857] cursor-pointer"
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
              <div className="rounded-2xl border border-[#D8E4DD] bg-white p-5 space-y-4">
                {liveActiveOrder.status === "pending_farmer_price" ? (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] p-5 text-[#78350F]">
                      <div className="flex items-center gap-2 text-base font-extrabold text-[#92400E]">
                        <Lock className="h-5 w-5" aria-hidden="true" />
                        <span>{md.orderFlow.lockedTitle}</span>
                      </div>
                      <p className="mt-2 text-sm">{md.orderFlow.lockedDesc}</p>
                      <div className="mt-3 text-xs font-bold">
                        {liveActiveOrder.cropName} · {liveActiveOrder.quantityKg}{" "}
                        kg · ₹{liveActiveOrder.agreedPricePerKg}/kg
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled
                      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#DFD7C4] px-6 text-sm font-extrabold text-[#435A4E] cursor-not-allowed"
                    >
                      <Lock className="h-4 w-4" aria-hidden="true" />
                      <span>{md.orderFlow.confirmPayBtn}</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="rounded-2xl bg-white border border-[#D8E4DD] p-4 space-y-1.5 text-sm">
                      <div className="flex justify-between font-bold text-[#0F1F18]">
                        <span>
                          {liveActiveOrder.cropName} ({liveActiveOrder.quantityKg}{" "}
                          kg × ₹{liveActiveOrder.agreedPricePerKg})
                        </span>
                        <span>
                          ₹{liveActiveOrder.totalAmount.toLocaleString("en-IN")}
                        </span>
                      </div>
                      {(liveActiveOrder.transportFare ?? 0) > 0 && (
                        <div className="flex justify-between text-xs font-semibold text-[#435A4E]">
                          <span>
                            {md.orderFlow.transportFare} (
                            {liveActiveOrder.vehicleType})
                          </span>
                          <span>
                            ₹
                            {(liveActiveOrder.transportFare ?? 0).toLocaleString(
                              "en-IN"
                            )}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-[#D8E4DD] pt-2 text-lg font-extrabold text-[#065F46]">
                        <span>{md.orderFlow.grandTotalLabel}</span>
                        <span>
                          ₹
                          {(
                            liveActiveOrder.totalAmount +
                            (liveActiveOrder.transportFare ?? 0)
                          ).toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs font-bold text-[#065F46]">
                      <ShieldCheck
                        className="mt-0.5 h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{md.orderFlow.escrowNotice}</span>
                    </div>

                    <div>
                      <div className="mb-1.5 text-xs font-bold uppercase text-[#435A4E]">
                        {md.orderFlow.paymentMethodLabel}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(["UPI", "Card", "NetBanking"] as const).map(
                          (method) => (
                            <button
                              key={method}
                              type="button"
                              onClick={() => setPayMethod(method)}
                              className={`min-h-10 rounded-xl border px-4 text-xs font-extrabold cursor-pointer ${
                                payMethod === method
                                  ? "border-[#059669] bg-[#059669] text-white"
                                  : "border-[#D8E4DD] bg-white text-[#0F1F18]"
                              }`}
                            >
                              {method}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    {paymentError && (
                      <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-2.5 text-xs font-bold text-[#991B1B]">
                        {paymentError}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={payingOrder}
                      onClick={() => void handlePayOrder()}
                      className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[#059669] px-6 text-base font-extrabold text-white hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
                    >
                      <CreditCard
                        className="h-5 w-5 text-[#ECFDF5]"
                        aria-hidden="true"
                      />
                      <span>{md.orderFlow.confirmPayBtn}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Tab 1: Crop Marketplace (Expired Listings Auto-Hidden) */}
        {activeTab === "marketplace" && (
          <section className="space-y-5">
            {/* Filters */}
            <div className="grid gap-3 rounded-3xl border border-[#D8E4DD] bg-white p-4 sm:grid-cols-3">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#435A4E]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchCrop}
                  onChange={(e) => setSearchCrop(e.target.value)}
                  placeholder={md.filters.searchPlaceholder}
                  className="min-h-11 w-full rounded-xl border border-[#C7D6CE] bg-white pl-10 pr-3 text-sm font-medium text-[#0F1F18] focus:border-[#059669] focus:outline-none"
                />
              </div>
              <select
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
                className={inputCls}
              >
                <option value="all">{md.filters.allDistricts}</option>
                {districts.map((dist) => (
                  <option key={dist} value={dist}>
                    {dist}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={maxPriceFilter}
                onChange={(e) => setMaxPriceFilter(e.target.value)}
                placeholder={md.filters.maxPriceLabel}
                className={inputCls}
              />
            </div>

            {filteredListings.length === 0 ? (
              <div className="rounded-3xl border border-[#D8E4DD] bg-white p-8 text-center text-sm font-semibold text-[#435A4E]">
                {md.marketplace.empty}
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredListings.map((crop) => {
                  const farmer = state.farmers.find(
                    (f) => f.id === crop.farmerId
                  );
                  const expLabel = new Date(crop.expiresAt).toLocaleDateString();

                  return (
                    <article
                      key={crop.id}
                      className="flex flex-col justify-between rounded-3xl border border-[#D8E4DD] bg-white p-5 shadow-xs"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#065F46]">
                            <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            {md.marketplace.verifiedFarmer}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              crop.transportAvailable
                                ? "bg-[#DCFCE7] text-[#166534]"
                                : "bg-[#FEF3C7] text-[#92400E]"
                            }`}
                          >
                            <Truck className="h-3 w-3" aria-hidden="true" />
                            {crop.transportAvailable
                              ? md.marketplace.transportYes
                              : md.marketplace.transportNo}
                          </span>
                        </div>

                        <h3 className="mt-3 flex items-center gap-2 text-lg font-extrabold text-[#0F1F18]">
                          <Sprout
                            className="h-5 w-5 text-[#059669]"
                            aria-hidden="true"
                          />
                          <span>{crop.cropName}</span>
                        </h3>

                        <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#435A4E]">
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {farmer?.fullName} · {crop.district}
                          </span>
                        </p>

                        <p className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#059669]">
                          <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {md.marketplace.validUntil}: {expLabel}
                          </span>
                        </p>

                        <div className="mt-4 flex items-end justify-between rounded-2xl border border-[#D8E4DD] bg-white px-4 py-3">
                          <div>
                            <div className="text-[11px] font-bold text-[#435A4E]">
                              {md.marketplace.availableQty}
                            </div>
                            <div className="text-base font-extrabold text-[#0F1F18]">
                              {crop.availableQuantityKg} kg
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-2xl font-extrabold text-[#065F46]">
                              ₹{crop.expectedPricePerKg}
                              <span className="text-xs font-semibold text-[#435A4E]">
                                /kg
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => openOrderForListing(crop)}
                        className="mt-4 min-h-12 w-full rounded-2xl bg-[#059669] px-5 text-sm font-extrabold text-white hover:bg-[#047857] cursor-pointer"
                      >
                        {md.marketplace.orderBtn}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Tab 2: My Orders, Escrow Verification & Auto-SMS Alerts */}
        {activeTab === "orders" && (
          <section className="space-y-4">
            {paidToast && (
              <div className="flex items-center gap-2 rounded-2xl bg-[#ECFDF5] px-4 py-3 text-sm font-bold text-[#065F46]">
                <CheckCircle2 className="h-4 w-4 text-[#059669]" aria-hidden="true" />
                <span>{md.orderFlow.paidToast}</span>
              </div>
            )}

            {mySmsAlerts.length > 0 && (
              <div className="rounded-3xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase text-[#991B1B]">
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  <span>{md.orders.autoSmsTitle}</span>
                </div>
                {mySmsAlerts.map((sms) => (
                  <p key={sms.id} className="text-xs font-semibold text-[#0F1F18]">
                    {sms.message}
                  </p>
                ))}
              </div>
            )}

            {myOrders.length === 0 ? (
              <div className="rounded-3xl border border-[#D8E4DD] bg-white p-8 text-center text-sm font-semibold text-[#435A4E]">
                {md.orders.empty}
              </div>
            ) : (
              myOrders.map((ord) => {
                const farmer = state.farmers.find((f) => f.id === ord.farmerId);
                const isLocked = ord.status === "pending_farmer_price";
                const isReady = ord.status === "ready_for_payment";
                const isCancelled = ord.status === "cancelled_by_farmer";
                const isPaidOrMore =
                  ord.status === "paid" ||
                  ord.status === "in_transit" ||
                  ord.status === "delivered";

                const canVerifyAndRelease =
                  ord.escrowStatus === "escrow_hold" &&
                  (ord.status === "delivered" ||
                    (ord.transportMode === "farmer_provided" &&
                      ord.status === "paid"));

                const stageIdx =
                  ord.status === "delivered"
                    ? 4
                    : ord.status === "in_transit"
                    ? 3
                    : ord.status === "paid"
                    ? 2
                    : 1;

                return (
                  <article
                    key={ord.id}
                    className={`rounded-3xl border p-5 sm:p-6 shadow-xs space-y-4 ${
                      isCancelled
                        ? "border-[#FCA5A5] bg-[#FEF2F2]"
                        : "border-[#D8E4DD] bg-white"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                              isCancelled
                                ? "bg-[#FEE2E2] text-[#991B1B]"
                                : isLocked
                                ? "bg-[#FEF3C7] text-[#92400E]"
                                : isReady
                                ? "bg-[#DCFCE7] text-[#166534]"
                                : "bg-[#ECFDF5] text-[#065F46]"
                            }`}
                          >
                            {isLocked && (
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>{md.orders.status[ord.status]}</span>
                          </span>

                          {ord.escrowStatus === "escrow_hold" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-extrabold text-[#92400E]">
                              <ShieldCheck
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              {md.orders.escrowHoldTag}
                            </span>
                          )}
                          {ord.escrowStatus === "released" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-extrabold text-[#166534]">
                              <CheckCircle2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              {md.orders.escrowReleasedTag}
                            </span>
                          )}
                        </div>

                        <h3 className="mt-2 text-lg font-extrabold text-[#0F1F18]">
                          {ord.cropName} · {ord.quantityKg} kg
                        </h3>
                        <p className="text-xs font-semibold text-[#435A4E]">
                          {farmer?.fullName} · ₹{ord.agreedPricePerKg}/kg
                        </p>
                      </div>

                      <div className="text-right">
                        <div className="text-xl font-extrabold text-[#065F46]">
                          ₹
                          {(
                            ord.totalAmount + (ord.transportFare ?? 0)
                          ).toLocaleString("en-IN")}
                        </div>
                        {(isLocked || isReady) && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedListing(null);
                              setActiveOrderId(ord.id);
                              setFlowStep(3);
                            }}
                            className={`mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold cursor-pointer ${
                              isLocked
                                ? "bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]"
                                : "bg-[#059669] text-white hover:bg-[#047857]"
                            }`}
                          >
                            {isLocked ? (
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <CreditCard
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            )}
                            <span>{md.orders.resumePayBtn}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {isCancelled && (
                      <div className="rounded-2xl border border-[#FCA5A5] bg-white p-3.5 text-xs font-semibold text-[#991B1B]">
                        {md.orders.cancelledPenaltyNote
                          .replace("{penalty}", String(ord.penaltyAmount ?? 0))
                          .replace(
                            "{tr}",
                            String(ord.transporterPenaltyShare ?? 0)
                          )
                          .replace(
                            "{ad}",
                            String(ord.adminPenaltyShare ?? 0)
                          )}
                      </div>
                    )}

                    {/* Live Order Tracking Stepper + Escrow Release */}
                    {isPaidOrMore && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-2 text-center text-xs font-extrabold sm:grid-cols-4">
                          {[
                            { idx: 1, label: md.orders.tracking.placed },
                            { idx: 2, label: md.orders.tracking.packed },
                            { idx: 3, label: md.orders.tracking.inTransit },
                            { idx: 4, label: md.orders.tracking.delivered },
                          ].map((stage) => (
                            <div
                              key={stage.idx}
                              className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-2 ${
                                stageIdx >= stage.idx
                                  ? "border-[#059669] bg-[#059669] text-white"
                                  : "border-[#D8E4DD] bg-white text-[#435A4E]"
                              }`}
                            >
                              <Package
                                className="h-3 w-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="truncate">{stage.label}</span>
                            </div>
                          ))}
                        </div>

                        {ord.transporterQualityChecked && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#A7F3D0] bg-white px-4 py-2.5 text-xs">
                            <span className="font-bold text-[#065F46]">
                              {md.orders.qualityProofPassed}:{" "}
                              {ord.deliveryPhotoRef ?? "Verified"}
                            </span>
                          </div>
                        )}

                        {canVerifyAndRelease && (
                          <button
                            type="button"
                            onClick={() =>
                              verifyMarketerDeliveryAndReleaseEscrow(ord.id)
                            }
                            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#059669] px-5 text-sm font-extrabold text-white hover:bg-[#047857] cursor-pointer"
                          >
                            <ShieldCheck
                              className="h-4 w-4 text-[#ECFDF5]"
                              aria-hidden="true"
                            />
                            <span>{md.orders.verifyReleaseEscrowBtn}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </section>
        )}
      </main>
    </div>
  );
}
