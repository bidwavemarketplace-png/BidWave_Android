export type DealRecommendation = "GOOD" | "OK" | "SKIP";

export type DealLabel = "GOOD DEAL" | "MEDIUM" | "BAD DEAL";

export type ProductSource = "search" | "barcode" | "photo" | "manual";

export type ProductAnalysis = {
  id: string;
  productName: string;
  imageUrl?: string;
  barcode?: string;
  source: ProductSource;
  buyPrice: number;
  sellPrice: number;
  profit: number;
  roi: number;
  recommendation: DealRecommendation;
  label: DealLabel;
  createdAt: string;
  marketplaces: {
    marketplace: string;
    avgBuyPrice: number;
    avgSellPrice: number;
  }[];
};

export type TrendingItem = {
  id: string;
  name: string;
  category: string;
  estimatedBuyPrice: number;
  estimatedSellPrice: number;
  roi: number;
};

export type UserProfile = {
  uid: string;
  email: string;
  premium: boolean;
  dailyScanCount: number;
  lastScanDate: string;
};

export type MarketPriceResult = {
  avgBuyPrice: number;
  avgSellPrice: number;
  marketplaces: ProductAnalysis["marketplaces"];
};

export type RootStackParamList = {
  Auth: undefined;
  MainTabs: undefined;
  Analysis: { analysis: ProductAnalysis };
  ScanProduct: undefined;
  Premium: undefined;
};

export type TabParamList = {
  Home: undefined;
  History: undefined;
  Favorites: undefined;
  Account: undefined;
};
