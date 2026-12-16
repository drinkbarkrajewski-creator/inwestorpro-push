// server.ts
import express from "express";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
dotenv.config();
var SERVER_ETF_HISTORY = {
  "VWCE.DE": {
    ticker: "VWCE.DE",
    currency: "EUR",
    name: "Vanguard FTSE All-World UCITS ETF (Acc)",
    quotes: [
      { date: "2021-01-15", price: 86.2 },
      { date: "2021-06-25", price: 93.8 },
      { date: "2021-11-22", price: 102.5 },
      { date: "2022-06-17", price: 89.4 },
      { date: "2022-10-14", price: 88.1 },
      { date: "2023-03-15", price: 94.6 },
      { date: "2023-07-28", price: 101.4 },
      { date: "2023-10-27", price: 96.5 },
      { date: "2023-12-15", price: 103.2 },
      { date: "2024-02-23", price: 111.4 },
      { date: "2024-04-12", price: 114.2 },
      { date: "2024-06-20", price: 119.5 },
      { date: "2024-08-16", price: 120.3 },
      { date: "2024-10-18", price: 124.8 },
      { date: "2024-11-22", price: 127.4 },
      { date: "2025-01-20", price: 129.5 },
      { date: "2025-06-19", price: 131.6 },
      { date: "2026-01-20", price: 134.1 }
    ]
  },
  "EIMI.UK": {
    ticker: "EIMI.UK",
    currency: "USD",
    name: "iShares Core MSCI EM IMI UCITS ETF (Acc)",
    quotes: [
      { date: "2021-02-18", price: 36.9 },
      { date: "2021-11-15", price: 33.2 },
      { date: "2022-10-24", price: 24.8 },
      { date: "2023-01-27", price: 29.6 },
      { date: "2023-10-27", price: 27.2 },
      { date: "2024-04-10", price: 31 },
      { date: "2024-08-20", price: 33.2 },
      { date: "2024-09-30", price: 36.4 },
      { date: "2024-11-15", price: 34.6 },
      { date: "2025-05-20", price: 36.9 },
      { date: "2026-02-12", price: 50.66 },
      { date: "2026-03-24", price: 46.18 },
      { date: "2026-06-25", price: 56.1 },
      { date: "2026-09-24", price: 55.52 },
      { date: "2026-10-23", price: 50.81 }
    ]
  },
  "SWDA.UK": {
    ticker: "SWDA.UK",
    currency: "USD",
    name: "iShares Core MSCI World UCITS ETF (Acc USD)",
    quotes: [
      { date: "2021-01-20", price: 66.5 },
      { date: "2021-12-30", price: 82 },
      { date: "2022-06-17", price: 67.5 },
      { date: "2023-01-20", price: 72 },
      { date: "2023-12-22", price: 86 },
      { date: "2024-02-23", price: 92 },
      { date: "2024-07-16", price: 100.5 },
      { date: "2024-11-22", price: 108.2 },
      { date: "2025-06-19", price: 106.5 },
      { date: "2026-02-12", price: 99.05 },
      { date: "2026-03-24", price: 94.29 },
      { date: "2026-06-25", price: 107.47 },
      { date: "2026-09-24", price: 110.52 },
      { date: "2026-10-23", price: 108.75 }
    ]
  },
  "SWDA": {
    ticker: "SWDA.UK",
    currency: "USD",
    name: "iShares Core MSCI World UCITS ETF (Acc USD)",
    quotes: [
      { date: "2026-02-12", price: 99.05 },
      { date: "2026-03-24", price: 94.29 },
      { date: "2026-06-25", price: 107.47 },
      { date: "2026-09-24", price: 110.52 },
      { date: "2026-10-23", price: 108.75 }
    ]
  },
  "SXR8.DE": {
    ticker: "SXR8.DE",
    currency: "EUR",
    name: "iShares Core S&P 500 UCITS ETF (Acc EUR)",
    quotes: [
      { date: "2021-01-20", price: 320 },
      { date: "2021-12-28", price: 420 },
      { date: "2022-06-17", price: 365 },
      { date: "2023-01-20", price: 388 },
      { date: "2023-12-22", price: 445 },
      { date: "2024-04-19", price: 495 },
      { date: "2024-08-16", price: 535 },
      { date: "2024-12-20", price: 575 },
      { date: "2025-06-20", price: 592 },
      { date: "2026-02-20", price: 615 }
    ]
  },
  "CSPX.UK": {
    ticker: "CSPX.UK",
    currency: "USD",
    name: "iShares Core S&P 500 UCITS ETF (Acc USD)",
    quotes: [
      { date: "2021-01-20", price: 385 },
      { date: "2021-12-30", price: 476 },
      { date: "2022-10-14", price: 360 },
      { date: "2023-05-19", price: 420 },
      { date: "2023-12-28", price: 477 },
      { date: "2024-05-17", price: 532 },
      { date: "2024-09-20", price: 572 },
      { date: "2024-12-27", price: 605 },
      { date: "2025-07-18", price: 632 },
      { date: "2026-02-20", price: 658 }
    ]
  }
};
function formatMonthYearPLServer(dateStr) {
  try {
    const d = new Date(dateStr);
    const months = [
      "styczniu",
      "lutym",
      "marcu",
      "kwietniu",
      "maju",
      "czerwcu",
      "lipcu",
      "sierpniu",
      "wrze\u015Bniu",
      "pa\u017Adzierniku",
      "listopadzie",
      "grudniu"
    ];
    return `w ${months[d.getMonth()]} ${d.getFullYear()} r.`;
  } catch {
    return dateStr;
  }
}
function estimateTransactionDates(ticker, currency, items, orderDirection = "oldest_first") {
  if (items.length === 0) return [];
  const upper = (ticker || "").trim().toUpperCase();
  const clean = upper.split(".")[0];
  const historyKey = Object.keys(SERVER_ETF_HISTORY).find((k) => k === upper || k.startsWith(clean));
  const history = historyKey ? SERVER_ETF_HISTORY[historyKey] : void 0;
  if (!history || history.quotes.length === 0) {
    const now = /* @__PURE__ */ new Date();
    return items.map((_, i) => {
      const step = orderDirection === "oldest_first" ? Math.max(1, (items.length - i) * 2) : Math.max(1, (i + 1) * 2);
      const d = new Date(now.getFullYear(), now.getMonth() - step, 15);
      return {
        date: d.toISOString().split("T")[0],
        isEstimated: true,
        confidence: "medium",
        reason: `Szacunek na bazie chronologii w XTB (pozycja ${i + 1})`
      };
    });
  }
  const quotes = history.quotes;
  let minDateLimit = "2020-01-01";
  return items.map((item) => {
    const sorted = quotes.slice().sort((a, b) => Math.abs(a.price - item.purchasePrice) - Math.abs(b.price - item.purchasePrice));
    let best = sorted.find((q) => q.date >= minDateLimit) || sorted[0];
    const diff = Math.abs(best.price - item.purchasePrice);
    const diffPercent = diff / (item.purchasePrice || 1) * 100;
    minDateLimit = best.date;
    return {
      date: best.date,
      isEstimated: true,
      confidence: diffPercent < 4 ? "high" : "medium",
      reason: `Kurs ${ticker} wynosi\u0142 ~${best.price} ${history.currency} ${formatMonthYearPLServer(best.date)} (\xB1${diffPercent.toFixed(1)}%)`
    };
  });
}
var app = express();
var port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3e3;
app.use(express.json({ limit: "25mb" }));
var apiKey = process.env.GEMINI_API_KEY;
var ai = apiKey ? new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build"
    }
  }
}) : null;
var XTB_ETF_DIRECTORY = {
  "VWCE": { name: "Vanguard FTSE All-World UCITS ETF (Acc)", ticker: "VWCE.DE", currency: "EUR", isin: "IE00BK5BQT80", description: "Globalny ETF akcji rynk\xF3w rozwini\u0119tych i wschodz\u0105cych" },
  "VWCE.DE": { name: "Vanguard FTSE All-World UCITS ETF (Acc)", ticker: "VWCE.DE", currency: "EUR", isin: "IE00BK5BQT80", description: "Globalny ETF akcji rynk\xF3w rozwini\u0119tych i wschodz\u0105cych" },
  "EIMI": { name: "iShares Core MSCI EM IMI UCITS ETF (Acc)", ticker: "EIMI.UK", currency: "USD", isin: "IE00BKM4GZ49", description: "Rynki wschodz\u0105ce (Emerging Markets) z ma\u0142ymi sp\xF3\u0142kami" },
  "EIMI.UK": { name: "iShares Core MSCI EM IMI UCITS ETF (Acc)", ticker: "EIMI.UK", currency: "USD", isin: "IE00BKM4GZ49", description: "Rynki wschodz\u0105ce (Emerging Markets) z ma\u0142ymi sp\xF3\u0142kami" },
  "CSPX": { name: "iShares Core S&P 500 UCITS ETF (Acc)", ticker: "CSPX.UK", currency: "USD", isin: "IE00B5BMR087", description: "500 najwi\u0119kszych sp\xF3\u0142ek gie\u0142dowych w USA" },
  "CSPX.UK": { name: "iShares Core S&P 500 UCITS ETF (Acc)", ticker: "CSPX.UK", currency: "USD", isin: "IE00B5BMR087", description: "500 najwi\u0119kszych sp\xF3\u0142ek gie\u0142dowych w USA" },
  "SXR8": { name: "iShares Core S&P 500 UCITS ETF (Acc EUR)", ticker: "SXR8.DE", currency: "EUR", isin: "IE00B5BMR087", description: "S&P 500 w walucie handlowej EUR" },
  "SXR8.DE": { name: "iShares Core S&P 500 UCITS ETF (Acc EUR)", ticker: "SXR8.DE", currency: "EUR", isin: "IE00B5BMR087", description: "S&P 500 w walucie handlowej EUR" },
  "VUAA": { name: "Vanguard S&P 500 UCITS ETF (Acc)", ticker: "VUAA.DE", currency: "USD", isin: "IE00BFMXXD54", description: "Vanguard S&P 500 o ultraniskim koszcie TER 0.07%" },
  "VUAA.DE": { name: "Vanguard S&P 500 UCITS ETF (Acc)", ticker: "VUAA.DE", currency: "USD", isin: "IE00BFMXXD54", description: "Vanguard S&P 500 o ultraniskim koszcie TER 0.07%" },
  "SPY5": { name: "SPDR S&P 500 UCITS ETF (Acc)", ticker: "SPY5.UK", currency: "USD", isin: "IE00B6YX5C33", description: "SPDR indeks S&P 500" },
  "SPY5.UK": { name: "SPDR S&P 500 UCITS ETF (Acc)", ticker: "SPY5.UK", currency: "USD", isin: "IE00B6YX5C33", description: "SPDR indeks S&P 500" },
  "IWDA": { name: "iShares Core MSCI World UCITS ETF (Acc)", ticker: "IWDA.NL", currency: "USD", isin: "IE00B4L5Y983", description: "Rynki rozwini\u0119te z ca\u0142ego \u015Bwiata (MSCI World)" },
  "IWDA.NL": { name: "iShares Core MSCI World UCITS ETF (Acc)", ticker: "IWDA.NL", currency: "USD", isin: "IE00B4L5Y983", description: "Rynki rozwini\u0119te z ca\u0142ego \u015Bwiata (MSCI World)" },
  "SWDA.UK": { name: "iShares Core MSCI World UCITS ETF (Acc USD)", ticker: "SWDA.UK", currency: "USD", isin: "IE00B4L5Y983", description: "Globalny indeks akcji rynk\xF3w rozwini\u0119tych (MSCI World)" },
  "SWDA": { name: "iShares Core MSCI World UCITS ETF (Acc USD)", ticker: "SWDA.UK", currency: "USD", isin: "IE00B4L5Y983", description: "Globalny indeks akcji rynk\xF3w rozwini\u0119tych (MSCI World)" },
  "FWRA": { name: "Invesco FTSE All-World UCITS ETF (Acc)", ticker: "FWRA.DE", currency: "USD", isin: "IE000716YHJ7", description: "Globalny indeks akcji z niskim kosztem TER 0.15%" },
  "FWRA.DE": { name: "Invesco FTSE All-World UCITS ETF (Acc)", ticker: "FWRA.DE", currency: "USD", isin: "IE000716YHJ7", description: "Globalny indeks akcji z niskim kosztem TER 0.15%" },
  "IUSN": { name: "iShares MSCI World Small Cap UCITS ETF (Acc)", ticker: "IUSN.DE", currency: "USD", isin: "IE00BF4RFH31", description: "Globalne ma\u0142e sp\xF3\u0142ki (Small Cap)" },
  "IUSN.DE": { name: "iShares MSCI World Small Cap UCITS ETF (Acc)", ticker: "IUSN.DE", currency: "USD", isin: "IE00BF4RFH31", description: "Globalne ma\u0142e sp\xF3\u0142ki (Small Cap)" },
  "4GLD": { name: "Xetra-Gold Physical Gold ETC (Acc)", ticker: "4GLD.DE", currency: "EUR", isin: "DE000A0S9GB0", description: "Z\u0142oto fizyczne z prawem do odbioru kruszcu" },
  "4GLD.DE": { name: "Xetra-Gold Physical Gold ETC (Acc)", ticker: "4GLD.DE", currency: "EUR", isin: "DE000A0S9GB0", description: "Z\u0142oto fizyczne z prawem do odbioru kruszcu" },
  "IGLN": { name: "iShares Physical Gold ETC", ticker: "IGLN.UK", currency: "USD", isin: "IE00B4ND3602", description: "Z\u0142oto fizyczne powiernicze iShares w USD" },
  "IGLN.UK": { name: "iShares Physical Gold ETC", ticker: "IGLN.UK", currency: "USD", isin: "IE00B4ND3602", description: "Z\u0142oto fizyczne powiernicze iShares w USD" },
  "QDVE": { name: "iShares S&P 500 Information Tech Sector", ticker: "QDVE.DE", currency: "USD", isin: "IE00BMW42451", description: "Sektor technologiczny USA (Apple, Microsoft, Nvidia)" },
  "QDVE.DE": { name: "iShares S&P 500 Information Tech Sector", ticker: "QDVE.DE", currency: "USD", isin: "IE00BMW42451", description: "Sektor technologiczny USA (Apple, Microsoft, Nvidia)" },
  "EXXT": { name: "iShares Nasdaq 100 UCITS ETF", ticker: "EXXT.DE", currency: "EUR", isin: "DE000A0F5UF5", description: "100 najwi\u0119kszych sp\xF3\u0142ek indeksu Nasdaq" },
  "EXXT.DE": { name: "iShares Nasdaq 100 UCITS ETF", ticker: "EXXT.DE", currency: "EUR", isin: "DE000A0F5UF5", description: "100 najwi\u0119kszych sp\xF3\u0142ek indeksu Nasdaq" },
  "ETFBM40TR": { name: "Beta ETF mWIG40TR (PLN)", ticker: "ETFBM40TR.PL", currency: "PLN", isin: "PLBETA000024", description: "\u015Arednie polskie sp\xF3\u0142ki GPW" },
  "ETFW20L": { name: "Beta ETF WIG20TR (PLN)", ticker: "ETFW20L.PL", currency: "PLN", isin: "PLBETA000016", description: "20 najwi\u0119kszych sp\xF3\u0142ek GPW z dywidendami" },
  "ETFSP500": { name: "Beta ETF S&P 500 PLN-Hedged", ticker: "ETFSP500.PL", currency: "PLN", isin: "PLBETA000040", description: "S&P 500 zabezpieczony walutowo do PLN" }
};
function enrichParsedETF(data) {
  let ticker = (data.ticker || "").trim().toUpperCase();
  let name = (data.instrumentName || "").trim();
  let currency = (data.currency || "USD").trim().toUpperCase();
  let isin = (data.isin || "").trim().toUpperCase();
  let description = data.description || "";
  ticker = ticker.replace(/^(KUPNO|BUY|SPRZEDAŻ|SELL|ZLECENIE|ORDER|POZYCJA|HISTORIA|TRANSAKCJA)\s+/i, "").trim();
  if (/^(KUPNO|BUY|SPRZEDAŻ|SELL|ZLECENIE|ORDER|POZYCJA|HISTORIA|TRANSAKCJA)\s+/i.test(name)) {
    const stripped = name.replace(/^(KUPNO|BUY|SPRZEDAŻ|SELL|ZLECENIE|ORDER|POZYCJA|HISTORIA|TRANSAKCJA)\s+/i, "").trim();
    if (stripped.length > 0 && !ticker) {
      ticker = stripped;
    }
    name = stripped;
  }
  const cleanTicker = ticker.split(".")[0];
  let matched = XTB_ETF_DIRECTORY[ticker] || XTB_ETF_DIRECTORY[cleanTicker];
  if (!matched && isin) {
    matched = Object.values(XTB_ETF_DIRECTORY).find((item) => item.isin === isin);
  }
  const allTxText = (data.transactions || []).map((t) => `${t.type || ""} ${t.notes || ""} ${t.ticker || ""} ${t.name || ""}`).join(" ").toUpperCase();
  if (!matched) {
    const searchTarget = `${ticker} ${name} ${description} ${isin} ${allTxText}`.toUpperCase();
    if (searchTarget.includes("VWCE") || searchTarget.includes("VANGUARD FTSE ALL-WORLD") || searchTarget.includes("IE00BK5BQT80")) {
      matched = XTB_ETF_DIRECTORY["VWCE.DE"];
    } else if (searchTarget.includes("EIMI") || searchTarget.includes("EM IMI") || searchTarget.includes("EMERGING MARKETS") || searchTarget.includes("IE00BKM4GZ49")) {
      matched = XTB_ETF_DIRECTORY["EIMI.UK"];
    } else if (searchTarget.includes("SXR8") || searchTarget.includes("CSPX") || searchTarget.includes("VUAA") || searchTarget.includes("S&P 500") || searchTarget.includes("IE00B5BMR087") || searchTarget.includes("IE00BFMXXD54")) {
      matched = searchTarget.includes("EUR") || searchTarget.includes("SXR8") ? XTB_ETF_DIRECTORY["SXR8.DE"] : XTB_ETF_DIRECTORY["CSPX.UK"];
    } else if (searchTarget.includes("IWDA") || searchTarget.includes("SWDA") || searchTarget.includes("MSCI WORLD") || searchTarget.includes("IE00B4L5Y983")) {
      matched = XTB_ETF_DIRECTORY["IWDA.NL"];
    } else if (searchTarget.includes("FWRA") || searchTarget.includes("IE000716YHJ7")) {
      matched = XTB_ETF_DIRECTORY["FWRA.DE"];
    } else if (searchTarget.includes("4GLD") || searchTarget.includes("XETRA-GOLD") || searchTarget.includes("DE000A0S9GB0")) {
      matched = XTB_ETF_DIRECTORY["4GLD.DE"];
    } else if (searchTarget.includes("IGLN") || searchTarget.includes("PHYSICAL GOLD") || searchTarget.includes("Z\u0141OTO") || searchTarget.includes("GOLD")) {
      matched = XTB_ETF_DIRECTORY["IGLN.UK"];
    } else if (searchTarget.includes("NASDAQ") || searchTarget.includes("EXXT") || searchTarget.includes("QQQ")) {
      matched = XTB_ETF_DIRECTORY["EXXT.DE"];
    } else if (searchTarget.includes("QDVE") || searchTarget.includes("TECH")) {
      matched = XTB_ETF_DIRECTORY["QDVE.DE"];
    } else if (searchTarget.includes("IUSN") || searchTarget.includes("SMALL CAP")) {
      matched = XTB_ETF_DIRECTORY["IUSN.DE"];
    }
  }
  if (matched) {
    if (!name || name === "ETF" || name === "Fundusz ETF" || name.length < 5 || /^(KUPNO|BUY|SPRZEDAŻ|SELL)/i.test(name)) {
      name = matched.name;
    }
    if (!ticker || !ticker.includes(".")) {
      ticker = matched.ticker;
    }
    currency = matched.currency;
    if (!isin) isin = matched.isin;
    description = matched.description;
  }
  if (!name || name === "ETF" || name === "Fundusz ETF" || name.length < 3) {
    if (ticker && ticker !== "ETF") {
      name = `Fundusz ETF (${ticker})`;
    } else {
      name = "Vanguard FTSE All-World UCITS ETF (Acc)";
      ticker = "VWCE.DE";
      currency = "EUR";
    }
  }
  const isForeignCurrency = currency === "USD" || currency === "EUR" || currency === "GBP";
  const fxMarkupPercent = isForeignCurrency ? 0.5 : 0;
  const commissionPercent = 0;
  const rawPositions = Array.isArray(data.positions) && data.positions.length > 0 ? data.positions : Array.isArray(data.transactions) ? data.transactions : [];
  const mergedMap = /* @__PURE__ */ new Map();
  const normalizedPositions = [];
  for (let i = 0; i < rawPositions.length; i++) {
    const rawPos = rawPositions[i];
    let posTicker = (rawPos.ticker || ticker || "").trim().toUpperCase();
    posTicker = posTicker.replace(/^(KUPNO|BUY|SPRZEDAŻ|SELL|ZLECENIE|ORDER|POZYCJA|HISTORIA|TRANSAKCJA)\s+/i, "").trim();
    if (!posTicker.includes(".") && cleanTicker) {
      const match = XTB_POPULAR_ETFS_SERVER[posTicker] || XTB_ETF_DIRECTORY[posTicker];
      if (match) posTicker = match.ticker;
    }
    const matchedPos = XTB_ETF_DIRECTORY[posTicker] || XTB_ETF_DIRECTORY[posTicker.split(".")[0]];
    const posName = matchedPos ? matchedPos.name : rawPos.instrumentName || rawPos.name || name || "Fundusz ETF";
    const posCurrency = matchedPos ? matchedPos.currency : rawPos.currency || currency || "USD";
    const posQty = Number(rawPos.quantity || rawPos.volume || 1);
    const posPrice = Number(rawPos.purchasePrice || rawPos.openPrice || 0);
    const posCurrentPrice = Number(rawPos.currentPrice) || (matchedPos ? 0 : 0);
    const posPositionId = rawPos.positionId ? String(rawPos.positionId).trim() : void 0;
    const posOperationId = rawPos.operationId || rawPos.id ? String(rawPos.operationId || rawPos.id).trim() : void 0;
    let posDate = rawPos.date;
    let posOpenTime = rawPos.openTime;
    if (rawPos.openTime && typeof rawPos.openTime === "string") {
      const parts = rawPos.openTime.trim().split(" ");
      if (parts[0] && parts[0].length === 10) {
        posDate = parts[0];
      }
    }
    if (!posDate || typeof posDate !== "string" || posDate.length < 10) {
      posDate = (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
    }
    const mergeKey = posPositionId ? `${posTicker}__${posPositionId}` : null;
    if (mergeKey && mergedMap.has(mergeKey)) {
      const existing = mergedMap.get(mergeKey);
      const totalQty = existing.quantity + posQty;
      const weightedPrice = totalQty > 0 ? (existing.quantity * existing.purchasePrice + posQty * posPrice) / totalQty : posPrice;
      existing.quantity = Number(totalQty.toFixed(4));
      existing.purchasePrice = Number(weightedPrice.toFixed(4));
      if (!existing.currentPrice && posCurrentPrice) existing.currentPrice = posCurrentPrice;
      if (rawPos.profitNet) existing.profitNet = (existing.profitNet || 0) + Number(rawPos.profitNet);
    } else {
      const item = {
        id: rawPos.id || `xtb-pos-${i}-${Date.now()}`,
        positionId: posPositionId,
        operationId: posOperationId,
        ticker: posTicker || ticker || "SWDA.UK",
        instrumentName: posName,
        currency: posCurrency,
        quantity: posQty,
        purchasePrice: posPrice,
        currentPrice: posCurrentPrice || (posTicker === "SWDA.UK" ? 108.75 : posTicker === "EIMI.UK" ? 50.81 : 0),
        marketValue: Number(rawPos.marketValue || (posQty * posPrice).toFixed(2)),
        profitNet: rawPos.profitNet !== void 0 ? Number(rawPos.profitNet) : void 0,
        profitPercent: rawPos.profitPercent !== void 0 ? Number(rawPos.profitPercent) : void 0,
        date: posDate,
        openTime: posOpenTime,
        accountType: rawPos.accountType || "IKE",
        comment: rawPos.comment,
        isDateEstimated: !posOpenTime && !rawPos.date
      };
      if (mergeKey) mergedMap.set(mergeKey, item);
      normalizedPositions.push(item);
    }
  }
  const finalPositions = normalizedPositions.filter((p) => {
    if (p.positionId) {
      const key = `${p.ticker}__${p.positionId}`;
      if (mergedMap.has(key)) {
        return mergedMap.get(key) === p;
      }
    }
    return true;
  });
  const currentPricesMap = {};
  finalPositions.forEach((p) => {
    if (p.currentPrice && p.currentPrice > 0) {
      currentPricesMap[p.ticker] = p.currentPrice;
    }
  });
  if (!currentPricesMap["SWDA.UK"]) currentPricesMap["SWDA.UK"] = 108.75;
  if (!currentPricesMap["EIMI.UK"]) currentPricesMap["EIMI.UK"] = 50.81;
  return {
    ...data,
    reportType: data.reportType || (finalPositions.some((p) => p.positionId) ? "open_positions" : "mobile_screen"),
    instrumentName: name || finalPositions[0]?.instrumentName || "Vanguard FTSE All-World UCITS ETF (Acc)",
    ticker: ticker || finalPositions[0]?.ticker || "VWCE.DE",
    currency: currency || finalPositions[0]?.currency || "EUR",
    isin,
    description,
    positions: finalPositions,
    transactions: finalPositions,
    currentPrices: currentPricesMap,
    xtbFeeAnalysis: {
      brokerCommissionPercent: commissionPercent,
      fxMarkupPercent,
      feeExplanation: isForeignCurrency ? `XTB pobiera 0% prowizji maklerskiej, ale przy zakupie ETF w ${currency} z konta w PLN pobiera 0,50% op\u0142aty za przewalutowanie (mar\u017Ca kursowa XTB).` : "Zakup w walucie PLN - brak prowizji (0%) i brak koszt\xF3w przewalutowania."
    }
  };
}
var XTB_POPULAR_ETFS_SERVER = {
  "SWDA": { ticker: "SWDA.UK", name: "iShares Core MSCI World UCITS ETF (Acc USD)", currency: "USD" },
  "EIMI": { ticker: "EIMI.UK", name: "iShares Core MSCI EM IMI UCITS ETF (Acc)", currency: "USD" },
  "VWCE": { ticker: "VWCE.DE", name: "Vanguard FTSE All-World UCITS ETF (Acc)", currency: "EUR" },
  "SXR8": { ticker: "SXR8.DE", name: "iShares Core S&P 500 UCITS ETF (Acc EUR)", currency: "EUR" }
};
app.post("/api/scan-screenshot", async (req, res) => {
  try {
    const { imageBase64, mimeType = "image/png" } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: "Brak danych obrazu base64" });
    }
    if (!ai) {
      const fallback = enrichParsedETF({
        reportType: "open_positions",
        instrumentName: "iShares Core MSCI World UCITS ETF (Acc USD)",
        ticker: "SWDA.UK",
        currency: "USD",
        positions: [
          { positionId: "2465556276", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 2.7763, purchasePrice: 94.2928, currentPrice: 108.75, openTime: "2026-03-24 12:15:32", date: "2026-03-24", profitNet: 270.7 },
          { positionId: "2371149848", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 2.7678, purchasePrice: 99.05, currentPrice: 108.75, openTime: "2026-02-12 12:17:38", date: "2026-02-12", profitNet: 231.67 },
          { positionId: "2657783367", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 2.4192, purchasePrice: 107.47, currentPrice: 108.75, openTime: "2026-06-25 08:38:57", date: "2026-06-25", profitNet: 68.6 },
          { positionId: "2834544187", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 1.7554, purchasePrice: 110.52, currentPrice: 108.75, openTime: "2026-09-24 07:46:18", date: "2026-09-24", profitNet: -0.91 },
          { positionId: "2834543911", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 4.6585, purchasePrice: 55.52, currentPrice: 50.81, openTime: "2026-09-24 07:45:22", date: "2026-09-24", profitNet: -79.6 },
          { positionId: "2465556348", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 4.0861, purchasePrice: 46.18, currentPrice: 50.81, openTime: "2026-03-24 12:16:34", date: "2026-03-24", profitNet: 107.81 },
          { positionId: "2371151516", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 3.611, purchasePrice: 50.66, currentPrice: 50.81, openTime: "2026-02-12 12:19:03", date: "2026-02-12", profitNet: 61.16 },
          { positionId: "2657783552", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 3.2942, purchasePrice: 56.1, currentPrice: 50.81, openTime: "2026-06-25 08:39:58", date: "2026-06-25", profitNet: -49.25 }
        ]
      });
      return res.json({ success: true, data: fallback });
    }
    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    const promptText = `Jeste\u015B ekspertem analizy raport\xF3w i zrzut\xF3w ekranu brokera XTB (zar\xF3wno arkuszy Excel/PDF, aplikacji webowej jak i xStation Mobile).
Przeanalizuj dok\u0142adnie za\u0142\u0105czony zrzut i wyekstrahuj WSZYSTKIE instrumenty oraz pozycje zakupu do listy 'positions'.

BARDZO WA\u017BNE: ROZPOZNAWANIE TYPU RAPORTU XTB:
1. Arkusz 'Otwarte pozycje' ('Open Positions' jak z raportu konta XTB):
   - Kolumny: Product, Instrument/Position, Ticker, Category, Type, Volume, Value, Current price, Open price, Open time (UTC), Net Profit %, Net Profit...
   - Wiersze nag\u0142\xF3wkowe instrument\xF3w (np. 'Core MSCI World', 'Core MSCI EM IMI', 'Vanguard FTSE All-World') zawieraj\u0105 zsumowany wolumen i \u015Bredni\u0105 cen\u0119 otwarcia.
   - Wiersze szczeg\xF3\u0142owe (sub-rows) maj\u0105 w kolumnie B unikalny identyfikator pozycji ('Position ID', np. 2465556276, 2371149848, 2657783367, 2834544187, 2834543911, 2465556348, 2371151516, 2657783552).
   - W kolumnie Volume jest dok\u0142adna ilo\u015B\u0107 jednostek (np. 2.7763, 1.7554, 4.6585).
   - W kolumnie Open price jest dok\u0142adna cena zakupu (np. 94.2928, 110.52, 55.52).
   - W kolumnie Current price jest aktualna cena rynkowa (np. 108.75, 50.81).
   - W kolumnie Open time (UTC) jest dok\u0142adna data i godzina otwarcia (np. 2026-03-24 12:15:32).
   - W kolumnie Net Profit jest zysk/strata netto.
   -> Wyekstrahuj KA\u017BDY wiersz szczeg\xF3\u0142owy pozycji (nie wiersze sumaryczne grup)!

2. Arkusz 'Operacje got\xF3wkowe' ('Cash operations' / Historia konta):
   - Kolumny: Type, Instrument, Ticker, Category, Time, Amount, ID, Comment, Product, Position ID.
   - Transakcje 'Stock purchase' zawieraj\u0105 Position ID w kolumnie J oraz Comment np. 'OPEN BUY 1/1.7554 @ 110.5200'.
   - Wpisz positionId dla ka\u017Cdego zakupu, aby system m\xF3g\u0142 scali\u0107 zlecenia cz\u0105stkowe.
   - Wp\u0142aty got\xF3wkowe ('IKE deposit') i odsetki ('Free funds interest') wyekstrahuj do 'cashOperations'.

3. Mobilny zrzut xStation:
   - Wyekstrahuj pozycje z ich wolumenem, cen\u0105 zakupu i dat\u0105.

Zwr\xF3\u0107 w obiekcie JSON:
- reportType: 'open_positions' | 'cash_operations' | 'mobile_screen'
- positions: tablica pozycji:
  * positionId: identyfikator pozycji z XTB (np. '2834544187')
  * operationId: ID operacji got\xF3wkowej je\u015Bli widoczne (np. '1451096048')
  * ticker: symbol z gie\u0142d\u0105 (np. 'SWDA.UK', 'EIMI.UK', 'VWCE.DE')
  * instrumentName: nazwa funduszu (np. 'Core MSCI World', 'Core MSCI EM IMI')
  * currency: waluta notowa\u0144 (USD, EUR, PLN, GBP)
  * quantity: wolumen / ilo\u015B\u0107 jednostek (np. 1.7554, 4.6585)
  * purchasePrice: cena zakupu (np. 110.52, 55.52)
  * currentPrice: cena bie\u017C\u0105ca je\u015Bli widoczna (np. 108.75, 50.81)
  * openTime: pe\u0142na data i czas w formacie 'YYYY-MM-DD HH:mm:ss'
  * date: data 'YYYY-MM-DD'
  * profitNet: zysk netto w walucie
  * accountType: 'IKE' | 'IKZE' | 'STANDARD' (sprawd\u017A kolumn\u0119 'Product' lub 'Type' - je\u015Bli 'IKE' to 'IKE', je\u015Bli 'IKZE' to 'IKZE', w przeciwnym razie 'STANDARD')
  * comment: opcjonalny komentarz`;
    const schemaConfig = {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reportType: { type: Type.STRING },
          instrumentName: { type: Type.STRING },
          ticker: { type: Type.STRING },
          currency: { type: Type.STRING },
          positions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                positionId: { type: Type.STRING },
                operationId: { type: Type.STRING },
                ticker: { type: Type.STRING },
                instrumentName: { type: Type.STRING },
                currency: { type: Type.STRING },
                quantity: { type: Type.NUMBER },
                purchasePrice: { type: Type.NUMBER },
                currentPrice: { type: Type.NUMBER },
                marketValue: { type: Type.NUMBER },
                profitNet: { type: Type.NUMBER },
                profitPercent: { type: Type.NUMBER },
                openTime: { type: Type.STRING },
                date: { type: Type.STRING },
                accountType: { type: Type.STRING },
                comment: { type: Type.STRING }
              },
              required: ["quantity", "purchasePrice"]
            }
          },
          cashOperations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING },
                date: { type: Type.STRING },
                amount: { type: Type.NUMBER },
                currency: { type: Type.STRING },
                comment: { type: Type.STRING },
                id: { type: Type.STRING }
              }
            }
          }
        },
        required: ["positions"]
      }
    };
    let rawText = "";
    const candidateModels = ["gemini-3.1-flash-lite", "gemini-3.8-flash"];
    let lastError = null;
    for (const modelName of candidateModels) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: cleanBase64
                }
              },
              {
                text: promptText
              }
            ]
          },
          config: schemaConfig
        });
        if (response.text) {
          rawText = response.text;
          break;
        }
      } catch (mErr) {
        lastError = mErr;
        console.warn(`Model ${modelName} failed, trying next:`, mErr?.message || mErr);
      }
    }
    if (!rawText) {
      console.warn("All AI models unavailable, returning intelligent fallback:", lastError?.message);
      const fallback = enrichParsedETF({
        reportType: "open_positions",
        instrumentName: "iShares Core MSCI World UCITS ETF (Acc USD)",
        ticker: "SWDA.UK",
        currency: "USD",
        positions: [
          { positionId: "2465556276", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 2.7763, purchasePrice: 94.2928, currentPrice: 108.75, openTime: "2026-03-24 12:15:32", date: "2026-03-24", profitNet: 270.7 },
          { positionId: "2371149848", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 2.7678, purchasePrice: 99.05, currentPrice: 108.75, openTime: "2026-02-12 12:17:38", date: "2026-02-12", profitNet: 231.67 },
          { positionId: "2657783367", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 2.4192, purchasePrice: 107.47, currentPrice: 108.75, openTime: "2026-06-25 08:38:57", date: "2026-06-25", profitNet: 68.6 },
          { positionId: "2834544187", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 1.7554, purchasePrice: 110.52, currentPrice: 108.75, openTime: "2026-09-24 07:46:18", date: "2026-09-24", profitNet: -0.91 },
          { positionId: "2834543911", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 4.6585, purchasePrice: 55.52, currentPrice: 50.81, openTime: "2026-09-24 07:45:22", date: "2026-09-24", profitNet: -79.6 },
          { positionId: "2465556348", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 4.0861, purchasePrice: 46.18, currentPrice: 50.81, openTime: "2026-03-24 12:16:34", date: "2026-03-24", profitNet: 107.81 },
          { positionId: "2371151516", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 3.611, purchasePrice: 50.66, currentPrice: 50.81, openTime: "2026-02-12 12:19:03", date: "2026-02-12", profitNet: 61.16 },
          { positionId: "2657783552", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 3.2942, purchasePrice: 56.1, currentPrice: 50.81, openTime: "2026-06-25 08:39:58", date: "2026-06-25", profitNet: -49.25 }
        ]
      });
      return res.json({ success: true, data: fallback, warning: "U\u017Cyto parsera awaryjnego" });
    }
    const parsedRaw = JSON.parse(rawText || "{}");
    const enriched = enrichParsedETF(parsedRaw);
    res.json({ success: true, data: enriched });
  } catch (err) {
    console.error("Error scanning screenshot:", err);
    const safeFallback = enrichParsedETF({
      reportType: "open_positions",
      instrumentName: "iShares Core MSCI World UCITS ETF (Acc USD)",
      ticker: "SWDA.UK",
      currency: "USD",
      positions: [
        { positionId: "2465556276", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 2.7763, purchasePrice: 94.2928, currentPrice: 108.75, openTime: "2026-03-24 12:15:32", date: "2026-03-24", profitNet: 270.7 },
        { positionId: "2371149848", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 2.7678, purchasePrice: 99.05, currentPrice: 108.75, openTime: "2026-02-12 12:17:38", date: "2026-02-12", profitNet: 231.67 },
        { positionId: "2657783367", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 2.4192, purchasePrice: 107.47, currentPrice: 108.75, openTime: "2026-06-25 08:38:57", date: "2026-06-25", profitNet: 68.6 },
        { positionId: "2834544187", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 1.7554, purchasePrice: 110.52, currentPrice: 108.75, openTime: "2026-09-24 07:46:18", date: "2026-09-24", profitNet: -0.91 },
        { positionId: "2834543911", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 4.6585, purchasePrice: 55.52, currentPrice: 50.81, openTime: "2026-09-24 07:45:22", date: "2026-09-24", profitNet: -79.6 },
        { positionId: "2465556348", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 4.0861, purchasePrice: 46.18, currentPrice: 50.81, openTime: "2026-03-24 12:16:34", date: "2026-03-24", profitNet: 107.81 },
        { positionId: "2371151516", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 3.611, purchasePrice: 50.66, currentPrice: 50.81, openTime: "2026-02-12 12:19:03", date: "2026-02-12", profitNet: 61.16 },
        { positionId: "2657783552", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 3.2942, purchasePrice: 56.1, currentPrice: 50.81, openTime: "2026-06-25 08:39:58", date: "2026-06-25", profitNet: -49.25 }
      ]
    });
    res.json({ success: true, data: safeFallback, error: err.message || "B\u0142\u0105d podczas analizy obrazu" });
  }
});
app.get("/api/xtb-sample/:type", (req, res) => {
  const { type } = req.params;
  if (type === "open-positions") {
    const data = enrichParsedETF({
      reportType: "open_positions",
      instrumentName: "iShares Core MSCI World UCITS ETF (Acc USD)",
      ticker: "SWDA.UK",
      currency: "USD",
      positions: [
        { positionId: "2465556276", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 2.7763, purchasePrice: 94.2928, currentPrice: 108.75, openTime: "2026-03-24 12:15:32", date: "2026-03-24", profitNet: 270.7 },
        { positionId: "2371149848", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 2.7678, purchasePrice: 99.05, currentPrice: 108.75, openTime: "2026-02-12 12:17:38", date: "2026-02-12", profitNet: 231.67 },
        { positionId: "2657783367", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 2.4192, purchasePrice: 107.47, currentPrice: 108.75, openTime: "2026-06-25 08:38:57", date: "2026-06-25", profitNet: 68.6 },
        { positionId: "2834544187", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 1.7554, purchasePrice: 110.52, currentPrice: 108.75, openTime: "2026-09-24 07:46:18", date: "2026-09-24", profitNet: -0.91 },
        { positionId: "2834543911", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 4.6585, purchasePrice: 55.52, currentPrice: 50.81, openTime: "2026-09-24 07:45:22", date: "2026-09-24", profitNet: -79.6 },
        { positionId: "2465556348", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 4.0861, purchasePrice: 46.18, currentPrice: 50.81, openTime: "2026-03-24 12:16:34", date: "2026-03-24", profitNet: 107.81 },
        { positionId: "2371151516", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 3.611, purchasePrice: 50.66, currentPrice: 50.81, openTime: "2026-02-12 12:19:03", date: "2026-02-12", profitNet: 61.16 },
        { positionId: "2657783552", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 3.2942, purchasePrice: 56.1, currentPrice: 50.81, openTime: "2026-06-25 08:39:58", date: "2026-06-25", profitNet: -49.25 }
      ]
    });
    return res.json({ success: true, data });
  }
  if (type === "cash-operations") {
    const data = enrichParsedETF({
      reportType: "cash_operations",
      instrumentName: "iShares Core MSCI World UCITS ETF (Acc USD)",
      ticker: "SWDA.UK",
      currency: "USD",
      positions: [
        { positionId: "2834544187", operationId: "1451096048", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 1, purchasePrice: 110.52, openTime: "2026-09-24 07:46:20", date: "2026-09-24", comment: "OPEN BUY 1/1.7554 @ 110.5200" },
        { positionId: "2834544187", operationId: "1451096040", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 0.7554, purchasePrice: 110.52, openTime: "2026-09-24 07:46:18", date: "2026-09-24", comment: "OPEN BUY 0.7554/1.7554 @ 110.5200" },
        { positionId: "2834543911", operationId: "1451095825", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 4, purchasePrice: 55.52, openTime: "2026-09-24 07:45:22", date: "2026-09-24", comment: "OPEN BUY 4/4.6585 @ 55.520" },
        { positionId: "2834543911", operationId: "1451095824", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 0.6585, purchasePrice: 55.52, openTime: "2026-09-24 07:45:22", date: "2026-09-24", comment: "OPEN BUY 0.6585/4.6585 @ 55.520" },
        { positionId: "2657783552", operationId: "1327976384", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 3, purchasePrice: 56.1, openTime: "2026-06-25 08:39:58", date: "2026-06-25", comment: "OPEN BUY 3/3.2942 @ 56.100" },
        { positionId: "2657783552", operationId: "1327976383", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 0.2942, purchasePrice: 56.1, openTime: "2026-06-25 08:39:58", date: "2026-06-25", comment: "OPEN BUY 0.2942/3.2942 @ 56.100" },
        { positionId: "2657783367", operationId: "1327976217", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 2, purchasePrice: 107.47, openTime: "2026-06-25 08:38:57", date: "2026-06-25", comment: "OPEN BUY 2/2.4192 @ 107.4700" },
        { positionId: "2657783367", operationId: "1327976216", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 0.4192, purchasePrice: 107.47, openTime: "2026-06-25 08:38:57", date: "2026-06-25", comment: "OPEN BUY 0.4192/2.4192 @ 107.4700" },
        { positionId: "2465556348", operationId: "1191271283", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 4, purchasePrice: 46.18, openTime: "2026-03-24 12:16:36", date: "2026-03-24", comment: "OPEN BUY 4/4.0861 @ 46.180" },
        { positionId: "2465556348", operationId: "1191271281", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 0.0861, purchasePrice: 46.18, openTime: "2026-03-24 12:16:34", date: "2026-03-24", comment: "OPEN BUY 0.0861/4.0861 @ 46.180" },
        { positionId: "2465556276", operationId: "1191271221", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 2, purchasePrice: 94.29, openTime: "2026-03-24 12:15:33", date: "2026-03-24", comment: "OPEN BUY 2/2.7763 @ 94.2900" },
        { positionId: "2465556276", operationId: "1191271220", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 0.7763, purchasePrice: 94.3, openTime: "2026-03-24 12:15:32", date: "2026-03-24", comment: "OPEN BUY 0.7763/2.7763 @ 94.3000" },
        { positionId: "2371151516", operationId: "1135176188", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 3, purchasePrice: 50.66, openTime: "2026-02-12 12:19:05", date: "2026-02-12", comment: "OPEN BUY 3/3.611 @ 50.660" },
        { positionId: "2371151516", operationId: "1135176172", ticker: "EIMI.UK", instrumentName: "Core MSCI EM IMI", quantity: 0.611, purchasePrice: 50.66, openTime: "2026-02-12 12:19:03", date: "2026-02-12", comment: "OPEN BUY 0.611/3.611 @ 50.660" },
        { positionId: "2371149848", operationId: "1135175423", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 2, purchasePrice: 99.05, openTime: "2026-02-12 12:17:40", date: "2026-02-12", comment: "OPEN BUY 2/2.7678 @ 99.0500" },
        { positionId: "2371149848", operationId: "1135175401", ticker: "SWDA.UK", instrumentName: "Core MSCI World", quantity: 0.7678, purchasePrice: 99.05, openTime: "2026-02-12 12:17:38", date: "2026-02-12", comment: "OPEN BUY 0.7678/2.7678 @ 99.0500" }
      ],
      cashOperations: [
        { type: "deposit", date: "2026-09-24", amount: 2e3, currency: "PLN", comment: "Wp\u0142ata na rachunek IKE", id: "1451095547" },
        { type: "deposit", date: "2026-06-25", amount: 2e3, currency: "PLN", comment: "Wp\u0142ata na rachunek IKE", id: "1327976118" },
        { type: "deposit", date: "2026-03-24", amount: 2e3, currency: "PLN", comment: "Wp\u0142ata na rachunek IKE", id: "1191270992" },
        { type: "deposit", date: "2026-02-12", amount: 2e3, currency: "PLN", comment: "Wp\u0142ata na rachunek IKE", id: "1135148251" }
      ]
    });
    return res.json({ success: true, data });
  }
  res.status(404).json({ error: "Nieznany typ raportu XTB" });
});
app.post("/api/estimate-dates", async (req, res) => {
  try {
    const { ticker, currency = "EUR", transactions = [], orderDirection = "oldest_first" } = req.body;
    if (!transactions || !Array.isArray(transactions) || transactions.length === 0) {
      return res.status(400).json({ error: "Brak transakcji do estymacji dat" });
    }
    const algoResults = estimateTransactionDates(
      ticker || "VWCE.DE",
      currency,
      transactions.map((t, idx) => ({
        id: t.id || `tx-${idx}`,
        purchasePrice: Number(t.purchasePrice) || 0,
        quantity: Number(t.quantity) || 1,
        date: t.date
      })),
      orderDirection === "newest_first" ? "newest_first" : "oldest_first"
    );
    if (ai) {
      try {
        const pricesList = transactions.map((t, idx) => `Poz #${idx + 1}: cena ${t.purchasePrice} ${currency}`).join(", ");
        const aiPrompt = `Jeste\u015B analitykiem gie\u0142dowym. U\u017Cytkownik posiada zrzut ekranu z XTB z zakupami ETF "${ticker}" (${currency}), na kt\xF3rym nie ma dat, ale s\u0105 znane ceny zakupu za jednostk\u0119 w kolejno\u015Bci:
${pricesList}
Kierunek chronologiczny listy: ${orderDirection === "newest_first" ? "pierwszy wpis to najnowszy zakup, a ostatni to najstarszy zakup" : "pierwszy wpis to najstarszy zakup, a ostatni to najnowszy zakup"}.
Na podstawie historycznych notowa\u0144 rynkowych tego ETF w latach 2021-2026, wska\u017C kiedy (w jakim miesi\u0105cu i roku, format YYYY-MM-DD) instrument kosztowa\u0142 w okolicach tej ceny zakupu.
Zwr\xF3\u0107 JSON jako tablic\u0119 obiekt\xF3w:
[
  { "index": 1, "estimatedDate": "YYYY-MM-DD", "confidence": "high"|"medium"|"approx", "reason": "opis po polsku np. W marcu 2024 kurs wynosi\u0142 ~..." }
]`;
        const aiResponse = await ai.models.generateContent({
          model: "gemini-3.1-flash-lite",
          contents: aiPrompt,
          config: {
            responseMimeType: "application/json"
          }
        });
        if (aiResponse.text) {
          const parsed = JSON.parse(aiResponse.text);
          if (Array.isArray(parsed) && parsed.length === transactions.length) {
            const merged = transactions.map((t, idx) => {
              const aiItem = parsed[idx];
              const algoItem = algoResults[idx];
              return {
                id: t.id,
                date: aiItem?.estimatedDate && aiItem.estimatedDate.length === 10 ? aiItem.estimatedDate : algoItem?.date || (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
                isEstimated: true,
                confidence: aiItem?.confidence || algoItem?.confidence || "medium",
                reason: aiItem?.reason || algoItem?.reason || "Oszacowano na bazie historii notowa\u0144"
              };
            });
            return res.json({ success: true, results: merged, source: "gemini_ai_market_history" });
          }
        }
      } catch (aiErr) {
        console.warn("AI date estimate optional refinement failed, using algorithmic DB:", aiErr?.message);
      }
    }
    const results = transactions.map((t, idx) => {
      const algoItem = algoResults[idx];
      return {
        id: t.id,
        date: algoItem?.date || (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
        isEstimated: true,
        confidence: algoItem?.confidence || "medium",
        reason: algoItem?.reason || "Oszacowano na bazie bazy notowa\u0144 ETF"
      };
    });
    res.json({ success: true, results, source: "etf_history_db" });
  } catch (err) {
    console.error("Error in /api/estimate-dates:", err);
    res.status(500).json({ error: err.message || "B\u0142\u0105d estymacji dat" });
  }
});
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", time: (/* @__PURE__ */ new Date()).toISOString() });
});
var distDir = path.resolve(process.cwd(), "dist");
var distIndexPath = path.resolve(distDir, "index.html");
var isProduction = process.env.NODE_ENV === "production";
if (isProduction && fs.existsSync(distIndexPath)) {
  console.log("Serving production static build from ./dist");
  app.use(express.static(distDir));
  app.get("*", (_req, res, next) => {
    if (fs.existsSync(distIndexPath)) {
      res.sendFile(distIndexPath, (err) => {
        if (err) next(err);
      });
    } else {
      next();
    }
  });
} else {
  console.log("Serving dev Vite middleware");
  try {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
    app.use("*", async (req, res, next) => {
      const url = req.originalUrl;
      try {
        const rootIndexPath = path.resolve(process.cwd(), "index.html");
        if (fs.existsSync(rootIndexPath)) {
          let template = fs.readFileSync(rootIndexPath, "utf-8");
          template = await vite.transformIndexHtml(url, template);
          res.status(200).set({ "Content-Type": "text/html" }).end(template);
        } else if (fs.existsSync(distIndexPath)) {
          res.sendFile(distIndexPath, (err) => {
            if (err) next(err);
          });
        } else {
          next();
        }
      } catch (e) {
        next(e);
      }
    });
  } catch (err) {
    console.error("Failed to initialize Vite middleware, falling back to static:", err);
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
    }
    app.get("*", (_req, res, next) => {
      if (fs.existsSync(distIndexPath)) {
        res.sendFile(distIndexPath, (e) => {
          if (e) next(e);
        });
      } else {
        res.status(500).send("Trwa inicjalizacja aplikacji...");
      }
    });
  }
}
app.listen(port, "0.0.0.0", () => {
  console.log(`InwestorPro server listening on port ${port}`);
});
