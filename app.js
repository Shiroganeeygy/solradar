// SolRadar — app logic: fetch, cache, render, filters, watchlist, detail panel.
import {
  parsePoolsResponse,
  buildIconMap,
  computeRisk,
  isEarlySignal,
} from "./lib/scoring.js";
import { loadWatchlist, saveWatchlist } from "./lib/storage.js";

const GT_PAGES = [1, 2, 3];
const CACHE_MS = 60_000;
const REFRESH_MS = 60_000;
const FETCH_TIMEOUT_MS = 15_000;
const LS_KEY = "solradar.watchlist.v1";

// Accessing localStorage itself can throw (blocked cookies / private mode).
const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
})();

const $ = (id) => document.getElementById(id);
const state = {
  tokens: [], // parsed + { risk, signal }
  icons: new Map(),
  cacheAt: 0,
  selected: null, // poolAddress
  watchlist: loadWatchlist(storage, LS_KEY),
  loading: false,
};

// ---------- formatting ----------
const fmtUsd = (v) => {
  if (!Number.isFinite(v) || v === 0) return "$0";
  if (v >= 1) return "$" + v.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return "$" + v.toPrecision(3);
};
const fmtCompact = (v) => {
  if (!Number.isFinite(v)) return "—";
  if (v >= 1e6) return "$" + (v / 1e6).toFixed(2) + "M";
  if (v >= 1e3) return "$" + (v / 1e3).toFixed(1) + "K";
  return "$" + v.toFixed(0);
};
const fmtAge = (h) => {
  if (!Number.isFinite(h)) return "—";
  if (h < 1) return Math.max(1, Math.round(h * 60)) + "m";
  if (h < 24) return h.toFixed(1) + "h";
  return (h / 24).toFixed(1) + "d";
};
const fmtPct = (v) => {
  const cls = v > 0 ? "pos" : v < 0 ? "neg" : "";
  const txt = (v > 0 ? "+" : "") + v.toFixed(1) + "%";
  return `<span class="${cls}">${txt}</span>`;
};
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
const shortMint = (m) => (m && m.length > 10 ? m.slice(0, 4) + "…" + m.slice(-4) : m || "");

// ---------- data ----------
async function fetchJson(url) {
  // Hard timeout: a hung request must never wedge the refresh loop forever.
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers: { Accept: "application/json" }, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function load(force = false) {
  if (state.loading) return;
  if (!force && Date.now() - state.cacheAt < CACHE_MS && state.tokens.length) return;
  state.loading = true;
  const status = $("status");
  status.className = "status";
  status.textContent = "Loading latest Solana pools…";
  try {
    const [pages, profiles] = await Promise.all([
      Promise.all(
        GT_PAGES.map((p) =>
          fetchJson(`https://api.geckoterminal.com/api/v2/networks/solana/new_pools?page=${p}`)
            .catch(() => null),
        ),
      ),
      fetchJson("https://api.dexscreener.com/token-profiles/latest/v1").catch(() => null),
    ]);
    if (profiles) state.icons = buildIconMap(profiles);
    const pagesOk = pages.filter(Boolean).length;
    if (pagesOk === 0) {
      // Total failure (offline / 429 / 5xx on every page): NEVER wipe the
      // table — keep serving the previous data, clearly labelled as stale.
      status.className = "status error";
      if (state.tokens.length) {
        const at = new Date(state.cacheAt).toLocaleTimeString("en-GB");
        status.textContent = `⚠ Live data unreachable (network or API rate limit) — showing STALE data from ${at}. Retrying automatically.`;
        renderStats();
        render();
      } else {
        status.textContent =
          "Could not load data (network or API rate limit). Retrying automatically — or use Refresh.";
      }
      return;
    }
    const now = Date.now();
    const byPool = new Map();
    for (const page of pages) {
      if (!page) continue;
      for (const t of parsePoolsResponse(page, now)) {
        if (t.poolAddress && !byPool.has(t.poolAddress)) byPool.set(t.poolAddress, t);
      }
    }
    state.tokens = [...byPool.values()].map((t) => {
      t.icon = state.icons.get(t.mint) || null;
      const risk = computeRisk(t);
      return { ...t, risk, signal: isEarlySignal(t, risk.score) };
    });
    state.tokens.sort((a, b) => a.ageHours - b.ageHours);
    state.cacheAt = Date.now();
    const partial = pagesOk < GT_PAGES.length ? " · partial data (some API pages failed)" : "";
    status.textContent = `Live · ${state.tokens.length} pools from GeckoTerminal · refreshes every 60s${partial}`;
    renderStats();
    render();
    if (state.selected) {
      // If the open token rotated out of the feed, close its stale panel.
      if (state.tokens.some((t) => t.poolAddress === state.selected)) {
        renderDetail(state.selected);
      } else {
        state.selected = null;
        $("detail").classList.add("hidden");
      }
    }
  } catch (err) {
    status.className = "status error";
    status.textContent =
      "Could not load data (network or API rate limit). Showing last data if available — use Refresh to retry.";
    console.error(err);
  } finally {
    state.loading = false;
  }
}

// ---------- rendering ----------
function renderStats() {
  const scores = state.tokens.map((t) => t.risk.score).sort((a, b) => a - b);
  const median = scores.length ? scores[Math.floor(scores.length / 2)] : 0;
  $("stat-scanned").textContent = state.tokens.length;
  $("stat-median").textContent = scores.length ? median : "—";
  $("stat-signals").textContent = state.tokens.filter((t) => t.signal).length;
  $("stat-updated").textContent = new Date(state.cacheAt).toLocaleTimeString("en-GB");
}

function filtered() {
  const q = $("f-search").value.trim().toLowerCase();
  const maxAge = parseFloat($("f-age").value);
  const minLiq = parseFloat($("f-liq").value);
  const maxRisk = parseFloat($("f-risk").value);
  const sigOnly = $("f-signal").checked;
  const watchOnly = $("f-watch").checked;
  return state.tokens.filter((t) => {
    if (q && !t.name.toLowerCase().includes(q) && !t.mint.toLowerCase().includes(q)) return false;
    if (Number.isFinite(maxAge) && t.ageHours > maxAge) return false;
    if (Number.isFinite(minLiq) && t.reserveUsd < minLiq) return false;
    if (Number.isFinite(maxRisk) && t.risk.score > maxRisk) return false;
    if (sigOnly && !t.signal) return false;
    if (watchOnly && !state.watchlist.has(t.mint)) return false;
    return true;
  });
}

function render() {
  const rows = filtered();
  $("row-count").textContent = `${rows.length} / ${state.tokens.length} tokens`;
  $("rows").innerHTML = rows
    .map((t) => {
      const badgeCls = t.risk.label.toLowerCase();
      const icon = t.icon
        ? `<img src="${esc(t.icon)}" alt="" loading="lazy" onerror="this.remove()" />`
        : `<span class="fallback">${esc(t.name.slice(0, 1).toUpperCase())}</span>`;
      const star = state.watchlist.has(t.mint) ? "★" : "☆";
      const starCls = state.watchlist.has(t.mint) ? "star on" : "star";
      return `<tr data-pool="${esc(t.poolAddress)}" class="${state.selected === t.poolAddress ? "selected" : ""}">
        <td class="${starCls}" data-star="${esc(t.mint)}">${star}</td>
        <td><div class="token-cell">${icon}<div>
          <div class="token-name">${esc(t.name)}</div>
          <div class="token-mint">${esc(shortMint(t.mint))}</div>
        </div></div></td>
        <td class="num">${fmtAge(t.ageHours)}</td>
        <td class="num">${fmtUsd(t.priceUsd)}</td>
        <td class="num">${fmtCompact(t.reserveUsd)}</td>
        <td class="num">${fmtCompact(t.volumeH1)}</td>
        <td class="num"><span class="pos">${t.buys}</span> / <span class="neg">${t.sells}</span></td>
        <td class="num">${fmtCompact(t.fdvUsd)}</td>
        <td class="num">${fmtPct(t.priceChangeH1)}</td>
        <td class="num"><span class="badge ${badgeCls}">${t.risk.score} · ${t.risk.label}</span></td>
        <td>${t.signal ? '<span class="signal">⚡ EARLY</span>' : '<span class="signal none">—</span>'}</td>
      </tr>`;
    })
    .join("");
}

function barColor(sub) {
  if (sub < 30) return "var(--green)";
  if (sub < 55) return "var(--yellow)";
  if (sub < 80) return "var(--orange)";
  return "var(--red)";
}

function renderDetail(poolAddress) {
  const t = state.tokens.find((x) => x.poolAddress === poolAddress);
  if (!t) return;
  state.selected = poolAddress;
  $("detail").classList.remove("hidden");
  $("d-title").textContent = t.name;
  const badgeCls = t.risk.label.toLowerCase();
  const factors = t.risk.factors
    .map(
      (f) => `<div class="factor">
        <div class="f-head"><span>${esc(f.label)}</span>
        <span class="w">w ${(f.weight * 100).toFixed(0)}% · ${f.subScore.toFixed(0)}/100</span></div>
        <div class="bar"><div style="width:${f.subScore.toFixed(0)}%;background:${barColor(f.subScore)}"></div></div>
      </div>`,
    )
    .join("");
  $("d-body").innerHTML = `
    <div class="big-score">
      <span class="n">${t.risk.score}</span>
      <span class="badge ${badgeCls}">${t.risk.label} risk</span>
      ${t.signal ? '<span class="signal">⚡ EARLY SIGNAL</span>' : ""}
    </div>
    ${factors}
    <div class="kv"><span>Mint</span><strong>${esc(shortMint(t.mint))}</strong></div>
    <div class="kv"><span>Pool age</span><strong>${fmtAge(t.ageHours)}</strong></div>
    <div class="kv"><span>Price</span><strong>${fmtUsd(t.priceUsd)}</strong></div>
    <div class="kv"><span>Liquidity</span><strong>${fmtCompact(t.reserveUsd)}</strong></div>
    <div class="kv"><span>Volume 1h / 24h</span><strong>${fmtCompact(t.volumeH1)} / ${fmtCompact(t.volumeH24)}</strong></div>
    <div class="kv"><span>Buys / Sells 1h</span><strong>${t.buys} / ${t.sells}</strong></div>
    <div class="kv"><span>Unique buyers 1h</span><strong>${t.buyers}</strong></div>
    <div class="kv"><span>FDV</span><strong>${fmtCompact(t.fdvUsd)}</strong></div>
    <div class="kv"><span>Price Δ 1h / 24h</span><strong>${t.priceChangeH1.toFixed(1)}% / ${t.priceChangeH24.toFixed(1)}%</strong></div>
    <div class="links">
      <a href="https://dexscreener.com/solana/${esc(t.poolAddress)}" target="_blank" rel="noopener">DexScreener ↗</a>
      <a href="https://solscan.io/token/${esc(t.mint)}" target="_blank" rel="noopener">Solscan ↗</a>
      <a href="https://www.geckoterminal.com/solana/pools/${esc(t.poolAddress)}" target="_blank" rel="noopener">GeckoTerminal ↗</a>
    </div>`;
  document.querySelectorAll("#rows tr").forEach((tr) =>
    tr.classList.toggle("selected", tr.dataset.pool === poolAddress),
  );
}

// ---------- events ----------
$("rows").addEventListener("click", (e) => {
  const starCell = e.target.closest("[data-star]");
  if (starCell) {
    const mint = starCell.dataset.star;
    if (state.watchlist.has(mint)) state.watchlist.delete(mint);
    else state.watchlist.add(mint);
    saveWatchlist(storage, LS_KEY, state.watchlist); // never throws (quota/blocked)
    render();
    return;
  }
  const tr = e.target.closest("tr[data-pool]");
  if (tr) renderDetail(tr.dataset.pool);
});
$("d-close").addEventListener("click", () => {
  state.selected = null;
  $("detail").classList.add("hidden");
  document.querySelectorAll("#rows tr").forEach((tr) => tr.classList.remove("selected"));
});
for (const id of ["f-search", "f-age", "f-liq", "f-risk", "f-signal", "f-watch"]) {
  $(id).addEventListener("input", render);
  $(id).addEventListener("change", render);
}
$("btn-refresh").addEventListener("click", () => load(true));

// ---------- boot ----------
load(true);
setInterval(() => load(true), REFRESH_MS);
