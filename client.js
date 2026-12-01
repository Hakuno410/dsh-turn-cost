/**
 * dsh-turn-cost — client half.
 *
 * A faithful port of the DeepSeek app's "本轮消耗额度" panel, placed where it
 * belongs in a coding harness: one compact line under every completed turn,
 * expanding into the same three-way breakdown (cache-hit input / cache-miss
 * input / output), each with its unit price and estimated amount, plus the
 * context-occupancy line at the bottom.
 *
 * Everything is read from what the Chat view already publishes:
 *   - `turn.data.get('turn-tail').tokenUsage` → the Turn's exact provider usage
 *   - the `contextPressure` projection          → prompt size vs capacity
 *   - the `tokenUsage` projection               → session-wide totals
 *
 * No Host half, no extra requests.
 */
window.__ModuleLoader__.load({
  id: 'dsh-turn-cost',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NAMESPACE = 'plugin.turn-cost'
    const STYLE_ID = 'dsh-turn-cost-style'
    const SLOT = 'conversation.chat.turnTail'

    /** CNY per million tokens, DeepSeek official off-peak list prices. */
    const PRICES = {
      cacheHit: 0.02,
      cacheMiss: 1,
      output: 4,
      /** Prompt caching writes are billed at the miss price by providers that charge them. */
      cacheWrite: 1,
    }

    const messages = {
      zh: {
        label: '本轮消耗',
        chip: '本轮 {total} tokens · 约 {amount}',
        title: '本轮消耗',
        rowHit: '输入 · 缓存命中',
        rowMiss: '输入 · 缓存未命中',
        rowWrite: '输入 · 缓存写入',
        rowOutput: '输出',
        total: '合计',
        free: '免费',
        session: '本会话累计',
        context: '截止到本轮，上下文已占用 {percent}%（{used} / {capacity}）',
        contextNoCapacity: '截止到本轮，上下文已占用约 {used}',
        pricing: '按 DeepSeek 官方空闲时段单价估算：命中 ¥0.02、未命中 ¥1、输出 ¥4 / 百万 tokens。实际扣费以你的账单为准。',
        expand: '展开明细',
        collapse: '收起明细',
      },
      en: {
        label: 'Turn cost',
        chip: '{total} tokens this turn · about {amount}',
        title: 'This turn',
        rowHit: 'Input · cache hit',
        rowMiss: 'Input · cache miss',
        rowWrite: 'Input · cache write',
        rowOutput: 'Output',
        total: 'Total',
        free: 'free',
        session: 'Session so far',
        context: 'Context used through this turn: {percent}% ({used} / {capacity})',
        contextNoCapacity: 'Context used through this turn: about {used}',
        pricing: 'Estimated at DeepSeek official off-peak prices: hit ¥0.02, miss ¥1, output ¥4 per 1M tokens. Your actual bill may differ.',
        expand: 'Show breakdown',
        collapse: 'Hide breakdown',
      },
    }

    const CSS = [
      '.dsh-tc{',
      'margin:6px 0 2px;font-size:12px;line-height:1.5;',
      'color:var(--dsw-alias-label-tertiary,inherit);',
      'font-variant-numeric:tabular-nums;',
      '}',
      '.dsh-tc-chip{',
      'display:inline-flex;align-items:center;gap:6px;',
      'padding:2px 9px 2px 7px;border:0;border-radius:999px;',
      'background:transparent;color:inherit;cursor:pointer;font:inherit;',
      'transition:background .12s ease,color .12s ease;',
      '}',
      '.dsh-tc-chip:hover{',
      'background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14));',
      'color:var(--dsw-alias-label-secondary,inherit);',
      '}',
      '.dsh-tc-chip[aria-expanded="true"]{',
      'background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14));',
      'color:var(--dsw-alias-label-secondary,inherit);',
      '}',
      '.dsh-tc-coin{flex:none;opacity:.9}',
      '.dsh-tc-panel{',
      'margin-top:6px;padding:10px 12px;border-radius:10px;',
      'background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.06));',
      'border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.18));',
      'color:var(--dsw-alias-label-secondary,inherit);',
      'max-width:520px;',
      '}',
      '.dsh-tc-head{display:flex;align-items:baseline;gap:8px;margin-bottom:8px;flex-wrap:wrap}',
      '.dsh-tc-head-title{font-weight:600;color:var(--dsw-alias-label-primary,inherit)}',
      '.dsh-tc-route{font-size:11px;opacity:.75}',
      '.dsh-tc-free{',
      'font-size:11px;padding:0 6px;border-radius:6px;',
      'background:var(--dsw-alias-state-success-primary,rgba(52,199,89,.16));',
      'color:var(--dsw-alias-label-primary,inherit);',
      '}',
      '.dsh-tc-row{',
      'display:grid;grid-template-columns:1fr 96px 72px 84px;',
      'gap:8px;align-items:baseline;padding:2px 0;',
      '}',
      '.dsh-tc-row + .dsh-tc-row{border-top:1px dashed var(--dsw-alias-border-l2,rgba(127,127,127,.14))}',
      '.dsh-tc-num{text-align:right;color:var(--dsw-alias-label-primary,inherit)}',
      '.dsh-tc-unit{text-align:right;opacity:.7;font-size:11px}',
      '.dsh-tc-amount{text-align:right;color:var(--dsw-alias-label-primary,inherit)}',
      '.dsh-tc-total{',
      'display:grid;grid-template-columns:1fr 96px 72px 84px;gap:8px;',
      'margin-top:6px;padding-top:6px;',
      'border-top:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.2));',
      'font-weight:600;color:var(--dsw-alias-label-primary,inherit);',
      '}',
      '.dsh-tc-bar{',
      'position:relative;height:6px;border-radius:3px;margin:8px 0 4px;',
      'background:var(--dsw-alias-bg-layer-3,rgba(127,127,127,.2));overflow:hidden;',
      '}',
      '.dsh-tc-bar-fill{position:absolute;inset:0 auto 0 0;border-radius:3px;background:var(--dsw-alias-brand-primary,#4d6bfe)}',
      '.dsh-tc-note{font-size:11px;opacity:.65;margin-top:6px;line-height:1.45}',
      '.dsh-tc-session{font-size:11px;opacity:.75;margin-top:4px}',
    ].join('')

    function yuan(value) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
      if (value === 0) return '¥0'
      if (value < 0.0001) return '<¥0.0001'
      return `¥${value.toFixed(value < 1 ? 4 : 3)}`
    }

    function count(value) {
      return typeof value === 'number' && Number.isFinite(value) ? value : 0
    }

    function compact(value) {
      const n = count(value)
      if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`
      if (n >= 10_000) return `${(n / 1_000).toFixed(1)}k`
      if (n >= 1_000) return `${(n / 1_000).toFixed(2)}k`
      return String(n)
    }

    function exact(value) {
      return count(value).toLocaleString('en-US')
    }

    function priceOf(buckets) {
      const hit = count(buckets.cacheReadTokens)
      const miss = count(buckets.uncachedInputTokens)
      const write = count(buckets.cacheWriteTokens)
      const output = count(buckets.outputTokens)
      const amount =
        (hit / 1e6) * PRICES.cacheHit +
        (miss / 1e6) * PRICES.cacheMiss +
        (write / 1e6) * PRICES.cacheWrite +
        (output / 1e6) * PRICES.output
      return { hit, miss, write, output, amount }
    }

    function CoinGlyph() {
      return h(
        'svg',
        { className: 'dsh-tc-coin', width: 13, height: 13, viewBox: '0 0 16 16', 'aria-hidden': true, fill: 'none' },
        h('circle', { cx: 8, cy: 8, r: 6.3, stroke: 'currentColor', strokeWidth: 1.2 }),
        h('path', { d: 'M6.1 4.9 8 7.4l1.9-2.5M8 7.4v3.9M6.4 8.9h3.2M6.4 10.2h3.2', stroke: 'currentColor', strokeWidth: 1.1, strokeLinecap: 'round' }),
      )
    }

    function Row({ name, tokens, unit, amount }) {
      return h(
        'div',
        { className: 'dsh-tc-row' },
        h('span', null, name),
        h('span', { className: 'dsh-tc-num' }, exact(tokens)),
        h('span', { className: 'dsh-tc-unit' }, unit),
        h('span', { className: 'dsh-tc-amount' }, amount),
      )
    }

    function TurnCostTail(props) {
      const t = props.t
      const useProjection = props.useProjection
      const [open, setOpen] = React.useState(false)

      // Projections are hooks: always called, whatever the Turn carries.
      const pressure = typeof useProjection === 'function' ? useProjection('contextPressure') : undefined
      const sessionTotals = typeof useProjection === 'function' ? useProjection('tokenUsage') : undefined

      const store = props.turn && props.turn.data
      const tail = store && typeof store.get === 'function' ? store.get('turn-tail') : undefined
      const usage = tail && tail.tokenUsage
      if (!usage) return null

      const turn = priceOf(usage)
      const session = sessionTotals ? priceOf(sessionTotals) : null

      const used = pressure && (pressure.projectedTokens ?? pressure.pressureTokens)
      const capacity = pressure && pressure.contextWindow
      const percent = typeof used === 'number' && typeof capacity === 'number' && capacity > 0
        ? Math.min(100, Math.round((used / capacity) * 1000) / 10)
        : undefined

      const routes = Array.isArray(usage.routes) ? usage.routes : []
      const routeLabel = routes.length === 0 ? '' : routes.map((r) => r.model || r.provider).filter(Boolean).join(' · ')

      const chipLabel = t('chip', { total: compact(turn.hit + turn.miss + turn.write + turn.output), amount: yuan(turn.amount) })

      const rows = [
        { key: 'hit', name: t('rowHit'), tokens: turn.hit, unit: `¥${PRICES.cacheHit}/M`, amount: yuan((turn.hit / 1e6) * PRICES.cacheHit) },
        { key: 'miss', name: t('rowMiss'), tokens: turn.miss, unit: `¥${PRICES.cacheMiss}/M`, amount: yuan((turn.miss / 1e6) * PRICES.cacheMiss) },
      ]
      if (turn.write > 0) {
        rows.push({ key: 'write', name: t('rowWrite'), tokens: turn.write, unit: `¥${PRICES.cacheWrite}/M`, amount: yuan((turn.write / 1e6) * PRICES.cacheWrite) })
      }
      rows.push({ key: 'output', name: t('rowOutput'), tokens: turn.output, unit: `¥${PRICES.output}/M`, amount: yuan((turn.output / 1e6) * PRICES.output) })

      return h(
        'div',
        { className: 'dsh-tc', 'data-dsh-turn-cost': props.turn ? String(props.turn.turn) : '' },
        h(
          'button',
          {
            type: 'button',
            className: 'dsh-tc-chip',
            onClick: () => setOpen((value) => !value),
            'aria-expanded': open,
            title: open ? t('collapse') : t('expand'),
          },
          h(CoinGlyph, null),
          h('span', null, chipLabel),
        ),
        open
          ? h(
            'div',
            { className: 'dsh-tc-panel' },
            h(
              'div',
              { className: 'dsh-tc-head' },
              h('span', { className: 'dsh-tc-head-title' }, t('title')),
              routeLabel ? h('span', { className: 'dsh-tc-route' }, routeLabel) : null,
              h('span', { className: 'dsh-tc-free' }, t('free')),
            ),
            rows.map((row) => h(Row, { key: row.key, name: row.name, tokens: row.tokens, unit: row.unit, amount: row.amount })),
            h(
              'div',
              { className: 'dsh-tc-total' },
              h('span', null, t('total')),
              h('span', { className: 'dsh-tc-num' }, exact(turn.hit + turn.miss + turn.write + turn.output)),
              h('span', { className: 'dsh-tc-unit' }, ''),
              h('span', { className: 'dsh-tc-amount' }, yuan(turn.amount)),
            ),
            typeof used === 'number'
              ? h(
                'div',
                null,
                typeof percent === 'number'
                  ? h(
                    'div',
                    { className: 'dsh-tc-bar', role: 'progressbar', 'aria-valuenow': percent, 'aria-valuemin': 0, 'aria-valuemax': 100 },
                    h('div', { className: 'dsh-tc-bar-fill', style: { width: `${percent}%` } }),
                  )
                  : null,
                h(
                  'div',
                  { className: 'dsh-tc-session' },
                  typeof percent === 'number'
                    ? t('context', { percent, used: compact(used), capacity: compact(capacity) })
                    : t('contextNoCapacity', { used: compact(used) }),
                ),
              )
              : null,
            session
              ? h('div', { className: 'dsh-tc-session' }, `${t('session')} · ${compact(session.hit + session.miss + session.write + session.output)} tokens · ${yuan(session.amount)}`)
              : null,
            h('div', { className: 'dsh-tc-note' }, t('pricing')),
          )
          : null,
      )
    }

    return {
      name: 'dsh-turn-cost-client',
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => {
          const style = document.createElement('style')
          style.id = STYLE_ID
          style.textContent = CSS
          document.head.appendChild(style)
          return () => {
            try {
              style.remove()
            } catch {
              /* already detached */
            }
          }
        }, 'turn-cost: styles')

        ctx.effect(() => ctx.locale.register(NAMESPACE, messages), 'turn-cost: locale')
        const t = ctx.locale.bind(NAMESPACE)

        const Bound = (props) => h(TurnCostTail, { ...props, t })
        ctx.slots.inject(SLOT, () =>
          ctx.slots.register(
            {
              name: SLOT,
              id: 'turn-cost',
              order: 40,
              label: () => t('label'),
            },
            Bound,
          ),
        )
      },
    }
  },
})
