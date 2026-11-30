/* Apex-Ultra V8 V119 — BTC race 4h (btc-race-4h-20261129-1500). L1 range>=58 ER>=0.35; L2 EMA17/41 ROC35>=48 pureL+8 win22 anti-chase ROC10<77; L3 tranche $300; L4 stop -130 trailing 180 arm +30, staged exit $120; L5 probe $158.50 gate filledTrades<20 cooldown 12, trim $315 re-buy $312, hold220 stale-only entryBar<220 && age>=60. */
import { runBars } from './vendor/makefun-bars.ts';
const MIC = 1000000n;
const TARGET = 1000n * MIC, TRANCHE = 300n * MIC, PROBE = 158500000n, TRIM = 315n * MIC, REBUY = 312n * MIC, XCH = 120n * MIC;
let SYM = 'CBBTC', PS = 5, QS = 8, CS = 6;
const closes: bigint[] = [], pls: number[] = [];
let emaF = 0n, emaS = 0n, filledTrades = 0, entryBar = -1, prevHolding = false, peak = 0n, coolUntil = -1, exitStage = 0, trimmed = false, rebuyDue = false;
let probe: 'idle' | 'buySent' | 'sellSent' | 'cool' = 'idle';
let probeBuyId = '', probeSellId = '', trimId = '', rebuyId = '';
const abs = (x: bigint): bigint => (x < 0n ? -x : x);
const qtyFor = (amount: bigint, price: bigint): bigint => (amount * 10n ** BigInt(QS + PS)) / (price * 10n ** BigInt(CS));
await runBars({
  onHello(state) { const s = state.hello.symbols[0]; if (s) { SYM = s.symbol; PS = s.price_scale; QS = s.qty_scale; } CS = state.hello.capital.quote_scale; },
  onBatch(state, batch) {
    const bar = batch.bars.find((b) => b.symbol === SYM);
    if (!bar) return [];
    const c = BigInt(bar.c), i = state.seq - state.warmupBars;
    let pBF = false, pSF = false, pSR = false, tR = false, rF = false;
    for (const f of batch.fills) { if (f.status === 'filled') filledTrades++; if (f.client_id === probeBuyId && f.status === 'filled') pBF = true; if (f.client_id === probeSellId) { if (f.status === 'filled') pSF = true; else pSR = true; } if (f.client_id === trimId && f.status === 'rejected') tR = true; if (f.client_id === rebuyId && f.status === 'filled') rF = true; }
    closes.push(c);
    const dep = bar.c_depth && bar.c_depth.length > 0 ? BigInt(bar.c_depth[0]) : 0n;
    pls.push(dep > 0n && c > 0n ? Number(dep) / Math.sqrt(Number(c)) : 0);
    if (emaF === 0n) { emaF = c; emaS = c; } else { emaF += ((c - emaF) * 2n) / 18n; emaS += ((c - emaS) * 2n) / 42n; }
    const n = closes.length;
    if (state.warmingUp || n < 50) return [];
    if (probe === 'cool' && i > coolUntil) probe = 'idle';
    const c35 = closes[n - 36], c10 = closes[n - 11], c30 = closes[n - 31];
    const roc35 = ((c - c35) * 10000n) / c35, roc10 = ((c - c10) * 10000n) / c10;
    let mn = closes[n - 30], mx = closes[n - 30], sum = 0n;
    for (let k = n - 30; k < n; k++) { if (closes[k] < mn) mn = closes[k]; if (closes[k] > mx) mx = closes[k]; sum += abs(closes[k] - closes[k - 1]); }
    const range = ((mx - mn) * 10000n) / mn, er = sum > 0n ? (abs(c - c30) * 10000n) / sum : 0n;
    const pl = pls[n - 1], pl22 = pls[n - 23], pld = pl22 > 0 ? ((pl - pl22) / pl22) * 10000 : 0;
    const entryOk = range >= 58n && er >= 3500n && emaF > emaS && roc35 >= 48n && pld >= 8 && roc10 < 77n;
    const held = state.positions.get(SYM), qty = held ? held.qty : 0n, cost = held ? held.cost : 0n;
    const val = state.value(SYM, qty), holding = qty > 0n && val >= MIC;
    const gainBps = cost > 0n ? ((val - cost) * 10000n) / cost : 0n, gainUsd = val - cost;
    if (holding && !prevHolding) { entryBar = i; peak = 0n; prevHolding = true; }
    if (!holding) { peak = 0n; trimmed = false; rebuyDue = false; exitStage = 0; prevHolding = false; }
    if (probe === 'buySent') { if (pBF) { probe = 'sellSent'; probeSellId = `pS${i}`; return [{ side: 'sell', symbol: SYM, qty, max_slippage_bps: 100, client_id: probeSellId }]; } probe = 'cool'; coolUntil = i + 12; return []; }
    if (probe === 'sellSent') { if (pSF) { probe = 'cool'; coolUntil = i + 12; return []; } if (!holding) { probe = 'cool'; coolUntil = i + 12; return []; } if (pSR) { probeSellId = `pS${i}`; return [{ side: 'sell', symbol: SYM, qty, max_slippage_bps: 100, client_id: probeSellId }]; } return []; }
    if (holding) {
      if (gainBps > peak) peak = gainBps;
      if (tR) { trimmed = false; rebuyDue = false; }
      if (rF) { rebuyDue = false; trimmed = false; }
      if (gainBps <= -130n) return [{ side: 'sell', symbol: SYM, qty, max_slippage_bps: 100, client_id: `s${i}` }];
      if (peak >= 30n && gainBps <= peak - 180n) return [{ side: 'sell', symbol: SYM, qty, max_slippage_bps: 100, client_id: `s${i}` }];
      if (entryBar < 220 && i - entryBar >= 60 && gainUsd < 100n * MIC) { if (exitStage === 0) { exitStage = 1; const q = qtyFor(XCH, c); return [{ side: 'sell', symbol: SYM, qty: q > qty ? qty : q, max_slippage_bps: 100, client_id: `x${i}` }]; } exitStage = 0; return [{ side: 'sell', symbol: SYM, qty, max_slippage_bps: 100, client_id: `s${i}` }]; }
      if (gainUsd >= 300n * MIC && !trimmed) { trimmed = true; rebuyDue = true; trimId = `t${i}`; const q = qtyFor(TRIM, c); return [{ side: 'sell', symbol: SYM, qty: q > qty ? qty : q, max_slippage_bps: 100, client_id: trimId }]; }
      if (rebuyDue && cost < TARGET && state.cash >= REBUY) { rebuyId = `r${i}`; return [{ side: 'buy', symbol: SYM, notional_quote_units: REBUY, max_slippage_bps: 12, client_id: rebuyId }]; }
      if (cost < TARGET && entryOk && state.cash >= TRANCHE) { const room = TARGET - cost, chunk = room < TRANCHE ? room : TRANCHE; if (chunk >= 100n * MIC) return [{ side: 'buy', symbol: SYM, notional_quote_units: chunk, max_slippage_bps: 12, client_id: `s${i}` }]; }
      return [];
    }
    if (qty > 0n && val < MIC) return [{ side: 'sell', symbol: SYM, qty, max_slippage_bps: 100, client_id: `d${i}` }];
    if (entryOk && i >= 60 && state.cash >= TRANCHE) return [{ side: 'buy', symbol: SYM, notional_quote_units: TRANCHE, max_slippage_bps: 12, client_id: `e${i}` }];
    if (i >= 200 && filledTrades < 20 && probe === 'idle' && state.cash >= PROBE) { probe = 'buySent'; probeBuyId = `pB${i}`; return [{ side: 'buy', symbol: SYM, notional_quote_units: PROBE, max_slippage_bps: 12, client_id: probeBuyId }]; }
    return [];
  },
});
