const express = require("express");
const cors = require("cors");

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());

const getMarketPrices = (productName) => {
  const seed = productName
    .toLowerCase()
    .split("")
    .reduce((sum, char) => sum + char.charCodeAt(0), 0);

  const avgBuyPrice = 400 + (seed % 40) * 110;
  const avgSellPrice = Math.round(avgBuyPrice * (1.12 + ((seed % 38) / 100)));

  return {
    avgBuyPrice,
    avgSellPrice,
    marketplaces: [
      { marketplace: "Facebook Marketplace", avgBuyPrice, avgSellPrice: avgSellPrice - 180 },
      { marketplace: "Vinted", avgBuyPrice: avgBuyPrice + 90, avgSellPrice: avgSellPrice - 60 },
      { marketplace: "Sbazar", avgBuyPrice: avgBuyPrice + 120, avgSellPrice: avgSellPrice + 40 },
    ],
  };
};

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/prices", (req, res) => {
  const productName = req.query.productName;

  if (!productName) {
    return res.status(400).json({ error: "Missing productName query parameter" });
  }

  return res.json(getMarketPrices(String(productName)));
});

app.listen(port, () => {
  console.log(`Resell Scanner mock backend listening on port ${port}`);
});
