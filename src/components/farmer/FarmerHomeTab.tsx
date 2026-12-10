"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  Lock,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  Sprout,
  Trash2,
  TrendingDown,
  TrendingUp,
  Truck,
  User,
} from "lucide-react";
import {
  computeExpiryIso,
  getFutureDateInputValue,
  isListingExpired,
} from "@/lib/compliance";
import { useTranslation } from "@/lib/i18n";
import { DAILY_MARKET_PRICES } from "@/lib/seedData";
import { useStore } from "@/lib/store";
import type { FarmerAccount } from "@/lib/types";

export function FarmerHomeTab({ farmer }: { farmer: FarmerAccount }) {
  const { t } = useTranslation();
  const {
    state,
    updateFarmerLand,
    addCropListing,
    renewCropListing,
    deleteCropListing,
    acceptMarketerTransportRequest,
    cancelMarketerOrderByFarmer,
  } = useStore();
  const fh = t.farmerDashboard.home;

  const land = state.farmerLands.find((l) => l.farmerId === farmer.id);

  // Land edit state
  const [editingLand, setEditingLand] = useState(false);
  const [totalAcres, setTotalAcres] = useState(String(land?.totalAcres ?? 2));
  const [cents, setCents] = useState(String(land?.cents ?? 0));
  const [landInUse, setLandInUse] = useState(String(land?.landInUse ?? 1.5));
  const [district, setDistrict] = useState(land?.district ?? farmer.city);
  const [cropsText, setCropsText] = useState(
    land?.primaryCrops.join(", ") ?? "Paddy, Banana"
  );

  // Sell Crop state
  const [cropName, setCropName] = useState("");
  const [qtyKg, setQtyKg] = useState("");
  const [expectedPrice, setExpectedPrice] = useState("");
  const [transportAvailable, setTransportAvailable] = useState(true);
  const [expiryHours, setExpiryHours] = useState<48 | 72 | 168 | null>(72);
  const [expiryDate, setExpiryDate] = useState(() =>
    getFutureDateInputValue(72)
  );
  const [minExpiryDate] = useState(() => getFutureDateInputValue(0));
  const [cropToast, setCropToast] = useState(false);

  // Marketer transport request price overrides & cancellation confirmations
  const [priceInputs, setPriceInputs] = useState<Record<string, string>>({});
  const [unlockToast, setUnlockToast] = useState(false);
  const [confirmCancelOrderId, setConfirmCancelOrderId] = useState<
    string | null
  >(null);
  const [cancelBanner, setCancelBanner] = useState<string | null>(null);

  // Match Daily Market Prices to farmer's land crops & district
  const farmerCropsLower = (land?.primaryCrops ?? []).map((c) =>
    c.toLowerCase()
  );
  const matchedPrices = DAILY_MARKET_PRICES.filter((mp) => {
    const matchesCrop = mp.keywords.some((kw) =>
      farmerCropsLower.some((fc) => fc.includes(kw))
    );
    const matchesDistrict =
      land?.district &&
      mp.district.toLowerCase() === land.district.toLowerCase();
    return matchesCrop || matchesDistrict;
  });
  const displayPrices =
    matchedPrices.length > 0 ? matchedPrices : DAILY_MARKET_PRICES.slice(0, 3);

  const myListings = state.cropListings.filter(
    (c) => c.farmerId === farmer.id && c.isActive
  );
  const incomingRequests = state.marketerOrders.filter(
    (ord) =>
      ord.farmerId === farmer.id && ord.status === "pending_farmer_price"
  );
  const activeBookedOrders = state.marketerOrders.filter(
    (ord) =>
      ord.farmerId === farmer.id &&
      ord.status !== "delivered" &&
      ord.status !== "cancelled_by_farmer"
  );

  const handleSaveLand = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedCrops = cropsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    updateFarmerLand(farmer.id, {
      totalAcres: Number(totalAcres),
      cents: Number(cents),
      landInUse: Number(landInUse),
      district,
      primaryCrops: parsedCrops,
    });
    setEditingLand(false);
  };

  const handleSelectExpiryPreset = (hours: 48 | 72 | 168) => {
    setExpiryHours(hours);
    setExpiryDate(getFutureDateInputValue(hours));
  };

  const handlePostCrop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cropName.trim() || !qtyKg || !expectedPrice) return;
    const expiresAt = computeExpiryIso(expiryHours, expiryDate);

    addCropListing({
      farmerId: farmer.id,
      cropName,
      availableQuantityKg: Number(qtyKg),
      expectedPricePerKg: Number(expectedPrice),
      district: land?.district || farmer.city,
      transportAvailable,
      expiresAt,
    });
    setCropName("");
    setQtyKg("");
    setExpectedPrice("");
    setCropToast(true);
    setTimeout(() => setCropToast(false), 3000);
  };

  const handleAcceptRequest = (orderId: string, defaultPrice: number) => {
    const val = Number(priceInputs[orderId] ?? defaultPrice + 4);
    acceptMarketerTransportRequest(orderId, val);
    setUnlockToast(true);
    setTimeout(() => setUnlockToast(false), 3000);
  };

  const handleConfirmCancelOrder = (orderId: string) => {
    const res = cancelMarketerOrderByFarmer(orderId);
    setConfirmCancelOrderId(null);
    if (res) {
      setCancelBanner(res.smsMessage);
      setTimeout(() => setCancelBanner(null), 6000);
    }
  };

  const bigInputCls =
    "min-h-12 w-full rounded-2xl border border-[#CFC5B0] bg-white px-4 text-base font-bold text-[#1B261E] focus:border-[#1B4332] focus:outline-none";

  return (
    <div className="space-y-5">
      {/* 1. Profile + Land Card */}
      <section className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-[#52B788] bg-[#1B4332] text-[#FAF7F0] shadow-xs">
              <User className="h-8 w-8" aria-hidden="true" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B4332] px-3 py-1 text-xs font-bold text-[#FAF7F0]">
                <BadgeCheck
                  className="h-4 w-4 text-[#52B788]"
                  aria-hidden="true"
                />
                <span>{t.auth.farmer.verifiedFarmerBadge}</span>
              </span>
              <h2 className="mt-1.5 text-xl font-extrabold text-[#1B261E]">
                {farmer.fullName}
              </h2>
              <p className="flex items-center gap-1.5 text-sm font-semibold text-[#4C5E52]">
                <Phone className="h-3.5 w-3.5 text-[#40916C]" aria-hidden="true" />
                <span>+91 {farmer.phone}</span>
                <span>·</span>
                <MapPin className="h-3.5 w-3.5 text-[#40916C]" aria-hidden="true" />
                <span>{land?.district || farmer.city}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setTotalAcres(String(land?.totalAcres ?? 2));
              setCents(String(land?.cents ?? 0));
              setLandInUse(String(land?.landInUse ?? 1.5));
              setDistrict(land?.district ?? farmer.city);
              setCropsText(land?.primaryCrops.join(", ") ?? "Paddy, Banana");
              setEditingLand((prev) => !prev);
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-[#B7DFC7] bg-[#E5F3EB] px-4 py-2 text-sm font-bold text-[#1B4332] hover:bg-[#D4ECDD] cursor-pointer"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            <span>{fh.editLand}</span>
          </button>
        </div>

        {/* Land Metrics */}
        <div className="mt-5 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-2xl border border-[#DFD7C4] bg-white p-3.5">
            <div className="text-2xl font-extrabold text-[#1B4332]">
              {land?.totalAcres ?? 0}
            </div>
            <div className="mt-0.5 text-xs font-bold text-[#4C5E52]">
              {t.auth.farmer.acresUnit}
            </div>
          </div>
          <div className="rounded-2xl border border-[#DFD7C4] bg-white p-3.5">
            <div className="text-2xl font-extrabold text-[#1B4332]">
              {land?.cents ?? 0}
            </div>
            <div className="mt-0.5 text-xs font-bold text-[#4C5E52]">
              {t.auth.farmer.centsUnit}
            </div>
          </div>
          <div className="rounded-2xl border border-[#B7DFC7] bg-[#E5F3EB] p-3.5">
            <div className="text-2xl font-extrabold text-[#1B4332]">
              {land?.landInUse ?? 0}
            </div>
            <div className="mt-0.5 text-xs font-bold text-[#1B4332]">
              {t.auth.farmer.inUseLabel}
            </div>
          </div>
        </div>

        {land && land.primaryCrops.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {land.primaryCrops.map((crop) => (
              <span
                key={crop}
                className="inline-flex items-center gap-1 rounded-full bg-[#EBE3D2] px-3 py-1 text-xs font-bold text-[#1B261E]"
              >
                <Sprout className="h-3.5 w-3.5 text-[#40916C]" aria-hidden="true" />
                {crop}
              </span>
            ))}
          </div>
        )}

        {/* Inline Edit Land Form */}
        {editingLand && (
          <form
            onSubmit={handleSaveLand}
            className="mt-5 rounded-2xl border border-[#B7DFC7] bg-white p-4 space-y-3"
          >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#4C5E52]">
                  {fh.totalAcresLabel}
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={totalAcres}
                  onChange={(e) => setTotalAcres(e.target.value)}
                  className={bigInputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#4C5E52]">
                  {fh.centsLabel}
                </label>
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={cents}
                  onChange={(e) => setCents(e.target.value)}
                  className={bigInputCls}
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="mb-1 block text-xs font-bold text-[#4C5E52]">
                  {fh.landInUseLabel}
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={landInUse}
                  onChange={(e) => setLandInUse(e.target.value)}
                  className={bigInputCls}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#4C5E52]">
                  {fh.districtLabel}
                </label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className={bigInputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#4C5E52]">
                  {fh.cropsLabel}
                </label>
                <input
                  type="text"
                  value={cropsText}
                  onChange={(e) => setCropsText(e.target.value)}
                  className={bigInputCls}
                />
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="submit"
                className="min-h-11 flex-1 rounded-2xl bg-[#1B4332] px-5 text-sm font-extrabold text-[#FAF7F0] hover:bg-[#245741] cursor-pointer"
              >
                {fh.saveLand}
              </button>
              <button
                type="button"
                onClick={() => setEditingLand(false)}
                className="min-h-11 rounded-2xl border border-[#DFD7C4] bg-[#F4EFE4] px-5 text-sm font-bold text-[#1B261E] cursor-pointer"
              >
                {fh.cancel}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 2. Daily Market Price Card */}
      <section className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-[#1B261E]">
              {fh.marketTitle}
            </h2>
            <p className="text-xs font-semibold text-[#40916C]">
              {fh.marketMatched}
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {displayPrices.map((mp) => (
            <div
              key={mp.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#DFD7C4] bg-white p-4"
            >
              <div>
                <div className="text-base font-extrabold text-[#1B261E]">
                  {mp.cropName}
                </div>
                <div className="text-xs font-medium text-[#4C5E52]">
                  {mp.mandiName}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xl font-extrabold text-[#1B4332]">
                  ₹{mp.pricePerKg}
                  <span className="text-xs font-semibold text-[#4C5E52]">
                    {" "}
                    {fh.perKg}
                  </span>
                </div>
                <span
                  className={`inline-flex items-center gap-0.5 text-xs font-bold ${
                    mp.trend === "up"
                      ? "text-[#2D6A4F]"
                      : mp.trend === "down"
                      ? "text-[#B91C1C]"
                      : "text-[#4C5E52]"
                  }`}
                >
                  {mp.trend === "up" && (
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {mp.trend === "down" && (
                    <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{mp.changeText}</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Sell Crop Quick Card with Auto-Expiry Presets */}
      <section className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <Sprout className="h-5 w-5 text-[#40916C]" aria-hidden="true" />
          <h2 className="text-lg font-extrabold text-[#1B261E]">
            {fh.sellTitle}
          </h2>
        </div>

        {cropToast && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[#E5F3EB] px-4 py-3 text-sm font-bold text-[#1B4332]">
            <CheckCircle2 className="h-4 w-4 text-[#2D6A4F]" aria-hidden="true" />
            <span>{fh.cropPostedToast}</span>
          </div>
        )}

        <form onSubmit={handlePostCrop} className="mt-4 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-bold text-[#1B261E]">
              {fh.cropNameLabel}
            </label>
            <input
              type="text"
              value={cropName}
              onChange={(e) => setCropName(e.target.value)}
              placeholder={fh.cropPlaceholder}
              className={bigInputCls}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-bold text-[#1B261E]">
                {fh.qtyLabel}
              </label>
              <input
                type="number"
                min={1}
                value={qtyKg}
                onChange={(e) => setQtyKg(e.target.value)}
                placeholder="500"
                className={bigInputCls}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-bold text-[#1B261E]">
                {fh.priceLabel}
              </label>
              <input
                type="number"
                min={1}
                value={expectedPrice}
                onChange={(e) => setExpectedPrice(e.target.value)}
                placeholder="34"
                className={bigInputCls}
              />
            </div>
          </div>

          {/* Listing Expiry Date + Quick Presets */}
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#1B261E]">
              <CalendarClock className="h-4 w-4 text-[#40916C]" aria-hidden="true" />
              <span>{fh.expiryLabel}</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {([
                { hrs: 48 as const, label: fh.expiry48h },
                { hrs: 72 as const, label: fh.expiry72h },
                { hrs: 168 as const, label: fh.expiry7d },
              ]).map((preset) => (
                <button
                  key={preset.hrs}
                  type="button"
                  onClick={() => handleSelectExpiryPreset(preset.hrs)}
                  className={`min-h-11 rounded-2xl border-2 text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                    expiryHours === preset.hrs
                      ? "border-[#1B4332] bg-[#1B4332] text-[#FAF7F0]"
                      : "border-[#DFD7C4] bg-white text-[#1B261E]"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <input
              type="date"
              value={expiryDate}
              min={minExpiryDate}
              onChange={(e) => {
                setExpiryHours(null);
                setExpiryDate(e.target.value);
              }}
              className={`mt-2 ${bigInputCls}`}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-bold text-[#1B261E]">
              {fh.transportAvailableLabel}
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTransportAvailable(true)}
                className={`min-h-12 rounded-2xl border-2 text-base font-extrabold transition cursor-pointer ${
                  transportAvailable
                    ? "border-[#1B4332] bg-[#1B4332] text-[#FAF7F0]"
                    : "border-[#DFD7C4] bg-white text-[#1B261E]"
                }`}
              >
                {fh.yes}
              </button>
              <button
                type="button"
                onClick={() => setTransportAvailable(false)}
                className={`min-h-12 rounded-2xl border-2 text-base font-extrabold transition cursor-pointer ${
                  !transportAvailable
                    ? "border-[#1B4332] bg-[#1B4332] text-[#FAF7F0]"
                    : "border-[#DFD7C4] bg-white text-[#1B261E]"
                }`}
              >
                {fh.no}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="min-h-14 w-full rounded-2xl bg-[#1B4332] px-6 text-base font-extrabold text-[#FAF7F0] shadow-sm transition hover:bg-[#245741] cursor-pointer"
          >
            {fh.postCropBtn}
          </button>
        </form>

        {myListings.length > 0 && (
          <div className="mt-5 border-t border-[#DFD7C4] pt-4 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#4C5E52]">
              {fh.myListingsTitle}
            </div>
            {myListings.map((item) => {
              const expired = isListingExpired(item.expiresAt);
              const expDateStr = new Date(item.expiresAt).toLocaleDateString();
              return (
                <div
                  key={item.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-sm ${
                    expired
                      ? "border-[#FCA5A5] bg-[#FEF2F2]"
                      : "border-[#DFD7C4] bg-white"
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-[#1B261E]">
                        {item.cropName} · {item.availableQuantityKg} kg
                      </span>
                      {expired ? (
                        <span className="rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-extrabold text-[#991B1B]">
                          {fh.expiredBadge}
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#E5F3EB] px-2.5 py-0.5 text-[11px] font-bold text-[#1B4332]">
                          {fh.validTill}: {expDateStr}
                        </span>
                      )}
                      {item.isOfflineSaleLocked && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-extrabold text-[#92400E]">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          {fh.offlineLockedBadge}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs font-bold text-[#1B4332]">
                      ₹{item.expectedPricePerKg} {fh.perKg} ·{" "}
                      {item.transportAvailable ? fh.yes : fh.no}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {expired && (
                      <button
                        type="button"
                        onClick={() => renewCropListing(item.id, 72)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#1B4332] px-3 text-xs font-extrabold text-[#FAF7F0] hover:bg-[#245741] cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{fh.renewBtn}</span>
                      </button>
                    )}
                    {!item.isOfflineSaleLocked && (
                      <button
                        type="button"
                        onClick={() => deleteCropListing(item.id)}
                        className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[#FCA5A5] bg-white px-2.5 text-xs font-bold text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
                        aria-label={fh.deleteListingBtn}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{fh.deleteListingBtn}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Marketer Transport Requests & Active Booked Orders (with 10% Penalty Cancellation) */}
      <section className="rounded-3xl border border-[#DFD7C4] bg-[#FAF7F0] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Truck className="h-5 w-5 text-[#B45309]" aria-hidden="true" />
          <h2 className="text-lg font-extrabold text-[#1B261E]">
            {fh.requestsTitle}
          </h2>
        </div>

        {unlockToast && (
          <div className="flex items-center gap-2 rounded-2xl bg-[#E5F3EB] px-4 py-3 text-sm font-bold text-[#1B4332]">
            <CheckCircle2 className="h-4 w-4 text-[#2D6A4F]" aria-hidden="true" />
            <span>{fh.unlockedToast}</span>
          </div>
        )}

        {cancelBanner && (
          <div className="flex items-start gap-2 rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-xs font-bold text-[#991B1B]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{cancelBanner}</span>
          </div>
        )}

        {incomingRequests.length === 0 ? (
          <p className="text-sm text-[#4C5E52]">{fh.noRequests}</p>
        ) : (
          <div className="space-y-3">
            {incomingRequests.map((ord) => {
              const buyer = state.marketers.find(
                (m) => m.id === ord.marketerId
              );
              const suggested = String(ord.agreedPricePerKg + 4);
              const val = priceInputs[ord.id] ?? suggested;
              return (
                <div
                  key={ord.id}
                  className="rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-base font-extrabold text-[#1B261E]">
                        {ord.cropName} · {ord.quantityKg} kg
                      </div>
                      <div className="text-xs font-semibold text-[#78350F]">
                        {fh.buyerLabel}: {buyer?.businessName ?? ord.marketerId}
                      </div>
                    </div>
                    <span className="rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold text-[#92400E] border border-[#FDE68A]">
                      {fh.currentPrice}: ₹{ord.agreedPricePerKg} {fh.perKg}
                    </span>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#78350F]">
                      {fh.newPriceLabel}
                    </label>
                    <div className="flex flex-col gap-2.5 sm:flex-row">
                      <input
                        type="number"
                        min={ord.agreedPricePerKg}
                        value={val}
                        onChange={(e) =>
                          setPriceInputs((prev) => ({
                            ...prev,
                            [ord.id]: e.target.value,
                          }))
                        }
                        className={bigInputCls}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleAcceptRequest(ord.id, ord.agreedPricePerKg)
                        }
                        className="min-h-12 shrink-0 rounded-2xl bg-[#1B4332] px-5 text-sm font-extrabold text-[#FAF7F0] hover:bg-[#245741] cursor-pointer"
                      >
                        {fh.acceptUpdateBtn}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Active Booked Orders with Offline Lock + 10% Penalty Cancel */}
        {activeBookedOrders.length > 0 && (
          <div className="border-t border-[#DFD7C4] pt-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[#4C5E52]">
              {fh.bookedOrdersTitle}
            </div>
            {activeBookedOrders.map((ord) => {
              const buyer = state.marketers.find(
                (m) => m.id === ord.marketerId
              );
              const penalty = Math.max(1, Math.round(ord.totalAmount * 0.1));
              const halfShare = Math.round(penalty / 2);
              const isConfirming = confirmCancelOrderId === ord.id;

              return (
                <div
                  key={ord.id}
                  className="rounded-2xl border border-[#DFD7C4] bg-white p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-[#1B261E]">
                          {ord.cropName} · {ord.quantityKg} kg (₹
                          {ord.totalAmount.toLocaleString("en-IN")})
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#92400E]">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          {fh.offlineLockedBadge}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-[#4C5E52]">
                        {fh.buyerLabel}: {buyer?.businessName ?? ord.marketerId} ·{" "}
                        {ord.status}
                      </div>
                    </div>

                    {!isConfirming && (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelOrderId(ord.id)}
                        className="min-h-10 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 text-xs font-extrabold text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        {fh.cancelOrderBtn}
                      </button>
                    )}
                  </div>

                  {isConfirming && (
                    <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3.5 space-y-2.5">
                      <p className="text-xs font-bold text-[#991B1B]">
                        {fh.cancelPenaltyWarning
                          .replace("{penalty}", String(penalty))
                          .replace("{share}", String(halfShare))}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleConfirmCancelOrder(ord.id)}
                          className="min-h-9 rounded-xl bg-[#991B1B] px-4 text-xs font-extrabold text-white hover:bg-[#7F1D1D] cursor-pointer"
                        >
                          {fh.confirmCancelBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelOrderId(null)}
                          className="min-h-9 rounded-xl border border-[#DFD7C4] bg-white px-3.5 text-xs font-bold text-[#1B261E] cursor-pointer"
                        >
                          {fh.cancel}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
