// 小组件库 + 单色线性图标
import React from 'react'
import { catImg } from './data.js'

// 单色 SVG 图标（stroke 风格，颜色跟随 currentColor）
const PATHS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  chart: 'M4 20h16M7 16v-5m5 5V8m5 8v-3',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 5H4.5a3.5 3.5 0 0 0 3.6 3.5M16 5h3.5a3.5 3.5 0 0 1-3.6 3.5M12 13v3m-3 4h6m-5-4h4',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 8a7 7 0 0 1 14 0',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm10 17-4.5-4.5',
  bolt: 'M13 2 4 14h6l-1 8 9-12h-6z',
  flame: 'M12 2c1 4-4 6-4 11a4 4 0 0 0 8 0c0-2-1-3.5-2-5 2 .5 4 2.5 4 5a6 6 0 1 1-12 0C6 8 11 6 12 2z',
  pin: 'M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z',
  landmark: 'M3 21h18M4 18h16M6 18v-7m4 7v-7m4 7v-7m4 7v-7M2 9l10-6 10 6z',
  ball: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 0v18M3.5 9h17M3.5 15h17M12 3c-3 2-3 16 0 18m0-18c3 2 3 16 0 18',
  game: 'M6 9h4m-2-2v4m7-3h.01M18 10h.01M7 6h10a5 5 0 0 1 5 5v3a4 4 0 0 1-7 2l-1.5-2h-3L9 16a4 4 0 0 1-7-2v-3a5 5 0 0 1 5-5z',
  film: 'M4 4h16v16H4zM4 9h16M4 15h16M9 4v16M15 4v16',
  wallet: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zm0 3h19M16 13.5h.01',
  bank: 'M3 9l9-6 9 6M4 9v10m16-10v10M2 19h20M8 12v4m4-4v4m4-4v4',
  list: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  gift: 'M4 10h16v10H4zm-1-4h18v4H3zM12 6v14M12 6c-4 0-5-1-5-2.5S9 1.5 10 2.5 12 6 12 6zm0 0c4 0 5-1 5-2.5S15 1.5 14 2.5 12 6 12 6z',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm8 3a8 8 0 0 0-.2-1.7l2-1.5-2-3.5-2.4 1a8 8 0 0 0-2.9-1.7L14 2h-4l-.5 2.6a8 8 0 0 0-2.9 1.7l-2.4-1-2 3.5 2 1.5A8 8 0 0 0 4 12a8 8 0 0 0 .2 1.7l-2 1.5 2 3.5 2.4-1a8 8 0 0 0 2.9 1.7L10 22h4l.5-2.6a8 8 0 0 0 2.9-1.7l2.4 1 2-3.5-2-1.5a8 8 0 0 0 .2-1.7z',
  headset: 'M4 13a8 8 0 0 1 16 0M4 13v4a2 2 0 0 0 2 2h1v-7H6a2 2 0 0 0-2 1zm16 0v4a2 2 0 0 1-2 2h-1v-7h1a2 2 0 0 1 2 1zM17 19a3 3 0 0 1-3 3h-2',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4v5l3.5 2',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0m1-13a4 4 0 0 1 0 7.5M17.5 14.5A7 7 0 0 1 22 21',
  arrow: 'M15 5l-7 7 7 7',
  cpu: 'M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3M6 6h12v12H6zM10 10h4v4h-4z',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 2.5 15.5 0 18m0-18c-2.5 2.5-2.5 15.5 0 18',
  bot: 'M12 2v3M8 5h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm-4 8h.01M20 13h.01M9 13a3 3 0 0 0 6 0z',
  bell: 'M18 9a6 6 0 1 0-12 0c0 6-2.5 7-2.5 7h17S18 15 18 9zm-8.3 10a2.2 2.2 0 0 0 4.6 0',
  heart: 'M12 20s-7.5-4.8-9.3-9.3A5.2 5.2 0 0 1 12 6.6a5.2 5.2 0 0 1 9.3 4.1C19.5 15.2 12 20 12 20z',
  share: 'M18 3a3 3 0 1 0-2.8 4L8.9 9.7a3 3 0 1 0 0 4.6l6.3 2.7a3 3 0 1 0 .6-1.6l-6.3-2.7a3.2 3.2 0 0 0 0-1.4l6.3-2.7A3 3 0 0 0 21 6a3 3 0 0 0-3-3z',
}
export function Icon({ name, size = 18, className = '', strokeWidth = 2 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d={PATHS[name] || PATHS.list} />
    </svg>
  )
}

// 走势迷你折线
export function Spark({ pts, color = '#8b7cf0', w = 214, h = 28 }) {
  const max = Math.max(...pts), min = Math.min(...pts)
  const norm = pts.map((p) => (p - min) / (max - min || 1))
  const d = norm.map((p, i) => `${i === 0 ? 'M' : 'L'}${(i * w) / (pts.length - 1)},${h - 3 - p * (h - 6)}`).join(' ')
  return (
    <svg width={w} height={h} className="overflow-visible">
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

// 双色比例条
export function OddsBar({ pct, h = 'h-[9px]', animate = true, color = 'bg-up' }) {
  return (
    <div className={`w-full ${h} rounded-full bg-[#2a2637] overflow-hidden`}>
      <div
        className={`${animate ? 'bar-anim' : ''} h-full rounded-full ${color}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

// 绿红双拼条: 一条轨道同时显示 YES(绿) 和 NO(红) 占比
export function DualBar({ pct, h = 'h-[9px]', animate = true }) {
  return (
    <div className={`w-full ${h} rounded-full overflow-hidden flex bg-down`}>
      <div
        className={`${animate ? 'bar-anim' : ''} h-full bg-up`}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

// 事件卡片（列表用）
export function MarketCard({ m, onClick, onFav }) {
  const pct = m.poolYes + m.poolNo > 0 ? Math.round((m.poolYes / (m.poolYes + m.poolNo)) * 100) : 50
  const img = m.image || catImg(m.cat)
  return (
    <div
      onClick={onClick}
      className="press cursor-pointer rounded-[22px] bg-panel border border-line p-3.5 mb-3"
    >
      <div className="flex items-start">
        <div className="relative mr-3 shrink-0">
          <img src={img} alt="" className="w-[64px] h-[64px] rounded-2xl object-cover" />
          {onFav && (
            <div
              onClick={(e) => { e.stopPropagation(); onFav() }}
              className="press absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-bg border border-line grid place-items-center"
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill={m.fav ? '#8b7cf0' : 'none'} stroke="#8b7cf0" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20s-7.5-4.8-9.3-9.3A5.2 5.2 0 0 1 12 6.6a5.2 5.2 0 0 1 9.3 4.1C19.5 15.2 12 20 12 20z"/></svg>
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <div className="text-[12.5px] font-bold truncate">{m.title}</div>
          </div>
          <div className="flex items-center gap-2 mt-1.5">
            <div className="flex-1"><DualBar pct={pct} /></div>
            <div className="text-[12px] font-bold text-up whitespace-nowrap">YES {pct}%</div>
          </div>
          <div className="flex items-center gap-2 mt-1">
            <div className="flex-1"><Spark pts={m.trend} w={214} h={24} /></div>
            <div className="text-[12px] font-bold text-down whitespace-nowrap">NO {100 - pct}%</div>
          </div>
          <div className="text-[10px] text-sub mt-1.5">
            池子 {m.poolYes + m.poolNo} · {fmtLeft(m.end)}
          </div>
        </div>
        <span className="text-[9px] text-pur2 bg-panel2 rounded-lg px-2 py-0.5 ml-2 shrink-0">{m.cat}</span>
      </div>
    </div>
  )
}

function fmtLeft(ts) {
  const d = Math.floor((ts - Date.now()) / 86400e3)
  if (d >= 1) return `${d}天后截止`
  const h = Math.floor((ts - Date.now()) / 3600e3)
  if (h >= 1) return `${h}小时后截止`
  return `${Math.max(1, Math.floor((ts - Date.now()) / 60e3))}分钟后截止`
}

export const fmt = (n) => n.toLocaleString('en-US')
// 大数字紧凑格式: 1.2亿 / 345.6万 / 12,345
export const fmtBig = (n) => {
  n = Number(n) || 0
  if (Math.abs(n) >= 1e8) return (n / 1e8).toFixed(2).replace(/\.?0+$/, '') + '亿'
  if (Math.abs(n) >= 1e4) return (n / 1e4).toFixed(1).replace(/\.0$/, '') + '万'
  return fmt(n)
}
