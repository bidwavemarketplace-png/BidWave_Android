import { TrendingItem } from "../types";

export const FREE_DAILY_SCAN_LIMIT = 5;

export const trendingItems: TrendingItem[] = [
  {
    id: "1",
    name: "Nike Dunk Low Panda",
    category: "Sneakers",
    estimatedBuyPrice: 1800,
    estimatedSellPrice: 2900,
    roi: 61,
  },
  {
    id: "2",
    name: "LEGO Star Wars Helmet 75327",
    category: "Collectibles",
    estimatedBuyPrice: 950,
    estimatedSellPrice: 1650,
    roi: 74,
  },
  {
    id: "3",
    name: "Apple AirPods Pro 2",
    category: "Electronics",
    estimatedBuyPrice: 3600,
    estimatedSellPrice: 4700,
    roi: 31,
  },
  {
    id: "4",
    name: "Vintage Patagonia Fleece",
    category: "Fashion",
    estimatedBuyPrice: 700,
    estimatedSellPrice: 1400,
    roi: 100,
  },
];

export const mockMarketplaceSeed: Record<
  string,
  { buy: number; sell: number; imageUrl: string; category: string }
> = {
  "nike dunk low panda": {
    buy: 1800,
    sell: 2900,
    imageUrl:
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80",
    category: "Sneakers",
  },
  "lego star wars helmet 75327": {
    buy: 950,
    sell: 1650,
    imageUrl:
      "https://images.unsplash.com/photo-1587654780291-39c9404d746b?auto=format&fit=crop&w=900&q=80",
    category: "Collectibles",
  },
  "apple airpods pro 2": {
    buy: 3600,
    sell: 4700,
    imageUrl:
      "https://images.unsplash.com/photo-1606229365485-93a3b8ee0385?auto=format&fit=crop&w=900&q=80",
    category: "Electronics",
  },
  "vintage patagonia fleece": {
    buy: 700,
    sell: 1400,
    imageUrl:
      "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80",
    category: "Fashion",
  },
  "sony ps vita": {
    buy: 1900,
    sell: 3200,
    imageUrl:
      "https://images.unsplash.com/photo-1606144042614-b2417e99c4e3?auto=format&fit=crop&w=900&q=80",
    category: "Gaming",
  },
  "dyson airwrap": {
    buy: 6800,
    sell: 8900,
    imageUrl:
      "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=900&q=80",
    category: "Beauty",
  },
};
