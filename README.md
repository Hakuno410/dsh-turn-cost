# dsh-turn-cost

The DeepSeek app's 「本轮消耗额度」 panel, ported to [DeepSeek Harness](https://github.com/deepseek-ai) — one line under every completed turn, expanding into the exact token/cost breakdown.

[中文说明](#中文说明)

![A cost chip under a turn, expanded into the three-row breakdown with a context bar](docs/preview.svg)

## What it does

Under each completed turn in the chat:

```
⊙ 13.5k tokens · about ¥0.0216
```

Click it and you get the same three-way ledger the official app shows:

```
This turn                            deepseek-chat   free
Input · cache hit     185,000        ¥0.02/M      ¥0.0037
Input · cache miss     12,000        ¥1/M         ¥0.0120
Output                  1,470        ¥4/M         ¥0.0059
──────────────────────────────────────────────────────────
Total                 198,470                     ¥0.0216

▓▓▓░░░░░░░░░░░░░░
Context used through this turn: 23.4% (240k / 1,000k)
Session so far · 2.1M tokens · ¥3.24
```

Two deliberate differences from the phone app:

- **It never opens by itself.** A popup after every turn is noise while you are working; the line is always there, the detail is one click away.
- **It does not claim to be free.** The badge is there, but the footnote says the figure is an estimate at official list prices and your invoice may differ.

## Install

```text
Plugins → Add plugin → /path/to/dsh-turn-cost
```

Or from git:

```powershell
git clone https://github.com/<you>/dsh-turn-cost
# then Plugins → Add plugin → pick the cloned folder
```

Reload the app window once after installing: the Client half loads with the page.

## Where the numbers come from

No Host half, no requests — everything is already published by the Chat view:

| Shown | Source |
| --- | --- |
| This turn's three buckets | `turn.data.get('turn-tail').tokenUsage` — provider-reported accounting |
| Context occupancy | the `contextPressure` projection (`projectedTokens` / `contextWindow`) |
| Session total | the `tokenUsage` projection |

So these are **measured** tokens from the provider, not a character-count guess.

## Prices

Defaults are DeepSeek's official **off-peak** list prices, matching the app panel:

| Bucket | Price |
| --- | --- |
| Input · cache hit | ¥0.02 / 1M tokens |
| Input · cache miss | ¥1 / 1M tokens |
| Input · cache write | ¥1 / 1M tokens |
| Output | ¥4 / 1M tokens |

Change them at the top of `client.js` (`PRICES`) and reload the page.

## Limits

- **No usage, no panel.** If the route does not report usage, that turn shows nothing rather than a guess.
- The cache buckets appear only when the provider reports them; a missing bucket counts as zero.
- The context bar needs a reported context window; without one, only the used figure is shown.
- Amounts are an **estimate at official prices**. Your relay or account is very likely billed differently.
- Only completed turns have the line; the running turn does not.

## Layout

| Path | Role |
| --- | --- |
| `client.js` | Everything: the chip, the panel, the price table, the locale copy |
| `index.js` | Empty Host half, required by the bundle shape |
| `cordis.patch.yml` | Bundle patch inserting the `turn-cost` row |
| `locale/` | Plugin Manager title, description and detail document |

## License

MIT

---

## 中文说明

照搬 DeepSeek App 2.10.0 灰度上线的「本轮消耗额度」面板，搬到 DSH 里。

### 长什么样

每个**已完成**的轮次下面一行小字：

```
⊙ 13.5k tokens · 约 ¥0.0216
```

点开就是官方面板的同款结构：三行明细（缓存命中 / 未命中 / 输出，各带用量、单价、折合金额）、合计、上下文占用进度条、本会话累计，以及一句单价口径说明。

两个刻意的改动：

1. **不自动弹**。编码环境里每轮弹窗太吵，改成常驻一行、想看再点。
2. **不写「免费」当结论**，只留徽标 + 底部注明「按官方空闲时段单价估算，实际扣费以你的账单为准」。

### 数据从哪来

纯前端，没有 host 服务、不发请求：

| 显示项 | 来源 |
| --- | --- |
| 本轮三项 tokens | `turn.data.get('turn-tail').tokenUsage`（provider 回传的精确计量） |
| 上下文占用 | `contextPressure` 投影 |
| 本会话累计 | `tokenUsage` 投影 |

所以显示的是**真实回传**的用量，不是拿字数估的。

### 单价

默认 DeepSeek 官方空闲时段价：命中 ¥0.02、未命中 ¥1、写入 ¥1、输出 ¥4（每百万 tokens）。要改就编辑 `client.js` 顶部的 `PRICES`，存盘刷新即可。

### 限制

中转不返回 usage 就没有面板（不会瞎猜）；缓存桶只有 provider 明确回报时才有；没有 context window 就只显示已用 tokens；金额是按官方价估算的参考值。
