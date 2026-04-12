import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  AuctionSettlementResult,
  BuyNowListing,
  BuyerBidReadinessInput,
  BuyerBidReadinessProfile,
  CatalogSearchResult,
  CreateShowInput,
  LiveShow,
  MaxBidPreference,
  QueueItemInput,
  Order,
  SellerChatThreadSummary,
  SellerProfileMessage,
  StreamingCredentials
} from "../types";

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || "https://bidwaveapi-production.up.railway.app";
const VIEWER_DEVICE_ID_KEY = "bidwave-viewer-device-id";
let viewerDeviceIdPromise: Promise<string> | null = null;

type ApiShowSummary = {
  id: string;
  title: string;
  sellerName: string;
  status: "live" | "scheduled" | "ended" | "cancelled";
  scheduledFor: string;
  likeCount?: number;
  likedByUser?: boolean;
};

type ApiShowDetail = ApiShowSummary & {
  description: string;
  viewers: number;
  coverImage: string;
  grossRevenue?: number;
  netRevenue?: number;
  likeCount?: number;
  likedByUser?: boolean;
  recentWinner?: {
    itemId: string;
    itemTitle: string;
    winnerName: string;
    amount: number;
    settledAt: string;
  };
  items: Array<{
    id: string;
    title: string;
    category: string;
    pricingMode: "auction" | "buy_now";
    imageUrl?: string;
    startPrice?: number;
    buyNowPrice?: number;
    currency: string;
    queuePosition?: number;
    lotStatus?: "queued" | "live" | "sold";
  }>;
  activeItemId?: string;
};

type ApiAuction = {
  status: "scheduled" | "live" | "ended" | "settled" | "cancelled";
  currentPrice: number;
  minimumIncrement: number;
  endsAt: string;
  highestBidderName?: string;
};

type ApiOrderSummary = {
  id: string;
  buyerName: string;
  sellerName: string;
  status: "paid" | "fulfillment_pending" | "shipped";
  totalAmount: number;
  currency: string;
  placedAt: string;
  showId?: string;
  showTitle?: string;
  buyerId?: string;
  sellerId?: string;
  orderType?: "won" | "sold";
  itemTitles?: string[];
  shippingAmount?: number;
  trackingNumber?: string;
  deliveryProvider?: string;
};

type ApiBidReadiness = {
  ready: boolean;
  status: "not_ready" | "ready" | "payment_retry_required" | "restricted";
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

const dateTime = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit"
});

function withNoCache(path: string) {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}_ts=${Date.now()}`;
}

async function getViewerDeviceId() {
  if (!viewerDeviceIdPromise) {
    viewerDeviceIdPromise = (async () => {
      const stored = await AsyncStorage.getItem(VIEWER_DEVICE_ID_KEY);
      if (stored) {
        return stored;
      }

      const next = `viewer_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      await AsyncStorage.setItem(VIEWER_DEVICE_ID_KEY, next);
      return next;
    })();
  }

  return viewerDeviceIdPromise;
}

function parseApiErrorMessage(raw: string, fallback: string) {
  if (!raw) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(raw) as {
      message?: string | Array<{ message?: string; path?: string[] }>;
    };

    if (Array.isArray(parsed.message) && parsed.message.length > 0) {
      const first = parsed.message[0];
      if (first?.path?.[0] && first?.message) {
        return `${first.path[0]}: ${first.message}`;
      }

      if (first?.message) {
        return first.message;
      }
    }

    if (typeof parsed.message === "string" && parsed.message.trim()) {
      return parsed.message;
    }
  } catch {
    return raw;
  }

  return fallback;
}

function formatDateLabel(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return dateTime.format(parsed);
}

function toneForStatus(status: "live" | "scheduled" | "ended" | "cancelled"): [string, string] {
  return status === "live" ? ["#A63D40", "#2C1320"] : ["#0B6E4F", "#123524"];
}

function mapApiShow(detail: ApiShowDetail, auction: ApiAuction | null): LiveShow {
  return {
    id: detail.id,
    title: detail.title,
    sellerName: detail.sellerName,
    status: detail.status,
    scheduledForIso: detail.scheduledFor,
    auctionStatus: auction?.status,
    auctionEndsAt: auction?.endsAt,
    startsAt: formatDateLabel(detail.scheduledFor),
    viewers: detail.viewers,
    coverTone: toneForStatus(detail.status),
    description: detail.description,
    currentBid: auction?.currentPrice,
    minIncrement: auction?.minimumIncrement,
    highestBidder: auction?.highestBidderName,
    likeCount: detail.likeCount,
    likedByUser: detail.likedByUser,
    activeItemId: detail.activeItemId,
    grossRevenue: detail.grossRevenue,
    netRevenue: detail.netRevenue,
    recentWinner: detail.recentWinner,
    items: detail.items.map((item) => ({
      id: item.id,
      title: item.title,
      category: item.category,
      mode: item.pricingMode,
      imageUrl: item.imageUrl,
      priceLabel:
        item.pricingMode === "buy_now" && item.buyNowPrice
          ? `${item.buyNowPrice} ${item.currency}`
          : item.startPrice
            ? `${item.startPrice} ${item.currency}`
            : "LIVE_BID",
      currency: item.currency as "EUR" | "CZK",
      startPrice: item.startPrice,
      buyNowPrice: item.buyNowPrice,
      queuePosition: item.queuePosition,
      lotStatus: item.lotStatus
    }))
  } satisfies LiveShow;
}

function mapApiSummary(summary: ApiShowSummary): LiveShow {
  return {
    id: summary.id,
    title: summary.title,
    sellerName: summary.sellerName,
    status: summary.status,
    scheduledForIso: summary.scheduledFor,
    startsAt: formatDateLabel(summary.scheduledFor),
    viewers: summary.status === "live" ? 42 : 0,
    coverTone: toneForStatus(summary.status),
    description: summary.status === "live" ? "Live stream is now broadcasting." : "Scheduled stream is getting ready.",
    currentBid: 0,
    minIncrement: 1,
    items: [],
    likeCount: summary.likeCount,
    likedByUser: summary.likedByUser
  };
}

export async function getShowsFromApi(userId?: string): Promise<LiveShow[]> {
  const params = new URLSearchParams();
  if (userId) {
    params.set("userId", userId);
  }
  const summarySuffix = params.toString() ? `?${params.toString()}` : "";
  const summaryResponse = await fetch(withNoCache(`${API_BASE_URL}/shows${summarySuffix}`));
  if (!summaryResponse.ok) {
    throw new Error("Unable to load shows");
  }

  const summaryPayload = (await summaryResponse.json()) as { items: ApiShowSummary[] };

  const results = await Promise.all(
    summaryPayload.items.map(async (show) => {
      const detailParams = new URLSearchParams();
      if (userId) {
        detailParams.set("userId", userId);
      }
      const detailSuffix = detailParams.toString() ? `?${detailParams.toString()}` : "";
      const detailResponse = await fetch(withNoCache(`${API_BASE_URL}/shows/${show.id}${detailSuffix}`));
      if (!detailResponse.ok) {
        return mapApiSummary(show);
      }

      const detail = (await detailResponse.json()) as ApiShowDetail;
      const auctionResponse = await fetch(withNoCache(`${API_BASE_URL}/shows/${show.id}/auction`));
      const auction = auctionResponse.ok ? ((await auctionResponse.json()) as ApiAuction) : null;

      return mapApiShow(detail, auction);
    })
  );

  return results;
}

export async function getShowFromApi(showId: string, userId?: string): Promise<LiveShow> {
  const params = new URLSearchParams();
  if (userId) {
    params.set("userId", userId);
  }
  const suffix = params.toString() ? `?${params.toString()}` : "";
  const detailResponse = await fetch(withNoCache(`${API_BASE_URL}/shows/${showId}${suffix}`));
  if (!detailResponse.ok) {
    throw new Error(`Unable to load show detail for ${showId}`);
  }

  const detail = (await detailResponse.json()) as ApiShowDetail;
  const auctionResponse = await fetch(withNoCache(`${API_BASE_URL}/shows/${showId}/auction`));
  const auction = auctionResponse.ok ? ((await auctionResponse.json()) as ApiAuction) : null;

  return mapApiShow(detail, auction);
}

export async function toggleShowLikeInApi(showId: string, userId: string): Promise<{
  showId: string;
  likeCount: number;
  liked: boolean;
}> {
  const response = await fetch(`${API_BASE_URL}/shows/${showId}/likes/toggle`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      userId
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(parseApiErrorMessage(errorText, "Unable to update stream like"));
  }

  return (await response.json()) as {
    showId: string;
    likeCount: number;
    liked: boolean;
  };
}

export async function sendViewerHeartbeatToApi(
  showId: string,
  source: "discover" | "live_show"
): Promise<void> {
  const viewerId = await getViewerDeviceId();
  const response = await fetch(`${API_BASE_URL}/shows/${showId}/viewers/heartbeat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      viewerId,
      source
    })
  });

  if (!response.ok) {
    throw new Error("Unable to sync viewer presence");
  }
}

export async function clearViewerPresenceInApi(showId: string): Promise<void> {
  const viewerId = await getViewerDeviceId();
  await fetch(`${API_BASE_URL}/shows/${showId}/viewers/${viewerId}`, {
    method: "DELETE"
  }).catch(() => undefined);
}

export async function getOrdersFromApi(input?: { userId?: string; sellerName?: string }): Promise<Order[]> {
  const params = new URLSearchParams();
  if (input?.userId) {
    params.set("userId", input.userId);
  }
  if (input?.sellerName) {
    params.set("sellerName", input.sellerName);
  }

  const suffix = params.toString() ? `?${params.toString()}` : "";
  const response = await fetch(withNoCache(`${API_BASE_URL}/orders${suffix}`));
  if (!response.ok) {
    throw new Error("Unable to load orders");
  }

  const payload = (await response.json()) as { items: ApiOrderSummary[] };

  return payload.items.map((order) => ({
    id: order.id,
    kind: order.orderType ?? "won",
    buyerName: order.buyerName,
    buyerId: order.buyerId,
    sellerId: order.sellerId,
    showId: order.showId,
    showTitle: order.showTitle ?? "BidWave",
    sellerName: order.sellerName,
    totalLabel: `${order.totalAmount.toFixed(2)} ${order.currency}`,
    status: order.status,
    placedAt: formatDateLabel(order.placedAt),
    itemTitles: order.itemTitles,
    shippingLabel:
      typeof order.shippingAmount === "number" ? `${order.shippingAmount.toFixed(2)} ${order.currency}` : undefined,
    trackingNumber: order.trackingNumber,
    providerLabel: order.deliveryProvider
  }));
}

export async function getStreamingCredentialsFromApi(showId: string): Promise<StreamingCredentials> {
  const response = await fetch(
    withNoCache(`${API_BASE_URL}/streaming/dev-credentials?showId=${encodeURIComponent(showId)}`)
  );
  if (!response.ok) {
    throw new Error("Unable to load streaming credentials");
  }

  return (await response.json()) as StreamingCredentials;
}

export async function getBidReadinessFromApi(userId: string): Promise<BuyerBidReadinessProfile> {
  const response = await fetch(
    withNoCache(`${API_BASE_URL}/buyer/bid-readiness?userId=${encodeURIComponent(userId)}`)
  );
  if (!response.ok) {
    throw new Error("Unable to load bid readiness");
  }

  return (await response.json()) as ApiBidReadiness;
}

export async function saveBidReadinessToApi(
  userId: string,
  input: BuyerBidReadinessInput
): Promise<BuyerBidReadinessProfile> {
  const response = await fetch(`${API_BASE_URL}/buyer/bid-readiness`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      userId,
      address: {
        fullName: input.fullName,
        dateOfBirth: input.dateOfBirth,
        line1: input.line1,
        city: input.city,
        postalCode: input.postalCode,
        countryCode: input.countryCode,
        phone: input.phone
      },
      defaultShippingMethodId: input.defaultShippingMethodId,
      paymentMethodToken: input.paymentMethodToken,
      acceptsInstantLotCharges: input.acceptsInstantLotCharges,
      acceptsGroupedShippingCharges: input.acceptsGroupedShippingCharges,
      shippingProvider: input.shippingProvider,
      pickupPointId: input.pickupPointId,
      pickupPointLabel: input.pickupPointLabel,
      shippingPrice: input.shippingPrice
    })
  });

  if (!response.ok) {
    throw new Error("Unable to save bid readiness");
  }

  return (await response.json()) as ApiBidReadiness;
}

export async function placeBidFromApi(showId: string, amount: number) {
  return placeBidFromApiAsUser(showId, amount, {
    userId: "mobile-demo-user",
    buyerName: "You"
  });
}

export async function placeBidFromApiAsUser(
  showId: string,
  amount: number,
  input: { userId: string; buyerName: string }
) {
  const response = await fetch(`${API_BASE_URL}/shows/${showId}/auction/bids`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      amount,
      clientNonce: `mobile-${Date.now()}`,
      userId: input.userId,
      buyerName: input.buyerName
    })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(parseApiErrorMessage(body, "Unable to place bid"));
  }

  const payload = (await response.json()) as {
    accepted: boolean;
    minimumValidAmount: number;
    auction: {
      currentPrice: number;
      highestBidderName?: string;
    };
  };

  return payload;
}

export async function closeAuctionForSettlement(showId: string) {
  const response = await fetch(`${API_BASE_URL}/shows/${showId}/auction/close`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      userId: "mobile-demo-user"
    })
  });

  if (!response.ok) {
    throw new Error("Unable to close auction");
  }

  return (await response.json()) as {
    status: "ended" | "settled";
    endsAt: string;
  };
}

export async function settleAuctionFromApi(showId: string): Promise<AuctionSettlementResult> {
  return settleAuctionFromApiAsUser(showId, {
    userId: "mobile-demo-user",
    buyerName: "You"
  });
}

export async function settleAuctionFromApiAsUser(
  showId: string,
  input: { userId: string; buyerName: string }
): Promise<AuctionSettlementResult> {
  const response = await fetch(`${API_BASE_URL}/shows/${showId}/auction/settle`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      userId: input.userId,
      buyerName: input.buyerName
    })
  });

  if (!response.ok) {
    throw new Error("Unable to settle auction");
  }

  const payload = (await response.json()) as {
    shipmentGroupId: string;
    shippingStatus: "open" | "shipping_pending" | "shipping_paid";
    chargedAmount: number;
    currency: string;
    order: {
      id: string;
      buyerName?: string;
      buyerId?: string;
      sellerId?: string;
      sellerName: string;
      showTitle: string;
      showId?: string;
      status: "paid" | "fulfillment_pending" | "shipped";
      placedAt: string;
      totalAmount: number;
      orderType?: "won" | "sold";
      itemTitles?: string[];
      shippingAmount?: number;
      trackingNumber?: string;
      deliveryProvider?: string;
      shipmentGroupLabel?: string;
    };
  };

  return {
    shipmentGroupId: payload.shipmentGroupId,
    shippingStatus: payload.shippingStatus,
    chargedAmount: payload.chargedAmount,
    currency: payload.currency,
    order: {
      id: payload.order.id,
      kind: payload.order.orderType ?? "won",
      buyerName: payload.order.buyerName,
      buyerId: payload.order.buyerId,
      sellerId: payload.order.sellerId,
      showId: payload.order.showId,
      sellerName: payload.order.sellerName,
      showTitle: payload.order.showTitle,
      status: payload.order.status,
      placedAt: payload.order.placedAt,
      totalLabel: `${payload.order.totalAmount.toFixed(2)} ${payload.currency}`,
      shipmentGroupLabel: payload.order.shipmentGroupLabel,
      itemTitles: payload.order.itemTitles,
      shippingLabel:
        typeof payload.order.shippingAmount === "number"
          ? `${payload.order.shippingAmount.toFixed(2)} ${payload.currency}`
          : undefined,
      trackingNumber: payload.order.trackingNumber,
      providerLabel: payload.order.deliveryProvider
    }
  };
}

export async function listMaxBidsFromApi(userId: string): Promise<MaxBidPreference[]> {
  const response = await fetch(
    withNoCache(`${API_BASE_URL}/buyer/max-bids?userId=${encodeURIComponent(userId)}`)
  );

  if (!response.ok) {
    throw new Error("Unable to load max bids");
  }

  const payload = (await response.json()) as { items: MaxBidPreference[] };
  return payload.items;
}

export async function saveMaxBidToApi(
  showId: string,
  itemId: string,
  input: { userId: string; buyerName: string; maxAmount: number }
): Promise<MaxBidPreference> {
  const response = await fetch(`${API_BASE_URL}/shows/${showId}/items/${itemId}/max-bid`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(input)
  });

  if (!response.ok) {
    throw new Error("Unable to save max bid");
  }

  return (await response.json()) as MaxBidPreference;
}

export async function deleteMaxBidFromApi(showId: string, itemId: string, userId: string): Promise<void> {
  const response = await fetch(
    `${API_BASE_URL}/shows/${showId}/items/${itemId}/max-bid?userId=${encodeURIComponent(userId)}`,
    {
      method: "DELETE"
    }
  );

  if (!response.ok) {
    throw new Error("Unable to remove max bid");
  }
}

export function getApiBaseUrl() {
  return API_BASE_URL;
}

export async function createShowFromApi(input: CreateShowInput): Promise<LiveShow> {
  const response = await fetch(`${API_BASE_URL}/shows`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      ...input,
      sellerId: "usr_seller_1",
      sellerName: input.sellerName ?? "BidWave Seller",
      scheduledFor: new Date(input.scheduledFor).toISOString()
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(parseApiErrorMessage(errorText, "Unable to create show"));
  }

  const payload = (await response.json()) as {
    id: string;
    title: string;
    sellerName: string;
    status: "live" | "scheduled";
    scheduledFor: string;
    description: string;
    category: string;
  };

  return {
    id: payload.id,
    title: payload.title,
    sellerName: payload.sellerName,
    status: payload.status,
    scheduledForIso: payload.scheduledFor,
    startsAt: formatDateLabel(payload.scheduledFor),
    viewers: 0,
    coverTone: toneForStatus(payload.status),
    description: payload.description,
    items: []
  };
}

export async function updateShowFromApi(input: {
  showId: string;
  title: string;
  description: string;
  scheduledFor: string;
}): Promise<LiveShow> {
  const response = await fetch(`${API_BASE_URL}/shows/${input.showId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      title: input.title,
      description: input.description,
      scheduledFor: input.scheduledFor
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(parseApiErrorMessage(errorText, "Unable to update show"));
  }

  const payload = (await response.json()) as {
    id: string;
    title: string;
    sellerName: string;
    status: "live" | "scheduled";
    scheduledFor: string;
    description: string;
  };

  return {
    id: payload.id,
    title: payload.title,
    sellerName: payload.sellerName,
    status: payload.status,
    scheduledForIso: payload.scheduledFor,
    startsAt: formatDateLabel(payload.scheduledFor),
    viewers: 0,
    coverTone: toneForStatus(payload.status),
    description: payload.description,
    items: []
  };
}

export async function addQueueItemFromApi(showId: string, input: QueueItemInput) {
  const requestBody = {
    title: input.title,
    category: input.category,
    pricingMode: input.mode,
    startPrice: input.startPrice,
    buyNowPrice: input.buyNowPrice,
    currency: input.currency,
    ...(input.imageUrl ? { imageUrl: input.imageUrl } : {})
  };

  const response = await fetch(`${API_BASE_URL}/shows/${showId}/queue`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(parseApiErrorMessage(errorText, "Unable to add queue item"));
  }

  const item = (await response.json()) as {
    id: string;
    title: string;
    category: string;
    pricingMode: "auction" | "buy_now";
    imageUrl?: string;
    startPrice?: number;
    buyNowPrice?: number;
    currency: string;
    queuePosition?: number;
    lotStatus?: "queued" | "live" | "sold";
  };

  return {
    id: item.id,
    title: item.title,
    category: item.category,
    mode: item.pricingMode,
    imageUrl: item.imageUrl,
    priceLabel:
      item.pricingMode === "buy_now" && item.buyNowPrice
        ? `${item.buyNowPrice} ${item.currency}`
        : item.startPrice
          ? `${item.startPrice} ${item.currency}`
          : "LIVE_BID",
    currency: item.currency as "EUR" | "CZK",
    startPrice: item.startPrice,
    buyNowPrice: item.buyNowPrice,
    queuePosition: item.queuePosition,
    lotStatus: item.lotStatus
  };
}

export async function moveQueueItemFromApi(showId: string, itemId: string, direction: "up" | "down") {
  const response = await fetch(`${API_BASE_URL}/shows/${showId}/queue/${itemId}/move`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ direction })
  });

  if (!response.ok) {
    throw new Error("Unable to move queue item");
  }

  const payload = (await response.json()) as {
    items: ApiShowDetail["items"];
  };

  return payload.items.map((item) => ({
    id: item.id,
    title: item.title,
    category: item.category,
    mode: item.pricingMode,
    imageUrl: item.imageUrl,
    priceLabel:
      item.pricingMode === "buy_now" && item.buyNowPrice
        ? `${item.buyNowPrice} ${item.currency}`
        : item.startPrice
          ? `${item.startPrice} ${item.currency}`
          : "LIVE_BID",
    currency: item.currency as "EUR" | "CZK",
    startPrice: item.startPrice,
    buyNowPrice: item.buyNowPrice,
    queuePosition: item.queuePosition,
    lotStatus: item.lotStatus
  }));
}

export async function startNextAuctionFromApi(showId: string) {
  const response = await fetch(`${API_BASE_URL}/shows/${showId}/queue/start-next`, {
    method: "POST"
  });

  if (!response.ok) {
    throw new Error("Unable to start next auction");
  }

  const payload = (await response.json()) as {
    activeItemId: string;
    auction: {
      status: "scheduled" | "live" | "ended" | "settled" | "cancelled";
      currentPrice: number;
      minimumIncrement: number;
      endsAt: string;
      highestBidderName?: string;
    };
    items: ApiShowDetail["items"];
  };

  return payload;
}

export async function startStreamFromApi(showId: string) {
  const response = await fetch(`${API_BASE_URL}/shows/${showId}/go-live`, {
    method: "POST"
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(parseApiErrorMessage(errorText, "Unable to start stream"));
  }

  return (await response.json()) as {
    id: string;
    status: "live";
    streamRoomId: string;
  };
}

export async function cancelShowFromApi(showId: string) {
  const response = await fetch(`${API_BASE_URL}/shows/${showId}`, {
    method: "DELETE"
  });

  if (!response.ok) {
    throw new Error("Unable to cancel show");
  }

  return (await response.json()) as {
    id: string;
    status: "cancelled";
  };
}

export async function endStreamFromApi(showId: string) {
  const response = await fetch(`${API_BASE_URL}/shows/${showId}/end-stream`, {
    method: "POST"
  });

  if (!response.ok) {
    throw new Error("Unable to end stream");
  }

  return (await response.json()) as {
    id: string;
    status: "ended";
  };
}

export async function searchCatalogFromApi(query: string): Promise<CatalogSearchResult[]> {
  const response = await fetch(withNoCache(`${API_BASE_URL}/catalog/search?q=${encodeURIComponent(query)}`));
  if (!response.ok) {
    throw new Error("Unable to search catalog");
  }

  const payload = (await response.json()) as {
    items: Array<{
      id: string;
      itemId: string;
      itemTitle: string;
      itemCategory: string;
      queuePosition: number;
      sellerName: string;
      showId: string;
      showTitle: string;
      showStatus: "live" | "scheduled";
      scheduledFor: string;
    }>;
  };

  return payload.items.map((item) => ({
    id: item.id,
    kind: "scheduled_lot",
    itemId: item.itemId,
    itemTitle: item.itemTitle,
    itemCategory: item.itemCategory,
    queuePosition: item.queuePosition,
    sellerName: item.sellerName,
    showId: item.showId,
    showTitle: item.showTitle,
    showStatus: item.showStatus,
    startsAt: formatDateLabel(item.scheduledFor)
  }));
}

export async function listBuyNowListingsFromApi(sellerName?: string): Promise<BuyNowListing[]> {
  const params = new URLSearchParams();
  if (sellerName) {
    params.set("sellerName", sellerName);
  }
  const suffix = params.toString() ? `?${params.toString()}` : "";
  const response = await fetch(withNoCache(`${API_BASE_URL}/buy-now${suffix}`));
  if (!response.ok) {
    throw new Error("Unable to load buy now listings");
  }

  const payload = (await response.json()) as {
    items: Array<{
      id: string;
      sellerName: string;
      title: string;
      price: number;
      currency: string;
      imageUrl?: string;
      createdAt: string;
    }>;
  };

  return payload.items.map((item) => ({
    id: item.id,
    sellerName: item.sellerName,
    title: item.title,
    price: item.price,
    currency: item.currency as "EUR" | "CZK",
    imageUrl: item.imageUrl,
    createdAt: item.createdAt
  }));
}

export async function createBuyNowListingFromApi(input: {
  sellerName: string;
  title: string;
  price: number;
  currency: "EUR" | "CZK";
  imageUrl?: string;
}): Promise<BuyNowListing> {
  const response = await fetch(`${API_BASE_URL}/buy-now`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(input)
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(parseApiErrorMessage(errorText, "Unable to create buy now listing"));
  }

  const item = (await response.json()) as {
    id: string;
    sellerName: string;
    title: string;
    price: number;
    currency: string;
    imageUrl?: string;
    createdAt: string;
  };

  return {
    id: item.id,
    sellerName: item.sellerName,
    title: item.title,
    price: item.price,
    currency: item.currency as "EUR" | "CZK",
    imageUrl: item.imageUrl,
    createdAt: item.createdAt
  };
}

export async function deleteBuyNowListingFromApi(listingId: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/buy-now/${listingId}`, {
    method: "DELETE"
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(parseApiErrorMessage(errorText, "Unable to delete buy now listing"));
  }
}

export async function listSellerChatThreadSummariesFromApi(profileName: string): Promise<SellerChatThreadSummary[]> {
  const response = await fetch(
    withNoCache(`${API_BASE_URL}/direct-messages?profileName=${encodeURIComponent(profileName)}`)
  );
  if (!response.ok) {
    throw new Error("Unable to load chat threads");
  }

  const payload = (await response.json()) as {
    items: Array<{
      counterpartName: string;
      messageCount: number;
      lastMessage?: {
        id: string;
        author: string;
        text: string;
        createdAt: string;
      };
    }>;
  };

  return payload.items.map((thread) => ({
    sellerName: thread.counterpartName,
    messageCount: thread.messageCount,
    lastMessage: thread.lastMessage
      ? {
          id: thread.lastMessage.id,
          sellerName: thread.counterpartName,
          author: thread.lastMessage.author,
          text: thread.lastMessage.text,
          createdAt: thread.lastMessage.createdAt,
          kind: "seller"
        }
      : undefined
  }));
}

export async function listSellerConversationFromApi(
  profileName: string,
  counterpartName: string
): Promise<SellerProfileMessage[]> {
  const params = new URLSearchParams({
    profileName,
    counterpartName
  });
  const response = await fetch(withNoCache(`${API_BASE_URL}/direct-messages?${params.toString()}`));
  if (!response.ok) {
    throw new Error("Unable to load conversation");
  }

  const payload = (await response.json()) as {
    items: Array<{
      id: string;
      author: string;
      text: string;
      createdAt: string;
    }>;
  };

  return payload.items.map((message) => ({
    id: message.id,
    sellerName: counterpartName,
    author: message.author,
    text: message.text,
    createdAt: message.createdAt,
    kind: "seller"
  }));
}

export async function sendSellerMessageToApi(input: {
  from: string;
  to: string;
  text: string;
}): Promise<SellerProfileMessage> {
  const response = await fetch(`${API_BASE_URL}/direct-messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(input)
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(parseApiErrorMessage(errorText, "Unable to send message"));
  }

  const payload = (await response.json()) as {
    id: string;
    author: string;
    text: string;
    createdAt: string;
  };

  return {
    id: payload.id,
    sellerName: input.to,
    author: payload.author,
    text: payload.text,
    createdAt: payload.createdAt,
    kind: "seller"
  };
}

export async function registerPushTokenWithApi(input: {
  profileName: string;
  pushToken: string;
}): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/push-tokens`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(input)
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(parseApiErrorMessage(errorText, "Unable to register push token"));
  }
}
