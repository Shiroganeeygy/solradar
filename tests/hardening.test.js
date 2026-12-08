// SolRadar hardening regression tests — one test per bug found in the
// 2026-12-09 bug hunt. Run with the rest: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parsePool,
  parsePoolsResponse,
  buildIconMap,
  computeRisk,
  isEarlySignal,
} from "../lib/scoring.js";
import { loadWatchlist, saveWatchlist } from "../lib/storage.js";

const NOW = Date.parse("2026-12-09T00:00:00Z");
const basePool = () => ({
  attributes: {
    name: "TOK / SOL",
    address: "PoolAddr123456789012345678901234567890",
    pool_created_at: "2026-12-08T23:00:00Z",
    base_token_price_usd: "0.001",
    reserve_in_usd: "5000",
    fdv_usd: "50000",
    volume_usd: { h1: "100", h24: "900" },
    transactions: { h1: { buys: 5, sells: 2, buyers: 4, sellers: 2 } },
    price_change_percentage: { h1: "3", h24: "10" },
  },
  relationships: { base_token: { data: { id: "solana_MintAddr123456789012345678901234567890123" } } },
});

const assertTokenSane = (t) => {
  for (const k of ["ageHours", "priceUsd", "reserveUsd", "fdvUsd", "volumeH1", "volumeH24",
    "buys", "sells", "buyers", "sellers", "priceChangeH1", "priceChangeH24"]) {
    assert.ok(Number.isFinite(t[k]), `${k} must be finite, got ${t[k]}`);
  }
  assert.equal(typeof t.name, "string");
  const r = computeRisk(t);
  assert.ok(Number.isFinite(r.score) && r.score >= 0 && r.score <= 100, `score ${r.score}`);
  for (const f of r.factors) {
    assert.ok(Number.isFinite(f.subScore) && f.subScore >= 0 && f.subScore <= 100, `${f.key}=${f.subScore}`);
  }
  return r;
};

// BUG B1: invalid pool_created_at produced ageHours = NaN ("NaNd" in the UI,
// corrupt sort order). Fixed: unparseable date -> age 0, always finite.
test("B1: invalid / impossible pool_created_at never yields NaN age", () => {
  for (const bad of ["not-a-date", "2026-13-45T99:99:99Z", "", "32/13/2026", "NaN"]) {
    const p = basePool();
    p.attributes.pool_created_at = bad;
    const t = parsePool(p, NOW);
    assert.ok(Number.isFinite(t.ageHours) && t.ageHours >= 0, `date ${JSON.stringify(bad)}`);
    assertTokenSane(t);
  }
  const future = basePool();
  future.attributes.pool_created_at = "2999-01-01T00:00:00Z";
  assert.equal(parsePool(future, NOW).ageHours, 0, "future date clamps to 0");
});

// BUG B2: a non-string token name crashed parsePool with a TypeError, and one
// poisoned pool killed the whole batch. Fixed: name coercion + per-record
// isolation in parsePoolsResponse.
test("B2: non-string name cannot crash the parser or the batch", () => {
  for (const badName of [12345, { x: 1 }, ["A"], true]) {
    const p = basePool();
    p.attributes.name = badName;
    const t = parsePool(p, NOW);
    assert.equal(t.name, "Unknown");
    assertTokenSane(t);
  }
  const poisoned = basePool();
  poisoned.attributes.name = 999;
  const good = basePool();
  good.attributes.address = "OtherPool12345678901234567890123456789";
  const out = parsePoolsResponse({ data: [poisoned, good, null, "junk"] }, NOW);
  assert.equal(out.length, 4, "every record survives, poisoned one included as Unknown");
  assert.equal(out[1].name, "TOK");
});

// BUG B2b: a 100k-char attacker name flowed straight into the DOM.
// Fixed: names are truncated at parse time.
test("B2b: absurdly long names are truncated", () => {
  const p = basePool();
  p.attributes.name = "A".repeat(100_000) + " / SOL";
  const t = parsePool(p, NOW);
  assert.ok(t.name.length <= 80, `name length ${t.name.length}`);
  assert.ok(t.pairName.length <= 120, `pairName length ${t.pairName.length}`);
});

// BUG B4: float / negative transaction counts reached the UI verbatim
// ("3.7 buys"). Fixed: counts are non-negative integers.
test("B4: transaction counts are non-negative integers", () => {
  const p = basePool();
  p.attributes.transactions.h1 = { buys: 3.7, sells: -2, buyers: 1.5, sellers: "4" };
  const t = parsePool(p, NOW);
  assert.equal(t.buys, 3);
  assert.equal(t.sells, 0);
  assert.equal(t.buyers, 1);
  assert.equal(t.sellers, 4);
  assertTokenSane(t);
});

// BUG B3: buildIconMap passed javascript:/data:/quote-bearing icon URLs
// straight into <img src>. Fixed: only clean https:// URLs are trusted.
test("B3: icon map rejects dangerous URLs, keeps clean https", () => {
  const map = buildIconMap([
    { chainId: "solana", tokenAddress: "MintA", icon: "javascript:alert(1)" },
    { chainId: "solana", tokenAddress: "MintB", icon: "data:image/svg+xml,<svg onload=alert(1)>" },
    { chainId: "solana", tokenAddress: "MintC", icon: 'https://x.com/a.png" onerror="alert(1)' },
    { chainId: "solana", tokenAddress: "MintD", icon: "http://insecure.example.com/a.png" },
    { chainId: "solana", tokenAddress: "MintE", icon: "https://cdn.example.com/ok.png" },
    { chainId: "solana", tokenAddress: "MintF", icon: 12345 },
  ]);
  assert.equal(map.size, 1);
  assert.equal(map.get("MintE"), "https://cdn.example.com/ok.png");
});

// Dirty-data sweep: every hostile numeric shape from the hunt must still
// produce a sane token + finite in-range score.
test("dirty numerics sweep: no NaN/Infinity anywhere, score in range", () => {
  const variants = [
    (p) => { p.attributes.fdv_usd = null; },
    (p) => { p.attributes.reserve_in_usd = "0"; },
    (p) => { p.attributes.reserve_in_usd = ""; },
    (p) => { delete p.attributes.transactions; },
    (p) => { p.attributes.transactions = { h1: null }; },
    (p) => { p.attributes.base_token_price_usd = "1.23e-18"; },
    (p) => { p.attributes.base_token_price_usd = "1e400"; },
    (p) => { p.attributes.reserve_in_usd = "1e400"; },
    (p) => { p.attributes.fdv_usd = "999999999999999999999999"; },
    (p) => { p.attributes.price_change_percentage = { h1: "1000", h24: "-1000" }; },
    (p) => { p.attributes.price_change_percentage = { h1: "-99999999", h24: "abc" }; },
    (p) => { p.attributes.transactions.h1 = { buys: 0, sells: 0, buyers: 0, sellers: 0 }; },
    (p) => { p.attributes.fdv_usd = "100"; p.attributes.reserve_in_usd = "5000"; }, // FDV < liquidity
    (p) => { p.attributes.volume_usd = null; },
    (p) => { p.attributes = {}; },
    (p) => { delete p.relationships; },
  ];
  for (const mutate of variants) {
    const p = basePool();
    mutate(p);
    assertTokenSane(parsePool(p, NOW));
  }
  // computeRisk on a bare object (all fields missing) must not NaN either.
  const r = computeRisk({});
  assert.ok(Number.isFinite(r.score) && r.score >= 0 && r.score <= 100);
});

// Scoring boundary conditions.
test("scoring boundaries: age 0, zero liquidity, no trades, ±1000% moves", () => {
  const mk = (over) => ({
    ageHours: 1, reserveUsd: 5000, fdvUsd: 50000, buys: 5, sells: 2,
    buyers: 4, priceChangeH1: 3, volumeH1: 100, ...over,
  });
  assert.equal(computeRisk(mk({ ageHours: 0 })).factors[0].subScore, 100);
  assert.equal(computeRisk(mk({ reserveUsd: 0 })).factors[1].subScore, 100);
  assert.equal(computeRisk(mk({ buys: 0, sells: 0 })).factors[2].subScore, 70);
  assert.equal(computeRisk(mk({ priceChangeH1: 1000 })).factors[5].subScore, 100);
  assert.equal(computeRisk(mk({ priceChangeH1: -1000 })).factors[5].subScore, 100);
  // Early Signal edges: exactly 6h old or score exactly 45 -> NOT a signal.
  assert.equal(isEarlySignal(mk({ ageHours: 6 }), 40), false);
  assert.equal(isEarlySignal(mk({ ageHours: 5.9 }), 45), false);
  assert.equal(isEarlySignal(mk({ ageHours: 5.9 }), 44), true);
});

// BUG B5 (storage): corrupt localStorage JSON crashed the whole app at module
// load (top-level JSON.parse); non-array JSON crashed `new Set(...)`;
// setItem quota errors threw inside the click handler. Fixed by lib/storage.js.
const fakeStorage = (seed = {}, { throwGet = false, throwSet = false } = {}) => ({
  getItem: (k) => { if (throwGet) throw new Error("SecurityError"); return k in seed ? seed[k] : null; },
  setItem: (k, v) => { if (throwSet) throw new Error("QuotaExceededError"); seed[k] = v; },
});

test("B5: loadWatchlist survives corrupt / hostile storage", () => {
  const KEY = "solradar.watchlist.v1";
  assert.deepEqual([...loadWatchlist(fakeStorage({ [KEY]: "{corrupt json" }), KEY)], []);
  assert.deepEqual([...loadWatchlist(fakeStorage({ [KEY]: "5" }), KEY)], []);
  assert.deepEqual([...loadWatchlist(fakeStorage({ [KEY]: '{"a":1}' }), KEY)], []);
  assert.deepEqual([...loadWatchlist(fakeStorage({ [KEY]: '"just a string"' }), KEY)], []);
  assert.deepEqual([...loadWatchlist(fakeStorage({}, { throwGet: true }), KEY)], []);
  assert.deepEqual([...loadWatchlist(null, KEY)], []);
  // Mixed-type arrays keep only string mints.
  const mixed = fakeStorage({ [KEY]: JSON.stringify(["MintA", 42, null, "MintB", {}]) });
  assert.deepEqual([...loadWatchlist(mixed, KEY)].sort(), ["MintA", "MintB"]);
  // A healthy round-trip works.
  const good = fakeStorage();
  assert.equal(saveWatchlist(good, KEY, new Set(["MintA"])), true);
  assert.deepEqual([...loadWatchlist(good, KEY)], ["MintA"]);
});

test("B5: saveWatchlist never throws on quota / blocked storage", () => {
  const KEY = "k";
  assert.equal(saveWatchlist(fakeStorage({}, { throwSet: true }), KEY, new Set(["M"])), false);
  assert.equal(saveWatchlist(null, KEY, new Set(["M"])), false);
});
