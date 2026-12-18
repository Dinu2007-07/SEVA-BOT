export type VerificationStatus = "pending" | "verified" | "rejected";

export type BuyerCategory =
  | "maligai_kadai"
  | "supermarket"
  | "hotel_restaurant"
  | "hostel"
  | "contractor"
  | "wholesale"
  | "other";

export type MarketerOrderStatus =
  | "pending_farmer_price"
  | "ready_for_payment"
  | "paid"
  | "in_transit"
  | "delivered"
  | "cancelled_by_farmer";

export type EscrowStatus =
  | "not_funded"
  | "escrow_hold"
  | "released"
  | "refunded_with_penalty";

export type TripStatus =
  | "requested"
  | "arriving"
  | "picked_up"
  | "in_transit"
  | "delivered"
  | "cancelled";

export interface FarmerAccount {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  /** Masked Aadhaar (XXXX-XXXX-1234) only — UIDAI / DPDP compliant */
  aadhaarNumber: string;
  aadhaarRefId: string;
  panNumber: string;
  bankAccountNumber: string;
  accountHolderName: string;
  bankName: string;
  bankBranch: string;
  city: string;
  state: string;
  country: string;
  pattaDetails: string;
  verificationStatus: VerificationStatus;
  verifiedBadge: boolean;
  notificationsEnabled?: boolean;
  rejectionReason?: string;
  submittedAt: string;
}

export interface FarmerLand {
  id: string;
  farmerId: string;
  totalAcres: number;
  cents: number;
  landInUse: number;
  district: string;
  primaryCrops: string[];
}

export interface CropListing {
  id: string;
  farmerId: string;
  cropName: string;
  availableQuantityKg: number;
  expectedPricePerKg: number;
  district: string;
  transportAvailable: boolean;
  expiresAt: string;
  isOfflineSaleLocked?: boolean;
  lockedOrderId?: string;
  isActive: boolean;
}

export interface GovtOfficial {
  id: string;
  email: string;
  officialName: string;
  designation: string;
  district: string;
  securityPin: string;
  failedAttempts: number;
  lockedUntil: string | null;
  trustedDeviceIds: string[];
}

export interface TransporterAccount {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  drivingLicense: string;
  vehicleRc: string;
  vehicleType: string;
  vehicleCapacityKg: number;
  insuranceNumber: string;
  bankOrUpi: string;
  isOnline: boolean;
  verificationStatus: VerificationStatus;
  verifiedBadge: boolean;
  notificationsEnabled?: boolean;
  rejectionReason?: string;
  submittedAt: string;
}

export interface MarketerAccount {
  id: string;
  businessName: string;
  buyerCategory: BuyerCategory;
  phone: string;
  email?: string;
  /** Masked Aadhaar (XXXX-XXXX-1234) or PAN — UIDAI / DPDP compliant */
  aadhaarOrPan: string;
  kycRefId: string;
  deliveryAddress: string;
  gstOrTradeLicense?: string;
  verificationStatus: VerificationStatus;
  verifiedBadge: boolean;
  notificationsEnabled?: boolean;
  rejectionReason?: string;
  submittedAt: string;
}

export interface AdminAccount {
  id: string;
  adminCode: string;
  email: string;
  fullName: string;
  password: string;
  securityPin: string;
}

export interface MarketerOrder {
  id: string;
  marketerId: string;
  farmerId: string;
  cropListingId: string;
  cropName: string;
  quantityKg: number;
  agreedPricePerKg: number;
  totalAmount: number;
  transportMode: "farmer_provided" | "sevabot_transporter" | "farmer_requested";
  vehicleType?: string;
  kmDistance?: number;
  transportFare?: number;
  deliveryAddress?: string;
  paymentMethod?: "UPI" | "Card" | "NetBanking";
  status: MarketerOrderStatus;
  escrowStatus?: EscrowStatus;
  transporterQualityChecked?: boolean;
  deliveryPhotoRef?: string;
  buyerDeliveryVerified?: boolean;
  escrowReleasedAt?: string;
  penaltyAmount?: number;
  transporterPenaltyShare?: number;
  adminPenaltyShare?: number;
  cancelledAt?: string;
  createdAt: string;
}

export interface TransportTrip {
  id: string;
  orderId?: string;
  poolId?: string;
  farmerId: string;
  transporterId?: string;
  vehicleType?: string;
  pickupLocation: string;
  dropLocation: string;
  cropName: string;
  weightKg: number;
  kmDistance: number;
  basePickupCharge?: number;
  fare: number;
  pickupOtp: string;
  qualityCheckPassed?: boolean;
  deliveryPhotoRef?: string;
  status: TripStatus;
  declinedByIds?: string[];
  sosAlert: boolean;
  sosTriggeredAt?: string;
}

export interface DailyMarketPrice {
  id: string;
  cropName: string;
  keywords: string[];
  district: string;
  mandiName: string;
  pricePerKg: number;
  minPrice: number;
  maxPrice: number;
  changeText: string;
  trend: "up" | "down" | "flat";
}

export interface KmRate {
  id: string;
  vehicleType: string;
  capacityLabel: string;
  /** Admin-configured Base Pickup Charge (₹) */
  baseFare: number;
  ratePerKm: number;
}

export interface FarmerAiSubscription {
  id: string;
  farmerId: string;
  farmerName: string;
  phone: string;
  planName: string;
  amountInr: number;
  paymentMethod: "UPI" | "Card" | "NetBanking";
  status: "active" | "expired";
  subscribedAt: string;
}

export interface OnlinePaymentLog {
  id: string;
  referenceId: string;
  orderId?: string;
  payerName: string;
  payerRole: "farmer" | "marketer";
  purpose: string;
  amountInr: number;
  method: "UPI" | "Card" | "NetBanking";
  payoutTo: string;
  status: "captured" | "escrow_hold" | "settled" | "penalty_split";
  createdAt: string;
}

export interface SmsNotification {
  id: string;
  recipientRole: "marketer" | "farmer" | "transporter";
  recipientPhone: string;
  recipientName: string;
  orderId?: string;
  message: string;
  createdAt: string;
}

export interface OverproductionAlert {
  id: string;
  district: string;
  cropName: string;
  surplusPercent: number;
  reportedAcres: number;
  severity: "high" | "critical";
  acknowledged: boolean;
}

export interface UserReport {
  id: string;
  reporterId?: string;
  reporterRole: "farmer" | "transporter" | "marketer" | "government";
  reporterName: string;
  reporterPhone: string;
  reporterEmail: string;
  title: string;
  description: string;
  status: "open" | "resolved";
  createdAt: string;
}

export interface RoleSessions {
  farmerId: string | null;
  govtEmail: string | null;
  transporterId: string | null;
  marketerId: string | null;
  adminId: string | null;
}

export interface SevaBotState {
  farmers: FarmerAccount[];
  farmerLands: FarmerLand[];
  cropListings: CropListing[];
  govtAllowlist: GovtOfficial[];
  transporters: TransporterAccount[];
  marketers: MarketerAccount[];
  admins: AdminAccount[];
  marketerOrders: MarketerOrder[];
  transportTrips: TransportTrip[];
  kmRates: KmRate[];
  aiSubscriptions: FarmerAiSubscription[];
  paymentLogs: OnlinePaymentLog[];
  smsNotifications: SmsNotification[];
  overproductionAlerts: OverproductionAlert[];
  userReports: UserReport[];
  sessions: RoleSessions;
}
