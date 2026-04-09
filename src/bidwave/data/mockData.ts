import { ChatMessage, LiveShow, Locale, Order, SellerSummary } from "../types";

const localizedShowContent: Record<
  Locale,
  {
    liveTitle: string;
    scheduledTitle: string;
    liveDescription: string;
    scheduledDescription: string;
    liveItemTitle: string;
    liveItemPriceLabel: string;
    bundleTitle: string;
    queuedCharizardTitle: string;
    scheduledItemTitle: string;
    scheduledCharizardTitle: string;
    scheduledItemPriceLabel: string;
    sellerChat: string;
    buyerChat: string;
    systemChat: string;
  }
> = {
  en: {
    liveTitle: "Tonight's Pokemon Break",
    scheduledTitle: "Sunday Slabs",
    liveDescription: "Fast auctions, sealed drops, and buyer-friendly checkout.",
    scheduledDescription: "Low starts, graded cards, and cleaner pacing for collectors.",
    liveItemTitle: "Charizard ex PSA 10",
    liveItemPriceLabel: "Live bid",
    bundleTitle: "151 Booster Bundle",
    queuedCharizardTitle: "Charizard VSTAR SAR",
    scheduledItemTitle: "Blastoise ex PSA 9",
    scheduledCharizardTitle: "Base Set Charizard LP",
    scheduledItemPriceLabel: "Starts at 90 EUR",
    sellerChat: "Starting with the Charizard lot, low start and fast pace.",
    buyerChat: "Can you show the slab corners again?",
    systemChat: "Next valid bid is 60.00 EUR."
  },
  sk: {
    liveTitle: "Vecerny Pokemon break",
    scheduledTitle: "Nedelne slaby",
    liveDescription: "Rychle aukcie, sealed dropy a checkout priatelsky ku kupujucim.",
    scheduledDescription: "Nizke starty, gradovane karty a kludnejsie tempo pre zberatelov.",
    liveItemTitle: "Charizard ex PSA 10",
    liveItemPriceLabel: "Live bid",
    bundleTitle: "151 Booster Bundle",
    queuedCharizardTitle: "Charizard VSTAR SAR",
    scheduledItemTitle: "Blastoise ex PSA 9",
    scheduledCharizardTitle: "Base Set Charizard LP",
    scheduledItemPriceLabel: "Start od 90 EUR",
    sellerChat: "Zaciname Charizard lotom, nizky start a rychle tempo.",
    buyerChat: "Ukazes este raz rohy slabu?",
    systemChat: "Dalsie platne prihodenie je 60.00 EUR."
  },
  cs: {
    liveTitle: "Vecerni Pokemon break",
    scheduledTitle: "Nedelni slaby",
    liveDescription: "Rychle aukce, sealed dropy a checkout prijemny pro kupujici.",
    scheduledDescription: "Nizke starty, gradovane karty a klidnejsi tempo pro sberatele.",
    liveItemTitle: "Charizard ex PSA 10",
    liveItemPriceLabel: "Live bid",
    bundleTitle: "151 Booster Bundle",
    queuedCharizardTitle: "Charizard VSTAR SAR",
    scheduledItemTitle: "Blastoise ex PSA 9",
    scheduledCharizardTitle: "Base Set Charizard LP",
    scheduledItemPriceLabel: "Start od 90 EUR",
    sellerChat: "Zaciname Charizard lotem, nizky start a rychle tempo.",
    buyerChat: "Ukazes jeste jednou rohy slabu?",
    systemChat: "Dalsi platny prihoz je 60.00 EUR."
  }
};

export const getLocalizedLiveShows = (locale: Locale): LiveShow[] => {
  return [];
};

export const localizeShowForLocale = (show: LiveShow, locale: Locale): LiveShow => {
  const copy = localizedShowContent[locale];
  const normalizePriceLabel = (priceLabel: string) => {
    if (priceLabel === "LIVE_BID") {
      return copy.liveItemPriceLabel;
    }

    if (priceLabel === "QUEUE_ITEMS_NEXT") {
      return locale === "sk"
        ? "Dalsie polozky pridaj do radu"
        : locale === "cs"
          ? "Dalsi polozky pridej do fronty"
          : "Queue items next";
    }

    return priceLabel;
  };

  if (show.id === "show_live_1") {
    return {
      ...show,
      title: copy.liveTitle,
      description: copy.liveDescription,
      items: show.items.map((item) =>
        item.id === "item_1"
            ? { ...item, title: copy.liveItemTitle, priceLabel: normalizePriceLabel(item.priceLabel) }
            : item.id === "item_2"
              ? { ...item, title: copy.bundleTitle }
              : item.id === "item_4"
                ? { ...item, title: copy.queuedCharizardTitle, priceLabel: normalizePriceLabel(item.priceLabel) }
              : { ...item, priceLabel: normalizePriceLabel(item.priceLabel) }
      )
    };
  }

  if (show.id === "show_sched_1") {
    return {
      ...show,
      title: copy.scheduledTitle,
      description: copy.scheduledDescription,
      items: show.items.map((item) =>
        item.id === "item_3"
          ? { ...item, title: copy.scheduledItemTitle, priceLabel: copy.scheduledItemPriceLabel }
          : item.id === "item_5"
            ? { ...item, title: copy.scheduledCharizardTitle, priceLabel: copy.scheduledItemPriceLabel }
          : { ...item, priceLabel: normalizePriceLabel(item.priceLabel) }
      )
    };
  }

  return {
    ...show,
    items: show.items.map((item) => ({
      ...item,
      priceLabel: normalizePriceLabel(item.priceLabel)
    }))
  };
};

export const getLocalizedOrders = (locale: Locale): Order[] => {
  return [];
};

export const localizeOrderForLocale = (order: Order, locale: Locale): Order => {
  if (order.id === "ord_1") {
    return { ...order, showTitle: localizedShowContent[locale].liveTitle };
  }

  if (order.id === "ord_2") {
    return { ...order, showTitle: localizedShowContent[locale].scheduledTitle };
  }

  return order;
};

export const getLocalizedChatMessages = (locale: Locale): ChatMessage[] => {
  return [];
};

export const sellerSummary: SellerSummary = {
  storeName: "CardCellar CZ",
  status: "approved",
  upcomingShows: 1,
  liveShows: 1,
  orders: 2,
  gmvLabel: "231.50 EUR"
};
