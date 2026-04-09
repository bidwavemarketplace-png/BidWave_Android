export type Locale = "en" | "sk" | "cs";

export type RootStackParamList = {
  Auth: undefined;
  MainTabs: undefined;
  LiveShow: { showId: string };
  BidReadiness: { redirectShowId?: string; nextStep?: "seller" | "done" } | undefined;
  SellerReadiness: { nextStep?: "bid" | "done" } | undefined;
  ShowSetup: { showId: string };
  LegalDocument: { document: LegalDocumentType };
};

export type LegalDocumentType = "terms" | "sellerTerms" | "privacy";

export type TabParamList = {
  Discover: undefined;
  Sell: undefined;
  Stream: undefined;
  Account: undefined;
};

export type ShowStatus = "live" | "scheduled" | "ended" | "cancelled";
export type OrderStatus = "paid" | "fulfillment_pending" | "shipped";

export type ShowItem = {
  id: string;
  title: string;
  category?: string;
  mode: "auction" | "buy_now";
  priceLabel: string;
  currency?: "EUR" | "CZK";
  imageUrl?: string;
  startPrice?: number;
  buyNowPrice?: number;
  queuePosition?: number;
  lotStatus?: "queued" | "live" | "sold";
};

export type LiveShow = {
  id: string;
  title: string;
  sellerName: string;
  status: ShowStatus;
  scheduledForIso?: string;
  auctionStatus?: "scheduled" | "live" | "ended" | "settled" | "cancelled";
  auctionEndsAt?: string;
  startsAt: string;
  viewers: number;
  coverTone: [string, string];
  description: string;
  currentBid?: number;
  minIncrement?: number;
  highestBidder?: string;
  activeItemId?: string;
  grossRevenue?: number;
  netRevenue?: number;
  recentWinner?: {
    itemId: string;
    itemTitle: string;
    winnerName: string;
    amount: number;
    settledAt: string;
  };
  items: ShowItem[];
};

export type ApiStatus = "idle" | "loading" | "ready" | "fallback";

export type Order = {
  id: string;
  kind: "won" | "sold";
  buyerName?: string;
  buyerId?: string;
  sellerId?: string;
  showId?: string;
  showTitle: string;
  sellerName: string;
  totalLabel: string;
  status: OrderStatus;
  placedAt: string;
  shipmentGroupLabel?: string;
  itemTitles?: string[];
  shippingLabel?: string;
  trackingNumber?: string;
  providerLabel?: string;
};

export type AuctionSettlementResult = {
  order: Order;
  shipmentGroupId: string;
  shippingStatus: "open" | "shipping_pending" | "shipping_paid";
  chargedAmount: number;
  currency: string;
};

export type PlaceBidResult = {
  accepted: boolean;
  currentPrice: number;
};

export type MaxBidPreference = {
  showId: string;
  itemId: string;
  userId: string;
  buyerName: string;
  maxAmount: number;
  createdAt: string;
  updatedAt: string;
};

export type ScheduledShowReminder = {
  showId: string;
  title: string;
  scheduledForIso: string;
  notificationId: string;
  notifiedLiveAt?: string;
};

export type SellerSummary = {
  storeName: string;
  status: "approved" | "pending_review";
  upcomingShows: number;
  liveShows: number;
  orders: number;
  gmvLabel: string;
};

export type CreateShowInput = {
  title: string;
  description: string;
  scheduledFor: string;
  category: string;
  sellerName?: string;
};

export type QueueItemInput = {
  title: string;
  category: string;
  mode: "auction" | "buy_now";
  currency: "EUR" | "CZK";
  imageUrl?: string;
  startPrice?: number;
  buyNowPrice?: number;
};

export type CatalogSearchResult = {
  id: string;
  itemId: string;
  itemTitle: string;
  itemCategory: string;
  queuePosition: number;
  sellerName: string;
  showId: string;
  showTitle: string;
  showStatus: ShowStatus;
  startsAt: string;
};

export type ChatMessage = {
  id: string;
  showId: string;
  author: string;
  text: string;
  createdAt: string;
  kind: "seller" | "buyer" | "system";
};

export type BuyerBidReadinessStatus = "not_ready" | "ready" | "payment_retry_required" | "restricted";

export type BuyerBidReadinessProfile = {
  ready: boolean;
  status: BuyerBidReadinessStatus;
  fullName?: string;
  dateOfBirth?: string;
  line1?: string;
  city?: string;
  postalCode?: string;
  countryCode?: string;
  phone?: string;
  defaultShippingAddressId?: string;
  defaultShippingMethodId?: string;
  defaultPaymentMethodId?: string;
  termsAcceptedAt?: string;
  shippingAddressSummary?: string;
  shippingMethodLabel?: string;
  cardSummary?: string;
  shippingProvider?: "packeta" | "balikovna";
  pickupPointId?: string;
  pickupPointLabel?: string;
  shippingPrice?: number;
};

export type BuyerBidReadinessInput = {
  fullName: string;
  dateOfBirth: string;
  line1: string;
  city: string;
  postalCode: string;
  countryCode: string;
  phone: string;
  defaultShippingMethodId: string;
  paymentMethodToken: string;
  acceptsInstantLotCharges: boolean;
  acceptsGroupedShippingCharges: boolean;
  shippingProvider?: "packeta" | "balikovna";
  pickupPointId?: string;
  pickupPointLabel?: string;
  shippingPrice?: number;
};

export type FavoriteLotKeyword = {
  id: string;
  value: string;
  createdAt: string;
};

export type SellerType = "trader" | "non_trader";
export type SellerReadinessStatus = "not_ready" | "ready";

export type SellerReadinessProfile = {
  ready: boolean;
  status: SellerReadinessStatus;
  sellerType?: SellerType;
  fullName?: string;
  dateOfBirth?: string;
  line1?: string;
  city?: string;
  postalCode?: string;
  countryCode?: string;
  phone?: string;
  businessName?: string;
  companyId?: string;
  vatId?: string;
  feeAcceptedAt?: string;
  sellerTermsAcceptedAt?: string;
};

export type SellerReadinessInput = {
  sellerType: SellerType;
  fullName: string;
  dateOfBirth: string;
  line1: string;
  city: string;
  postalCode: string;
  countryCode: string;
  phone: string;
  businessName?: string;
  companyId?: string;
  vatId?: string;
  acceptsSellerFee: boolean;
  acceptsSellerTerms: boolean;
};

export type StreamingProfile = {
  serverUrl: string;
  hostToken: string;
  viewerToken: string;
};

export type StreamingCredentials = StreamingProfile & {
  roomName: string;
};
