# SolRadar — Competitive Research & Jury Positioning

*Research notes for Build Station: Winter Challenge (Superteam Vietnam). Compiled 9 Dec 2026 from live web sources; every key claim links to its source.*

---

## 0. Why this market needs a radar (the problem in numbers)

- Pump.fun alone launches **~42,000 tokens per day** (Nov 2026 average; 25.4M cumulative), and only **~2% graduate** from the bonding curve. About **79% never trade again after launch day**. — [memetools.fun](https://memetools.fun/guides/memecoin-statistics)
- CoinGecko's count of 18.67M pump.fun tokens (Jan 2024–Jun 2026): **68.7% recorded their last trade on launch day**, only 4.55% still traded after 90 days, ~1% graduated. — [ankhlabs.co](https://ankhlabs.co/articles/pump.fun-token-launches)
- An on-chain sample of 100 fresh launches scored **zero** better than "High risk" (62 High, 37 Critical). — [cryptring.com](https://cryptring.com/learn/how-many-solana-tokens-launch-per-day)
- Linked/bundled wallets held **36.5% of supply at graduation** in one academic sample — invisible to a plain top-holders list. — [memetools.fun](https://memetools.fun/guides/memecoin-statistics)

**Takeaway for the pitch:** a beginner opening a new-token feed is looking at a stream where the base rate is failure. The tool that wins is not the one with the most data — it is the one that turns that firehose into one honest, explainable verdict in seconds.

---

## 1. Competitor profiles

### 1.1 RugCheck (rugcheck.xyz) — the incumbent Solana risk scanner
- **Focus:** Paste a mint address → structured risk report in seconds. Built by the FluxBeam team. Free, no account, no wallet.
- **Risk checks (20+ signals):** mint authority, freeze authority, mutable metadata, holder concentration, **insider networks** (trade networks faking volume; transfer networks spreading supply across 100+ wallets), LP locked/burned % and locker identity + unlock date, creator history, bundled launches. Publishes a raw score and a normalised 0–100 score; **locked liquidity is the heaviest factor**. — [solanacompass.com](https://solanacompass.com/projects/rugcheck), [stakepoint.io](https://stakepoint.io/blog/rugcheck-explained-locked-supply-solana-token-score)
- **Access:** Web free; documented public API.
- **Strengths:** Deepest Solana-specific checks; same algorithm for every token; widely embedded in other tools (Photon/BullX pull RugCheck/GoPlus data).
- **Weaknesses (retail-beginner lens):** **Reactive, not a radar** — you must already have the mint address; there is no curated "new tokens, ranked by risk" feed. The report is a dense analyst document; the raw-score bands (Good <1,000 / Warning <5,000 / Danger >5,000) are not intuitive. Weights are not published, so the score cannot be reproduced or audited by the user.

### 1.2 Solsniffer (solsniffer.com) — Solana-native scanner with a proprietary score
- **Focus:** Solana-only token sniffer (launched Feb 2024); returns a **Snifscore 0–100** (higher = safer) plus per-check findings.
- **Risk checks (20+ indicators, 40 on roadmap):** mint/freeze authority, LP lock & depth, holder concentration (top 50), wallet clustering, metadata mutability, deployer info, social-link verification.
- **Access:** Web free, no signup; **API is paid with a small free tier**.
- **Strengths:** Single comparable number; per-factor sub-scores; Solana-specialised.
- **Weaknesses:** **The formula is explicitly proprietary** — "Solsniffer publishes the checks behind each score… but not how much each one weighs." A single critical flaw (e.g. live mint authority) can be partially masked by a decent aggregate score. Same reactive paste-an-address model as RugCheck. — [solanacompass.com](https://solanacompass.com/projects/solsniffer), [madeonsol.com](https://madeonsol.com/blog/best-solana-token-scanners-rugcheck-solsniffer-defi)

### 1.3 DexScreener (dexscreener.com) — the default discovery firehose
- **Focus:** Real-time charts/pairs across 60+ chains; every new pair listed automatically the moment it trades.
- **Risk checks:** **None of its own.** It shows raw pool data; security flags come from third-party partners.
- **Access:** Fully free, no signup; free rate-limited API. Revenue comes from the *project side*: paid boosts, $299 Enhanced Token Info profiles, ads.
- **Strengths:** Fastest, broadest discovery; the page every new token gets first.
- **Weaknesses:** **Its Trending Score is partly pay-to-play** — boosts literally multiply a token's trending score and paid profiles get ranking credit, so "trending" is not a safety signal; the formula and weights are undisclosed. Zero curation by design: "a rug pull has a chart on DexScreener." Beginners get maximum noise and no verdict. — [solanacompass.com](https://solanacompass.com/projects/dex-screener), [blog.web3wagmi.com](https://blog.web3wagmi.com/dex-screener-guide), [flexe.io](https://flexe.io/blog/dex-screener-tools/)

### 1.4 GeckoTerminal (geckoterminal.com) — CoinGecko's free DEX terminal (and our data cousin)
- **Focus:** Free, ad-free pool-level analytics across 100–200+ networks; new-pools views; wired into CoinGecko's verified token metadata.
- **Risk checks:** Minimal — GT Verified badge for token info; explicitly "weak security pre-screening."
- **Access:** Free web; public API (keyless, ~5–10 calls/min; new_pools cached ~1 minute).
- **Strengths:** Trusted metadata kills many impersonation tokens; completely free; friendly API — which is exactly why it works as a public data foundation.
- **Weaknesses:** No risk score, no early-warning layer, slower new-pool refresh than DexScreener, charts can lag. It answers "what is trading?" — never "should a beginner touch this?" — [dexsheet.com](https://dexsheet.com/geckoterminal/), [fincodelabs.com](https://fincodelabs.com/en/blog/new-token-launch-tracking-api)

### 1.5 Birdeye (birdeye.so) — pro data platform, Solana-born
- **Focus:** Trader terminal + data API + institutional "Peak" terminal ($799/mo/seat). New listings view with launch-stage filters (New / Final Curve / Migrated), Find Gems screener, wallet PnL.
- **Risk checks:** A tiered **Risk Score** on tokens; Find Gems exposes only two safety filters (mint & freeze authority).
- **Access:** Terminal free; **API is metered in compute units** — free tier is just 30K CU/mo at 1 rps (~750 price calls); WebSocket needs $250/mo; paid tiers to $2,300/mo.
- **Strengths:** Deepest Solana market data; used by major wallets/exchanges.
- **Weaknesses:** Built for traders and funds, priced like it. The free tier is a demo, not a foundation; risk scoring is one tier label among pro tooling, with no published formula and no beginner explanation layer. — [solanacompass.com](https://solanacompass.com/projects/birdeye), [skillmd.com](https://skillmd.com/skills/jadegate/birdeye-api)

### 1.6 Photon & BullX — trading terminals, not safety tools
- **Focus:** Speed: one-click sniping, copy trading, limit/TP/SL orders, Memescope-style new-token feeds. Photon charges ~1% per trade; BullX ~1% + freemium tiers. (BullX paused trading execution in June 2026 per third-party review.)
- **Risk checks:** Thin badges only — both surface mint/freeze/honeypot flags sourced from RugCheck/GoPlus; Photon shows a red/yellow/green badge in the trade modal, BullX shows raw flags. No original scoring.
- **Access:** Web (Photon) / web+Telegram (BullX); custodial-style generated trading wallets (key shown once).
- **Strengths:** Execution speed and pro workflow density.
- **Weaknesses:** **The safety layer is a checkbox inside a tool whose business is making you trade faster.** They require funding a hot wallet before any value appears — the opposite of a beginner's first step — and their UI density assumes you already know what a freeze authority is. — [tierzero.dev](https://www.tierzero.dev/blog/photon-vs-bullx-solana-trading-terminal-comparison), [polymart.app](https://polymart.app/crypto/bullx), [memefees.com](https://memefees.com/reviews/photon)

### 1.7 SolanaTracker (solanatracker.io) — radar + trading + API, freemium
- **Focus:** Real-time monitoring of every new pair (Raydium, Pump.fun, Orca, Meteora…), trending feed, wallet tracking, built-in Jupiter swap, developer API.
- **Risk checks:** Its own "Rugcheck" scoring **0–10 across 20+ factors** incl. snipers, bundlers, insiders, authority status — formula not published.
- **Access:** Free tier with **delayed data**; premium from ~$69/mo; API from ~€50/mo.
- **Strengths:** Closest thing to a true new-token radar on Solana; risk score inside the discovery flow (validates our thesis).
- **Weaknesses:** The good data is paywalled and the free tier is deliberately delayed — fatal for a tool whose whole point is the first minutes of a token's life. Aimed at active traders, not first-time retail. — [madeonsol.com](https://madeonsol.com/tools/solana-tracker), [solanatracker.io](https://www.solanatracker.io/blog/new-crypto-coins)

### 1.8 Pump.fun — the launchpad itself
- **Focus:** The source of the flood (~78% of new Solana tokens that traded, Nov 2025–Oct 2026). Bonding-curve launches, ~2% graduate to a real pool.
- **Risk checks:** Effectively none for buyers — a name, a picture, a curve. Copycat tokens are >10% of launches.
- **Weaknesses:** It is the problem, not the solution: zero vetting layer between a beginner and 42,000 launches a day. — [memetools.fun](https://memetools.fun/guides/memecoin-statistics), [ankhlabs.co](https://ankhlabs.co/articles/pump.fun-token-launches)

### 1.9 Cross-chain scanners: TokenSniffer, De.Fi, Quick Intel
- **TokenSniffer** (EVM-first, 15 chains): 0–100 score from ~26 published threshold tests (creator/owner/wallet ≥5% supply fails; <95% LP locked fails) — **the most transparent of the incumbents**, but Solana support is thin, and a moderator-set `is_flagged` silently forces the score to 0, so even its transparency has a black box at the centre. EVM contract logic (taxes, honeypot simulation) doesn't map cleanly onto Solana's authority model. — [wiki.bitsy.services](https://wiki.bitsy.services/wiki/economics/defi/token-false-alarms/liquidity-and-holders/), [cryptolinks.com](https://cryptolinks.com/3413/token-sniffer)
- **De.Fi Scanner:** Free multi-chain (42+) security super-app: AI score, Shield approval revocation, REKT database. Strength: genuinely free. Weakness: multi-chain generality — "Solana-specific features may lag"; it scans contracts you bring to it, not a Solana new-token radar; the AI score is not reproducible. — [madeonsol.com](https://madeonsol.com/compare/de-fi-vs-defade), [OKX](https://www.OKX.com/cs/learn/how-scam-detection-tools-protect-crypto)
- **Quick Intel:** 63-chain scanner + API; free tier gives only yes/no flags, **detail is paywalled**, and its headline scam estimate is a proprietary "ShadowShield AI" percentage. Per-scan API pricing ($0.03/scan via x402) shows the market direction: safety data as a paid metered commodity. — [tiorai.com](https://tiorai.com/tools/quick-intel/), [alphio.ai](https://alphio.ai/de/skills/quickintel-scan)

---

## 2. Feature comparison table

| Capability | SolRadar | RugCheck | Solsniffer | DexScreener | GeckoTerminal | Birdeye | Photon/BullX | SolanaTracker | De.Fi / TokenSniffer |
|---|---|---|---|---|---|---|---|---|---|
| New-token discovery feed | ✅ core | ❌ paste address | ❌ paste address | ✅ raw firehose | ✅ new pools | ✅ new listings | ✅ Memescope | ✅ core | ❌ paste address |
| Feed ranked by risk | ✅ | — | — | ❌ (trending is partly paid) | ❌ | partial | ❌ | partial | — |
| Risk score | ✅ 0–100 | ✅ raw + normalised | ✅ Snifscore | ❌ | ❌ | ✅ tiered | ❌ badge only | ✅ 0–10 | ✅ |
| **Score formula published** | ✅ **fully open** | ❌ weights hidden | ❌ proprietary | n/a | n/a | ❌ | n/a | ❌ | partial (TokenSniffer thresholds; moderator override) |
| Designed for <24h-old tokens | ✅ only that | partial | partial | partial | partial | partial | partial | ✅ | ❌ |
| Beginner/plain-language UX | ✅ core | ❌ analyst report | partial | ❌ | partial | ❌ pro | ❌ pro | ❌ trader | partial |
| Free, no account, no wallet | ✅ | ✅ | ✅ web | ✅ | ✅ | partial | ❌ fund wallet | ❌ free = delayed | ✅ / ✅ |
| Runs with zero backend cost | ✅ static | ❌ own infra | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Solana-native | ✅ | ✅ | ✅ | ❌ 60+ chains | ❌ 200+ nets | ✅-born | ✅/partial | ✅ | ❌ multi-chain |

---

## 3. The gaps nobody owns

1. **Every score is a black box.** Solsniffer says so in plain words; RugCheck hides its weights; Birdeye and SolanaTracker publish nothing; even TokenSniffer's published thresholds can be overridden by a moderator flag. A beginner cannot answer the simplest question: *"Why is this token scored 72?"* — and cannot reproduce any score independently.
2. **Scanners are reactive; radars are dumb.** RugCheck/Solsniffer/De.Fi wait for you to paste an address. DexScreener/GeckoTerminal show everything and judge nothing. The two products that merge discovery + risk (SolanaTracker, Birdeye) paywall or delay exactly the data that matters in a token's first hour.
3. **Discovery rankings can be bought.** DexScreener boosts multiply trending scores; paid profiles rank higher. The feed a beginner trusts most is partly an ad product.
4. **Built for traders, priced for pros.** Photon/BullX want a funded hot wallet and 1% of every trade; Birdeye Peak is $799/mo; SolanaTracker premium ~$69/mo. The person most likely to be rugged — a first-time retail user with $50 — is nobody's target user.
5. **No early-window specialisation.** Incumbent checks were designed for established tokens (LP lock duration, vesting, audits). For a token that is 9 minutes old, the decisive signals are different: age itself, liquidity depth vs. FDV, buy/sell and unique-buyer structure, holder concentration *right now*, whether mint/freeze authority survived launch. Nobody's headline product is "the first 24 hours, only."
6. **Safety is being turned into a metered API commodity** (Quick Intel per-scan pricing, Solsniffer/Birdeye paid APIs) — which means the explanation layer for retail will keep shrinking behind paywalls.

---

## 4. SolRadar differentiation — the jury pitch (Bahasa)

1. **"Glass-box scoring" — skor yang bisa diaudit siapa pun.** Semua kompetitor menyembunyikan rumusnya; SolRadar menerbitkan faktor, bobot, dan ambangnya, dan setiap skor di UI bisa di-klik menjadi rincian per-faktor. Ini bukan klaim pemasaran: karena web-nya statis, rumus yang sama berjalan di browser juri — *view-source adalah audit kami*. (Kriteria: execution + trust.)
2. **Radar dulu, bukan scanner.** Kompetitor menunggu alamat ditempel; SolRadar membalik alurnya — feed token <24 jam yang *sudah diurutkan berdasarkan risiko*, jadi pengguna dilindungi sebelum mereka tahu token itu ada. (Usefulness.)
3. **Spesialis jendela <24 jam.** Dengan base rate ~98% token pump.fun gagal dan 79% mati di hari pertama, sinyal yang menentukan memang sinyal menit-pertama: umur pool, kedalaman likuiditas vs FDV, rasio buy/sell, unique buyers, konsentrasi holder, status mint/freeze authority. Kami tidak meniru checklist token mapan. (Usefulness + Solana integration.)
4. **Zero-cost, zero-backend, zero-wallet.** Satu halaman statis di atas API publik gratis (GeckoTerminal/DexScreener) — biaya operasional ~$0, tidak ada server yang bisa diretas, tidak ada API key yang bocor, tidak ada wallet yang harus dihubungkan. Di pasar yang menjual skor per-scan ($0.03/scan, API €50–$2.300/bln), ini posisi yang radikal dan berkelanjutan untuk proyek komunitas. (Execution.)
5. **Bahasa manusia untuk ritel pemula.** Bukan "freeze authority enabled" melainkan "the creator can still freeze your wallet — you may be unable to sell." Satu vonis per token dalam hitungan detik, rincian tersedia bila diminta — kebalikan dari laporan analis RugCheck dan kepadatan terminal Photon. (Design.)
6. **Tidak ada konflik kepentingan.** Kami tidak menjual boost, tidak mengambil 1% dari trade, tidak mengeksekusi order — jadi peringkat kami tidak bisa dibeli dan skor kami tidak pernah bertabrakan dengan insentif membuat pengguna bertransaksi. Bandingkan: trending DexScreener dipengaruhi pembayaran proyek. (Trust — sudut yang jarang dimiliki kompetitor mana pun.)
7. **Dibangun di atas infrastruktur ekosistem Solana yang terbuka.** Data pool Solana real-time dari API publik CoinGecko/GeckoTerminal + DexScreener, tautan verifikasi ke explorer Solana — menunjukkan integrasi ekosistem tanpa mengunci diri ke vendor data berbayar. (Solana integration.)

**Titik terkuat untuk diucapkan pertama:** #1 + #3 — *"the only new-token radar whose risk score you can fully audit, specialised for the first 24 hours of a token's life."*

---

## 5. Tagline & pitch (English)

**Tagline:** **"SolRadar — Every new Solana token, scored in the open."**

**Pitch (2 sentences):**
> Around 42,000 tokens launch on Solana every day and almost all of them die or rug within 24 hours — yet every existing safety score is a black box built for pro traders. SolRadar is a free, wallet-free radar that ranks tokens under 24 hours old with a fully transparent risk score — every factor and weight published, every score explainable in one click — so a first-time retail user can judge a brand-new token in seconds.

---

## 6. Honest weaknesses — and how to answer the jury

| Kelemahan jujur | Jawaban untuk juri |
|---|---|
| **Data kami dari API pihak ketiga (GeckoTerminal cache ±1 menit, rate-limit rendah).** Bukan data mentah on-chain sendiri seperti RugCheck. | "That is a deliberate v1 trade-off: zero infrastructure cost and instant deployability. The scoring layer is data-source-agnostic — the same open formula can sit on a direct Solana RPC/`logsSubscribe` stream next, and the roadmap names exactly that step." |
| **Skor kami belum divalidasi terhadap dataset rug historis**; bobot saat ini berbasis heuristik literatur (ambang konsentrasi 5%, pola LP, dsb.). | "Correct — v1 weights are documented heuristics, published precisely so they can be challenged. Because the formula is open, anyone can backtest it against labelled rug datasets (e.g. published pump.fun studies); black-box competitors can't be backtested by outsiders at all." |
| **Kami tidak (belum) mendeteksi insider/bundler networks** sekelas RugCheck. | "Holder-concentration and buyer-structure factors catch part of that surface in the <24h window. Insider-graph analysis is the top roadmap item — and notably, it needs the on-chain data upgrade above, which is already our stated next step." |
| **Web statis = tidak ada alerting, akun, atau watchlist server-side.** | "For the target user — a beginner checking a token *now* — instant, no-signup access beats accounts. Alerts are a client-side/Telegram-bot extension that doesn't change the core." |
| **"Kenapa bukan sekadar fitur di atas DexScreener?"** | "Because their ranking is partly paid and their business is visibility for token teams. A safety ranking that can be bought is a contradiction; independence is the product." |
| **Risiko disalahgunakan sebagai sinyal beli ("skor rendah = aman").** | "SolRadar never labels a token 'safe' — the score is a *risk* score with the failure base rate shown next to it (~98% of launches fail). The design goal is informed refusal, not picks." |

---

## 7. Sources

- RugCheck review & checks — https://solanacompass.com/projects/rugcheck ; score mechanics & LP weight — https://stakepoint.io/blog/rugcheck-explained-locked-supply-solana-token-score
- Solsniffer & proprietary Snifscore — https://solanacompass.com/projects/solsniffer ; scanner comparison — https://madeonsol.com/blog/best-solana-token-scanners-rugcheck-solsniffer-defi
- DexScreener trending/boost economics — https://solanacompass.com/projects/dex-screener ; https://blog.web3wagmi.com/dex-screener-guide ; https://flexe.io/blog/dex-screener-tools/
- GeckoTerminal review & API limits — https://dexsheet.com/geckoterminal/ ; https://fincodelabs.com/en/blog/new-token-launch-tracking-api
- Birdeye products & API pricing — https://solanacompass.com/projects/birdeye ; https://skillmd.com/skills/jadegate/birdeye-api
- Photon vs BullX safety layers & fees — https://www.tierzero.dev/blog/photon-vs-bullx-solana-trading-terminal-comparison ; https://polymart.app/crypto/bullx ; https://memefees.com/reviews/photon
- SolanaTracker features & pricing — https://madeonsol.com/tools/solana-tracker ; https://www.solanatracker.io/blog/new-crypto-coins
- Pump.fun launch/failure statistics — https://memetools.fun/guides/memecoin-statistics ; https://ankhlabs.co/articles/pump.fun-token-launches ; https://cryptring.com/learn/how-many-solana-tokens-launch-per-day
- TokenSniffer thresholds & moderator override; Quick Intel locker lists — https://wiki.bitsy.services/wiki/economics/defi/token-false-alarms/liquidity-and-holders/
- Quick Intel tiers & ShadowShield AI — https://tiorai.com/tools/quick-intel/
- De.Fi strengths/limits — https://madeonsol.com/compare/de-fi-vs-defade
