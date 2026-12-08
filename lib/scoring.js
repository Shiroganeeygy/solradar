// SolRadar — pure parsing + risk scoring functions.
// No DOM, no fetch: safe to import from the browser (app.js) and from Node tests.

export const WEIGHTS = {
  age: 0.2,
  liquidity: 0.25,
  sellPressure: 0.15,
  buyers: 0.15,
  fdvRatio: 0.15,
  volatility: 0.1,
};

const clamp = (v, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v));
const num = (v) => {
  const n = typeof v === "string" ? parseFloat(v) : v;
  return Number.isFinite(n) ? n : 0;
};
/** Transaction counts: always a non-negative integer, whatever the API sent. */
const count = (v) => Math.max(0, Math.trunc(num(v)));
const asString = (v) => (typeof v === "string" ? v : "");

/** Parse one GeckoTerminal pool object into a flat token record. `now` = ms epoch. */
export function parsePool(pool, now = Date.now()) {
  const a = pool?.attributes ?? {};
  const relId = asString(pool?.relationships?.base_token?.data?.id);
  const mint = relId.startsWith("solana_") ? relId.slice("solana_".length) : relId;
  // An unparseable timestamp must not poison ageHours with NaN — treat as "just now".
  const parsedDate = a.pool_created_at ? Date.parse(a.pool_created_at) : NaN;
  const createdAt = Number.isFinite(parsedDate) ? parsedDate : now;
  const tx = a.transactions?.h1 ?? {};
  // Token names are attacker-controlled strings — and might not be strings at all.
  const rawName = typeof a.name === "string" && a.name.trim() ? a.name : "Unknown";
  const fullName = rawName.slice(0, 120);
  const name = (fullName.split("/")[0].trim() || "Unknown").slice(0, 80);
  return {
    poolAddress: asString(a.address) || asString(pool?.id),
    mint,
    name,
    pairName: fullName,
    createdAt,
    ageHours: Math.max(0, (now - createdAt) / 3_600_000),
    priceUsd: num(a.base_token_price_usd),
    reserveUsd: num(a.reserve_in_usd),
    fdvUsd: num(a.fdv_usd),
    volumeH1: num(a.volume_usd?.h1),
    volumeH24: num(a.volume_usd?.h24),
    buys: count(tx.buys),
    sells: count(tx.sells),
    buyers: count(tx.buyers),
    sellers: count(tx.sellers),
    priceChangeH1: num(a.price_change_percentage?.h1),
    priceChangeH24: num(a.price_change_percentage?.h24),
    icon: null,
  };
}

/** Parse a whole GeckoTerminal /new_pools response into token records.
 *  One malformed pool must never take down the whole batch. */
export function parsePoolsResponse(json, now = Date.now()) {
  if (!json || !Array.isArray(json.data)) return [];
  const out = [];
  for (const p of json.data) {
    try {
      out.push(parsePool(p, now));
    } catch {
      // skip the poisoned record, keep the rest
    }
  }
  return out;
}

/** Only clean https:// icon URLs are trusted (no javascript:/data:/quote breakouts). */
const SAFE_ICON_URL = /^https:\/\/[^\s"'<>\\]+$/;

/** Build mint -> icon URL map from DexScreener token-profiles (Solana only). */
export function buildIconMap(profiles) {
  const map = new Map();
  if (!Array.isArray(profiles)) return map;
  for (const p of profiles) {
    if (
      p &&
      p.chainId === "solana" &&
      typeof p.tokenAddress === "string" &&
      typeof p.icon === "string" &&
      SAFE_ICON_URL.test(p.icon)
    ) {
      map.set(p.tokenAddress, p.icon);
    }
  }
  return map;
}

// ---- Sub-scores: each returns 0..100, higher = riskier ----

/** (1) Pool age — younger is riskier. */
export function ageScore(ageHours) {
  if (!Number.isFinite(ageHours) || ageHours <= 0) return 100;
  return clamp(100 / (1 + ageHours / 2));
}

/** (2) Liquidity (reserve USD) — thinner is riskier. */
export function liquidityScore(reserveUsd) {
  if (!Number.isFinite(reserveUsd) || reserveUsd <= 0) return 100;
  return clamp(110 - 22 * Math.log10(Math.max(reserveUsd, 1)));
}

/** (3) Sell pressure — share of sells among h1 transactions. No trades = unknown = risky. */
export function sellPressureScore(buys, sells) {
  const total = (buys || 0) + (sells || 0);
  if (total <= 0) return 70;
  return clamp(((sells || 0) / total) * 100);
}

/** (4) Unique buyers (h1) — few buyers = concentrated = riskier. */
export function buyersScore(buyers) {
  if (!Number.isFinite(buyers) || buyers <= 0) return 100;
  return clamp(100 - 30 * Math.log10(buyers + 1));
}

/** (5) FDV / liquidity ratio — FDV floating far above real liquidity = riskier. */
export function fdvRatioScore(fdvUsd, reserveUsd) {
  if (!Number.isFinite(reserveUsd) || reserveUsd <= 0) return 100;
  const ratio = (fdvUsd || 0) / reserveUsd;
  return clamp((ratio - 2) * 8);
}

/** (6) Volatility — extreme |h1 price change| = riskier. */
export function volatilityScore(priceChangeH1) {
  const c = Math.abs(priceChangeH1 || 0);
  return clamp(Math.max(c <= 5 ? 5 : 0, c * 1.2));
}

/**
 * Full risk assessment for a parsed token record.
 * Returns { score, label, factors: [{key, label, weight, subScore}] }.
 */
export function computeRisk(token) {
  const factors = [
    { key: "age", label: "Pool age", weight: WEIGHTS.age, subScore: ageScore(token.ageHours) },
    { key: "liquidity", label: "Liquidity", weight: WEIGHTS.liquidity, subScore: liquidityScore(token.reserveUsd) },
    { key: "sellPressure", label: "Sell pressure (1h)", weight: WEIGHTS.sellPressure, subScore: sellPressureScore(token.buys, token.sells) },
    { key: "buyers", label: "Unique buyers (1h)", weight: WEIGHTS.buyers, subScore: buyersScore(token.buyers) },
    { key: "fdvRatio", label: "FDV / liquidity", weight: WEIGHTS.fdvRatio, subScore: fdvRatioScore(token.fdvUsd, token.reserveUsd) },
    { key: "volatility", label: "Volatility (1h)", weight: WEIGHTS.volatility, subScore: volatilityScore(token.priceChangeH1) },
  ];
  const score = Math.round(factors.reduce((s, f) => s + f.weight * f.subScore, 0));
  return { score, label: riskLabel(score), factors };
}

export function riskLabel(score) {
  if (score < 30) return "Low";
  if (score < 55) return "Medium";
  if (score < 80) return "High";
  return "Extreme";
}

/** Early Signal: fresh (<6h), relatively safe (<45), with positive h1 traction. */
export function isEarlySignal(token, score) {
  return token.ageHours < 6 && score < 45 && token.volumeH1 > 0 && token.priceChangeH1 >= 0;
}
