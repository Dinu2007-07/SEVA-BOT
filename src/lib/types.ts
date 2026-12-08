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
  | "delivered";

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
  aadhaarNumber: string;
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
  aadhaarOrPan: string;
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
  createdAt: string;
}

export interface TransportTrip {
  id: string;
  orderId?: string;
  farmerId: string;
  transporterId?: string;
  vehicleType?: string;
  pickupLocation: string;
  dropLocation: string;
  cropName: string;
  weightKg: number;
  kmDistance: number;
  fare: number;
  pickupOtp: string;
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
  payerName: string;
  payerRole: "farmer" | "marketer";
  purpose: string;
  amountInr: number;
  method: "UPI" | "Card" | "NetBanking";
  payoutTo: string;
  status: "captured" | "settled";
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
  overproductionAlerts: OverproductionAlert[];
  userReports: UserReport[];
  sessions: RoleSessions;
}
