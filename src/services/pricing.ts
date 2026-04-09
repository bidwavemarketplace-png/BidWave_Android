import { mockMarketplaceSeed } from "../constants/mockData";
import {
  DealLabel,
  DealRecommendation,
  MarketPriceResult,
  ProductAnalysis,
  ProductSource,
} from "../types";

const hashString = (value: string) =>
  Array.from(value).reduce((acc, char) => acc + char.charCodeAt(0), 0);

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

const buildGeneratedPrice = (productName: string) => {
  const seed = hashString(productName.toLowerCase()) || 100;
  const buy = 300 + (seed % 45) * 90;
  const sell = buy * (1.18 + ((seed % 35) / 100));

  return {
    buy,
    sell: Math.round(sell),
  };
};

export const getMarketPrices = async (productName: string): Promise<MarketPriceResult> => {
  const key = productName.trim().toLowerCase();
  const seeded = mockMarketplaceSeed[key];
  const generated = seeded ?? buildGeneratedPrice(productName);

  const marketplaces = [
    {
      marketplace: "Facebook Marketplace",
      avgBuyPrice: Math.round(generated.buy * 0.95),
      avgSellPrice: Math.round(generated.sell * 0.9),
    },
    {
      marketplace: "Vinted",
      avgBuyPrice: Math.round(generated.buy * 1.02),
      avgSellPrice: Math.round(generated.sell * 0.96),
    },
    {
      marketplace: "Sbazar",
      avgBuyPrice: Math.round(generated.buy * 1.08),
      avgSellPrice: Math.round(generated.sell * 1.03),
    },
  ];

  const avgBuyPrice = Math.round(
    marketplaces.reduce((sum, item) => sum + item.avgBuyPrice, 0) / marketplaces.length,
  );
  const avgSellPrice = Math.round(
    marketplaces.reduce((sum, item) => sum + item.avgSellPrice, 0) / marketplaces.length,
  );

  return {
    avgBuyPrice,
    avgSellPrice,
    marketplaces,
  };
};

export const evaluateDeal = (profitPercent: number): DealRecommendation => {
  if (profitPercent > 30) {
    return "GOOD";
  }

  if (profitPercent >= 10) {
    return "OK";
  }

  return "SKIP";
};

export const mapDealLabel = (recommendation: DealRecommendation): DealLabel => {
  switch (recommendation) {
    case "GOOD":
      return "GOOD DEAL";
    case "OK":
      return "MEDIUM";
    default:
      return "BAD DEAL";
  }
};

export const buildAnalysis = async ({
  productName,
  imageUrl,
  barcode,
  source,
}: {
  productName: string;
  imageUrl?: string;
  barcode?: string;
  source: ProductSource;
}): Promise<ProductAnalysis> => {
  const prices = await getMarketPrices(productName);
  const profit = prices.avgSellPrice - prices.avgBuyPrice;
  const roi = clamp(Math.round((profit / prices.avgBuyPrice) * 100), -100, 999);
  const recommendation = evaluateDeal(roi);

  return {
    id: `${Date.now()}-${productName.toLowerCase().replace(/\s+/g, "-")}`,
    productName,
    imageUrl:
      imageUrl ??
      mockMarketplaceSeed[productName.toLowerCase()]?.imageUrl ??
      "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=80",
    barcode,
    source,
    buyPrice: prices.avgBuyPrice,
    sellPrice: prices.avgSellPrice,
    profit,
    roi,
    recommendation,
    label: mapDealLabel(recommendation),
    createdAt: new Date().toISOString(),
    marketplaces: prices.marketplaces,
  };
};
