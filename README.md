# SolRadar — Solana New-Token Early Radar

**SolRadar** is a new-token early radar for Solana, built for retail users.
It scans the newest Solana liquidity pools, gives every token a transparent
**Risk Score (0–100, higher = riskier)** plus an **Early Signal** flag, so a
brand-new token can be judged in seconds instead of by reading raw pool data.

Built for **Build Station: Winter Challenge** (Superteam Vietnam).
Solo project, idea/spec stage — this repository is the working MVP prototype.

## What it does

- Live table of the newest Solana pools (GeckoTerminal), styled as a dark
  trading terminal: token + icon, age, price, liquidity, 1h volume,
  buys/sells, FDV, 1h price change, Risk Score badge, signal label.
- Header stats: tokens scanned, median risk, early-signal count, last updated.
- Filters: search by name/mint, max pool age, min liquidity, max risk score,
  Early-Signal-only, watchlist-only.
- Click any row for a detail panel with the **per-factor risk breakdown**
  (bar chart per factor), all pool metrics, and links to DexScreener,
  Solscan and GeckoTerminal.
- Watchlist with localStorage persistence (star a token).
- Auto-refresh every 60 seconds; API responses cached in memory for 60s
  (GeckoTerminal's public rate limit is ~30 req/min).

## Risk Score — open formula

Each factor produces a 0–100 sub-score (higher = riskier). The final score is
the weighted average, rounded:

| Factor | Weight | Idea |
| --- | --- | --- |
| Pool age | 20% | Younger pool → riskier (decays with age) |
| Liquidity (reserve USD) | 25% | Thinner liquidity → riskier (log scale) |
| Sell pressure (1h) | 15% | Share of sells among 1h trades; no trades = 70 (unknown) |
| Unique buyers (1h) | 15% | Few unique buyers → concentrated → riskier |
| FDV / liquidity ratio | 15% | FDV floating far above real liquidity → riskier |
| Volatility (1h) | 10% | Extreme \|price change\| in 1h → riskier |

Labels: **<30 Low** (green) · **30–55 Medium** (yellow) · **55–80 High**
(orange) · **>80 Extreme** (red).

**Early Signal** = pool age < 6h **and** Risk Score < 45 **and** 1h volume
> 0 with a non-negative 1h price change — fresh, relatively safe, and
already attracting real trading.

The exact implementation lives in `lib/scoring.js` — pure functions, no DOM,
fully unit-tested against a real captured API payload.

## Data sources (free, no API key)

- GeckoTerminal: `GET /api/v2/networks/solana/new_pools` (pages 1–3)
- DexScreener: `GET /token-profiles/latest/v1` (token icons), Solana only

## Run it

No build step, no dependencies. Serve the folder statically:

```bash
cd solradar
python3 -m http.server 8000
# open http://localhost:8000
```

(Opening `index.html` via `file://` will not work because the app uses ES
modules — use any static server.)

## Tests

```bash
node --test "tests/*.test.js"
```

Tests run against `tests/fixture.json`, a **real payload captured from the
live APIs** (not hand-written mocks), and cover the parser, the icon map,
all six sub-scores, label bands, and the Early Signal rules.

## Project structure

```
index.html      UI shell (dark trading-terminal layout)
styles.css      Polyester-style dark theme
app.js          Fetching, caching, rendering, filters, watchlist, detail panel
lib/scoring.js  Pure parsing + risk-scoring functions (shared by app & tests)
tests/          node:test suite + real API fixture
```

## Roadmap

- Holder concentration + mint/freeze authority checks via Solana RPC
- Price mini-charts in the table
- Alerting on new Early Signals
- Historical snapshots to measure how scores predict outcomes

*Risk Score is a heuristic for orientation only — not financial advice.*
