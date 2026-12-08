// SolRadar tests — run against a REAL captured API payload (tests/fixture.json),
// not hand-made mocks. Run: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parsePoolsResponse,
  parsePool,
  buildIconMap,
  computeRisk,
  riskLabel,
  isEarlySignal,
  ageScore,
  liquidityScore,
  sellPressureScore,
  buyersScore,
  fdvRatioScore,
  volatilityScore,
  WEIGHTS,
} from "../lib/scoring.js";

const fixture = JSON.parse(
  readFileSync(new URL("./fixture.json", import.meta.url), "utf8"),
);
const FIXED_NOW = Date.parse("2026-12-09T00:00:00Z");

test("fixture is a real GeckoTerminal payload with pools", () => {
  assert.ok(Array.isArray(fixture.geckoTerminalNewPools.data));
  assert.ok(fixture.geckoTerminalNewPools.data.length >= 10);
  const p = fixture.geckoTerminalNewPools.data[0];
  assert.equal(p.type, "pool");
  assert.ok(p.attributes.address);
  assert.ok(p.relationships.base_token.data.id.startsWith("solana_"));
});

test("parser extracts real fields from every fixture pool", () => {
  const tokens = parsePoolsResponse(fixture.geckoTerminalNewPools, FIXED_NOW);
  assert.equal(tokens.length, fixture.geckoTerminalNewPools.data.length);
  for (const t of tokens) {
    assert.ok(t.poolAddress.length > 20, "pool address present");
    assert.ok(t.mint.length > 20, "mint extracted from relationship id");
    assert.ok(!t.mint.startsWith("solana_"), "solana_ prefix stripped");
    assert.ok(t.name.length > 0 && !t.name.includes("/"), "base name only");
    assert.ok(Number.isFinite(t.ageHours) && t.ageHours >= 0);
    assert.ok(Number.isFinite(t.reserveUsd) && t.reserveUsd >= 0);
    assert.ok(Number.isFinite(t.priceUsd));
    assert.ok(Number.isInteger(t.buys) && Number.isInteger(t.sells));
  }
});

test("parser handles garbage input safely", () => {
  assert.deepEqual(parsePoolsResponse(null), []);
  assert.deepEqual(parsePoolsResponse({}), []);
  const t = parsePool({}, FIXED_NOW);
  assert.equal(t.name, "Unknown");
  assert.equal(t.reserveUsd, 0);
});

test("icon map only keeps Solana profiles with icons", () => {
  const map = buildIconMap(fixture.dexScreenerProfiles);
  assert.ok(map.size > 0);
  for (const [addr, icon] of map) {
    assert.ok(addr.length > 20);
    assert.ok(icon.startsWith("http"));
  }
  assert.equal(buildIconMap(null).size, 0);
});

test("weights sum to 1", () => {
  const sum = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9);
});

test("sub-scores stay in 0..100 and move the right direction", () => {
  for (const v of [0, 0.1, 1, 6, 24, 168]) assert.ok(ageScore(v) >= 0 && ageScore(v) <= 100);
  assert.ok(ageScore(0.1) > ageScore(24), "younger pool is riskier");
  assert.ok(liquidityScore(500) > liquidityScore(500_000), "thinner liquidity is riskier");
  assert.equal(liquidityScore(0), 100);
  assert.equal(sellPressureScore(0, 0), 70);
  assert.ok(sellPressureScore(10, 0) < sellPressureScore(0, 10));
  assert.ok(buyersScore(2) > buyersScore(500));
  assert.equal(fdvRatioScore(1000, 0), 100);
  assert.ok(fdvRatioScore(1_000_000, 10_000) > fdvRatioScore(20_000, 10_000));
  assert.ok(volatilityScore(200) > volatilityScore(2));
});

test("computeRisk on real fixture tokens: score, label, factors consistent", () => {
  const tokens = parsePoolsResponse(fixture.geckoTerminalNewPools, FIXED_NOW);
  for (const t of tokens) {
    const r = computeRisk(t);
    assert.ok(r.score >= 0 && r.score <= 100);
    assert.equal(r.label, riskLabel(r.score));
    assert.equal(r.factors.length, 6);
    const recomputed = Math.round(
      r.factors.reduce((s, f) => s + f.weight * f.subScore, 0),
    );
    assert.equal(r.score, recomputed);
    for (const f of r.factors) assert.ok(f.subScore >= 0 && f.subScore <= 100);
  }
});

test("riskLabel bands", () => {
  assert.equal(riskLabel(0), "Low");
  assert.equal(riskLabel(29), "Low");
  assert.equal(riskLabel(30), "Medium");
  assert.equal(riskLabel(54), "Medium");
  assert.equal(riskLabel(55), "High");
  assert.equal(riskLabel(79), "High");
  assert.equal(riskLabel(80), "Extreme");
  assert.equal(riskLabel(100), "Extreme");
});

test("isEarlySignal rules", () => {
  const base = { ageHours: 2, volumeH1: 500, priceChangeH1: 3 };
  assert.equal(isEarlySignal(base, 40), true);
  assert.equal(isEarlySignal(base, 50), false, "score too high");
  assert.equal(isEarlySignal({ ...base, ageHours: 9 }, 40), false, "too old");
  assert.equal(isEarlySignal({ ...base, volumeH1: 0 }, 40), false, "no volume");
  assert.equal(isEarlySignal({ ...base, priceChangeH1: -1 }, 40), false, "falling");
});
