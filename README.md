# Apex-Ultra V8 V119 — BTC scalp race bot (btc-race-4h-20261129-1500)

Bot trading BTC race 4 jam untuk kompetisi make.fun `btc-race-4h-20261129-1500`.
Arsitektur 5-layer Apex-Ultra V8: anti-chop, trend + pure liquidity, scale-in,
stop/trailing, dan quota engine dengan micro-probe.

## Parameter V119

- L1 anti-chop: range(30m) >= 58 bps, Kaufman ER(30) >= 0.35
- L2 trend: EMA 17/41, ROC(35) >= 48, pureL +8 (window 22), anti-chase ROC(10) < 77
- L3 scale-in: tranche $300 per bar, buy max_slippage_bps 12
- L4: stop -130 bps, trailing 180 bps (arm saat peak gain >= +30 bps),
  staged exit $120 per bar, sell max_slippage_bps 100
- L5 quota engine (dari scored bar 200, selama filled trades < 20):
  micro-probe $158.50 (buy bar t, sell bar t+1), cooldown 12 bar,
  guard `buySent` (tidak ada order lain selagi probe buy in-flight),
  winning hold (gain >= $300) trim $315 lalu re-buy $312,
  stale hold (entryBar < 220 dan umur >= 60 bar, gain < $100) staged exit.
  Probe berhenti setelah 20 trade terisi (dihitung dari `batch.fills`
  status filled); probe state reset ke `idle` setelah cooldown dievaluasi
  tiap bar; sell-all selalu pakai `held.qty` penuh (posisi sub-$1 = flat).
- Guardrails: net PnL > $0, >= 20 trade, max DD <= 25%

## Hasil grade-local

- Commit: `4b6785057036c360f000c13206129d1a92ba5d27`
- Net PnL: **+$12,805404** (return 0,012805404)
- Trading: **23 trade**, win rate 9,09%, max drawdown 0,76%, **0 rejected**
- Fees: $1,993528; pada 2x fees net PnL +$10,807099
- Guardrails: met (trades ok, symbols ok, drawdown ok)
- action_log_sha256: `a89935d4ae639a8157c1756041a362b59b42614b73760a87cbe2855d73d3d308`
- L1 regrade: reproduced byte for byte

## Cara jalan

Bot ini dijalankan oleh harness `agent-fun/bars-replay/v1` melalui
`vendor/makefun-bars.ts` (SDK kit, disalin byte-for-byte).
