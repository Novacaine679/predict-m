import React, { useState, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { Icon, DualBar, fmt } from './ui.jsx'
import { useApp } from './App.jsx'
import { catImg } from './data.js'
import { api, getToken } from './api.js'

const fmtTime = (ts) => {
  const d = Math.floor((ts - Date.now()) / 86400e3)
  if (d >= 1) return `${d}天后截止`
  const h = Math.floor((ts - Date.now()) / 3600e3)
  if (h >= 1) return `${h}小时后截止`
  return `${Math.max(1, Math.floor((ts - Date.now()) / 60e3))}分钟后截止`
}
const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`
const fmtAgo = (t) => {
  const s = Math.floor((Date.now() - new Date(t).getTime()) / 1000)
  if (s < 60) return '刚刚'
  if (s < 3600) return `${Math.floor(s / 60)}分钟前`
  if (s < 86400) return `${Math.floor(s / 3600)}小时前`
  return `${Math.floor(s / 86400)}天前`
}
// 地址派生头像色
const hue = (a) => { let h = 0; for (let i = 2; i < 10; i++) h = (h * 31 + a.charCodeAt(i)) % 360; return h }

export default function Detail({ id, onBet }) {
  const { nav, user, login, markets, refresh, toggleFav, addToSlip } = useApp()
  const m = markets.find((x) => x.id === id)
  const [side, setSide] = useState(null)
  const [err, setErr] = useState('')
  const [d, setD] = useState(null) // 详情数据
  const [comments, setComments] = useState(null)
  const [tab, setTab] = useState('chart')
  const [fav, setFav] = useState(!!m?.fav)

  useEffect(() => {
    let on = true
    api.detail(id).then((r) => on && setD(r)).catch(() => {})
    api.comments(id).then((r) => on && setComments(r)).catch(() => setComments([]))
    return () => { on = false }
  }, [id])

  if (!m) return null
  const pct = m.poolYes + m.poolNo > 0 ? Math.round((m.poolYes / (m.poolYes + m.poolNo)) * 100) : 50
  const myYes = m.myYes || 0, myNo = m.myNo || 0
  const myTotal = myYes + myNo
  const poolMe = myYes >= myNo ? m.poolYes : m.poolNo
  const expect = poolMe > 0 ? Math.round((myTotal / poolMe) * (m.poolYes + m.poolNo) * 0.97) : 0
  const needLogin = !getToken()
  const pool = m.poolYes + m.poolNo

  return (
    <div className="px-2.5 pb-44 page-enter">
      {/* 顶栏 */}
      <div className="flex items-center gap-2 rounded-[22px] bg-panel border border-line px-3.5 py-3 mt-2.5">
        <div onClick={() => nav('home')} className="press cursor-pointer text-sub inline-flex">
          <Icon name="arrow" size={20} strokeWidth={2} />
        </div>
        <div className="text-[13px] font-bold truncate flex-1">{m.title}</div>
        <div
          onClick={async () => {
            if (!getToken()) { try { await login() } catch (e) { setErr(String(e?.message || e)) } return }
            const r = await toggleFav(m.id)
            if (r !== null) setFav(r)
          }}
          className="press cursor-pointer inline-flex p-1"
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill={fav ? '#8b7cf0' : 'none'} stroke={fav ? '#8b7cf0' : '#9a93ad'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20s-7.5-4.8-9.3-9.3A5.2 5.2 0 0 1 12 6.6a5.2 5.2 0 0 1 9.3 4.1C19.5 15.2 12 20 12 20z"/></svg>
        </div>
        <span className="text-[9px] text-pur2 bg-panel2 rounded-lg px-2 py-0.5">{m.cat}</span>
      </div>

      {/* 横幅 */}
      <div className="relative mt-2 rounded-[24px] overflow-hidden">
        <img src={m.image || catImg(m.cat)} alt="" className="w-full h-36 object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-4">
          <div className="text-[10px] text-white/70 mb-1">{m.cat} · {fmtTime(m.end)}</div>
          <div className="text-[16px] font-extrabold text-white leading-snug">{m.title}</div>
        </div>
        {m.status !== 'live' && (
          <div className="absolute top-3 right-3 rounded-full bg-black/60 backdrop-blur px-3 py-1 text-[10px] font-bold text-white">
            {m.status === 'settled' ? `已结算 · ${m.result === 'yes' ? 'YES 赢' : 'NO 赢'}` : '已取消'}
          </div>
        )}
      </div>

      {/* 结果价格块 */}
      <div className="rounded-[24px] bg-panel border border-line mt-3 p-4">
        <div className="grid grid-cols-2 gap-3">
          <OutcomeTile side="YES" pct={pct} onClick={() => m.status === 'live' && setSide('YES')} live={m.status === 'live'} />
          <OutcomeTile side="NO" pct={100 - pct} onClick={() => m.status === 'live' && setSide('NO')} live={m.status === 'live'} />
        </div>
        <div className="mt-3"><DualBar pct={pct} h="h-2.5" /></div>
        <div className="flex justify-between text-[9px] text-sub mt-1.5">
          <span className="text-up font-bold">{fmt(m.poolYes)} YES</span>
          <span>{fmt(pool)} 总池</span>
          <span className="text-down font-bold">NO {fmt(m.poolNo)}</span>
        </div>
      </div>

      {/* 统计条 */}
      <div className="grid grid-cols-4 gap-2 mt-3">
        {[
          ['成交量', fmt(pool)], ['流动性', fmt(pool)], ['参与', `${m.people}人`], ['截止', fmtTime(m.end).replace('截止', '')],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-panel border border-line py-2.5 text-center">
            <div className="text-[13px] font-extrabold num-pop">{v}</div>
            <div className="text-[9px] text-sub mt-0.5">{k}</div>
          </div>
        ))}
      </div>

      {/* 图表 / 持仓 / 动态 切换 */}
      <div className="rounded-[24px] bg-panel border border-line mt-3 overflow-hidden">
        <div className="flex border-b border-line">
          {[['chart', '行情', 'chart'], ['holders', '持仓', 'users'], ['act', '动态', 'clock']].map(([k, label, ic]) => (
            <div
              key={k} onClick={() => setTab(k)}
              className={`press cursor-pointer flex-1 flex items-center justify-center gap-1.5 py-3 text-[12px] font-bold transition-colors ${tab === k ? 'text-pur border-b-2 border-pur -mb-px' : 'text-sub'}`}
            >
              <Icon name={ic} size={14} /> {label}
            </div>
          ))}
        </div>
        <div className="p-4">
          {tab === 'chart' && <OddsChart d={d} pct={pct} />}
          {tab === 'holders' && <Holders d={d} pool={pool} me={user?.address} />}
          {tab === 'act' && <Activity d={d} />}
        </div>
      </div>

      {/* 盘口背景介绍 */}
      {(d?.description || m.rule) && (
        <Section title="盘口背景" icon="globe">
          {d?.description && <p className="text-[12px] text-ink/90 leading-relaxed whitespace-pre-line">{d.description}</p>}
          {m.rule && (
            <div className="mt-2.5 rounded-2xl bg-panel2 p-3 text-[11px] text-sub leading-relaxed">
              <span className="text-pur2 font-bold">判定规则: </span>{m.rule}
            </div>
          )}
        </Section>
      )}

      {/* 我的下注 */}
      {myTotal > 0 && (
        <div className="rounded-[24px] bg-panel border border-line mt-3 p-4">
          <div className="text-[13px] font-bold">我的持仓</div>
          <div className="text-[12px] text-sub mt-2">YES {fmt(myYes)} · NO {fmt(myNo)} 积分</div>
          <div className="text-[12px] text-up mt-1">若赢: 可得 <b className="num-pop">{fmt(expect)}</b> 积分 (含本金, 扣3%水钱)</div>
        </div>
      )}

      {/* 评论区 */}
      <Section title={`评论区${comments ? ` · ${comments.length}` : ''}`} icon="headset">
        <CommentBox id={id} needLogin={needLogin} onLogin={login} onPosted={(c) => setComments((cs) => [c, ...(cs || [])])} />
        <div className="space-y-3">
          {(comments || []).length === 0 && <div className="text-center text-[11px] text-sub py-4">还没有评论, 来说两句</div>}
          {(comments || []).map((c) => (
            <div key={c.id} className="flex gap-2.5">
              <Avatar addr={c.address} size={30} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-pur2">{short(c.address)}</span>
                  {!!c.pinned && (
                    <span className="text-[9px] text-gold font-bold inline-flex items-center gap-0.5">
                      <Icon name="pin" size={9} strokeWidth={2.4} />置顶
                    </span>
                  )}
                  <span className="text-[9px] text-sub">{fmtAgo(c.created_at)}</span>
                </div>
                <div className="text-[12px] text-ink/90 mt-0.5 leading-relaxed break-words">{c.content}</div>
                <div
                  onClick={async () => {
                    if (!getToken()) { try { await login() } catch { /* 忽略 */ } return }
                    try {
                      const r = await api.likeComment(c.id)
                      setComments((cs) => cs.map((x) => (x.id === c.id ? { ...x, likes: r.likes, liked: r.liked } : x)))
                    } catch { /* 忽略 */ }
                  }}
                  className={`press cursor-pointer inline-flex items-center gap-1 mt-1.5 text-[10px] font-bold ${c.liked ? 'text-pur' : 'text-sub'}`}
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill={c.liked ? '#8b7cf0' : 'none'} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20s-7.5-4.8-9.3-9.3A5.2 5.2 0 0 1 12 6.6a5.2 5.2 0 0 1 9.3 4.1C19.5 15.2 12 20 12 20z"/></svg>
                  {c.likes || 0}
                </div>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {err && <div className="text-center text-[12px] text-down mt-3">{err}</div>}

      {/* 底部买条 */}
      {m.status !== 'live' ? (
        <div className="fixed bottom-0 left-0 right-0 max-w-[430px] mx-auto px-3 pb-5 pt-3 bg-gradient-to-t from-bg via-bg to-transparent">
          <div className="rounded-2xl bg-panel2 text-sub text-center py-4 font-bold">
            {m.status === 'settled' ? `已结算: ${m.result === 'yes' ? 'YES 赢' : 'NO 赢'}` : '已取消'}
          </div>
        </div>
      ) : (
        <div className="fixed bottom-0 left-0 right-0 max-w-[430px] mx-auto px-3 pb-5 pt-3 bg-gradient-to-t from-bg via-bg to-transparent">
          <div className="flex gap-3">
            <div onClick={() => setSide('YES')} className="press cursor-pointer flex-1 rounded-2xl bg-up text-white text-center py-4 font-extrabold text-[16px]">买 YES</div>
            <div onClick={() => setSide('NO')} className="press cursor-pointer flex-1 rounded-2xl bg-down text-white text-center py-4 font-extrabold text-[16px]">买 NO</div>
          </div>
          <div className="text-center text-[10px] text-sub mt-2">平台抽成 3% · 结算后自动到账</div>
        </div>
      )}

      {side && (
        <BetSheet
          m={m} side={side} user={user} needLogin={needLogin}
          close={() => { setSide(null); setErr('') }}
          onDone={(amt) => { onBet(m.id, side, amt); refresh(); setD(null); api.detail(id).then(setD).catch(() => {}); setErr('') }}
          onErr={(e) => { setErr(e); setSide(null) }}
          onLogin={async () => { try { await login() } catch (e) { setErr(String(e?.message || e)) } }}
        />
      )}
    </div>
  )
}

function Section({ title, icon, children }) {
  return (
    <div className="rounded-[24px] bg-panel border border-line mt-3 p-4">
      <div className="flex items-center gap-1.5 text-[13px] font-bold mb-2.5">
        <span className="text-pur inline-flex"><Icon name={icon} size={15} /></span>{title}
      </div>
      {children}
    </div>
  )
}

function OutcomeTile({ side, pct, onClick, live }) {
  const yes = side === 'YES'
  return (
    <div
      onClick={onClick}
      className={`press rounded-2xl border p-3.5 text-center ${yes ? 'border-up/40 bg-up/10' : 'border-down/40 bg-down/10'} ${live ? 'cursor-pointer' : 'opacity-70'}`}
    >
      <div className={`text-[11px] font-bold ${yes ? 'text-up' : 'text-down'}`}>{side}</div>
      <div className={`text-[22px] font-extrabold num-pop mt-0.5 ${yes ? 'text-up' : 'text-down'}`}>
        {pct}<span className="text-[13px]">%</span>
      </div>
      <div className="text-[9px] text-sub mt-0.5">{live ? '点击下注' : '已截止'}</div>
    </div>
  )
}

// 钱包头像
export function Avatar({ addr, size = 30 }) {
  const h = hue(String(addr || '0x0'))
  return (
    <div
      className="rounded-full grid place-items-center shrink-0 text-white font-bold"
      style={{ width: size, height: size, fontSize: size * 0.38, background: `linear-gradient(135deg, hsl(${h} 65% 55%), hsl(${(h + 60) % 360} 65% 45%))` }}
    >
      {String(addr || '?').slice(2, 4).toUpperCase()}
    </div>
  )
}

// 行情图: 真实下注流水推导的 YES% 曲线
function OddsChart({ d, pct }) {
  const [range, setRange] = useState('all')
  const W = 342, H = 150, PAD = 6
  const series = useMemo(() => {
    const raw = d?.history || []
    const now = Date.now()
    const from = range === '24h' ? now - 864e5 : range === '7d' ? now - 7 * 864e5 : 0
    let pts = raw.filter(([t]) => t >= from)
    if (pts.length < 2) pts = [[now - 36e5, pct], [now, pct]]
    return pts
  }, [d, range, pct])

  const min = Math.min(...series.map((p) => p[1])), max = Math.max(...series.map((p) => p[1]))
  const lo = Math.max(0, Math.floor((Math.min(min, pct) - 4) / 5) * 5)
  const hi = Math.min(100, Math.ceil((Math.max(max, pct) + 4) / 5) * 5)
  const x = (i) => PAD + (i * (W - PAD * 2)) / (series.length - 1)
  const y = (v) => H - 16 - ((v - lo) / (hi - lo || 1)) * (H - 28)
  const line = series.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join(' ')
  const area = `${line} L${x(series.length - 1).toFixed(1)},${H - 10} L${x(0).toFixed(1)},${H - 10} Z`
  const cur = series[series.length - 1][1]

  return (
    <div>
      <div className="flex items-end justify-between mb-2">
        <div>
          <div className={`text-[24px] font-extrabold num-pop leading-none ${pct >= 50 ? 'text-up' : 'text-down'}`}>{pct}%</div>
          <div className="text-[9px] text-sub mt-1">YES 当前概率</div>
        </div>
        <div className="flex gap-1">
          {[['24h', '24H'], ['7d', '7天'], ['all', '全部']].map(([k, label]) => (
            <div
              key={k} onClick={() => setRange(k)}
              className={`press cursor-pointer rounded-full px-3 py-1 text-[10px] font-bold ${range === k ? 'bg-pur text-white' : 'bg-panel2 text-sub'}`}
            >{label}</div>
          ))}
        </div>
      </div>
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} className="overflow-visible">
        <defs>
          <linearGradient id="oddsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8b7cf0" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#8b7cf0" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {Array.from({ length: Math.floor((hi - lo) / 5) + 1 }, (_, i) => lo + i * 5).filter((v) => v % 10 === 0 || v === lo || v === hi).map((v) => (
          <g key={v}>
            <line x1={PAD} x2={W - PAD} y1={y(v)} y2={y(v)} stroke="#2a2637" strokeWidth="1" strokeDasharray={v === 50 ? '0' : '3 4'} />
            <text x={0} y={y(v) + 3} fontSize="8" fill="#6f6a85">{v}%</text>
          </g>
        ))}
        <path d={area} fill="url(#oddsFill)" />
        <path d={line} fill="none" stroke="#8b7cf0" strokeWidth="2" strokeLinecap="round" />
        <circle cx={x(series.length - 1)} cy={y(cur)} r="4" fill="#8b7cf0" stroke="#14121c" strokeWidth="2" />
      </svg>
      <div className="flex justify-between text-[9px] text-sub mt-1">
        <span>{new Date(series[0][0]).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
        <span>区间 {lo}% ~ {hi}%</span>
        <span>现在</span>
      </div>
    </div>
  )
}

// 持仓分布
function Holders({ d, pool, me }) {
  const holders = d?.holders || []
  if (!holders.length) return <div className="text-center text-[11px] text-sub py-6">暂无持仓, 做第一个下注的人</div>
  return (
    <div className="space-y-2.5">
      {holders.map((h, i) => {
        const total = Number(h.yes_amt) + Number(h.no_amt)
        const share = pool > 0 ? Math.round((total / pool) * 100) : 0
        const sideYes = Number(h.yes_amt) >= Number(h.no_amt)
        const isMe = me && h.address.toLowerCase() === me.toLowerCase()
        return (
          <div key={h.address} className="flex items-center gap-2.5">
            <div className="w-4 text-[10px] text-sub text-center font-bold">{i + 1}</div>
            <Avatar addr={h.address} size={28} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold truncate">{short(h.address)}</span>
                {isMe && <span className="text-[8px] bg-pur/25 text-pur rounded-full px-1.5 py-px font-bold">我</span>}
              </div>
              <div className="flex gap-1 mt-1">
                <div className="h-1.5 rounded-full bg-up" style={{ width: `${pool ? (Number(h.yes_amt) / pool) * 100 : 0}%` }} />
                <div className="h-1.5 rounded-full bg-down" style={{ width: `${pool ? (Number(h.no_amt) / pool) * 100 : 0}%` }} />
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[11px] font-bold num-pop">{fmt(total)}</div>
              <div className={`text-[8px] font-bold ${sideYes ? 'text-up' : 'text-down'}`}>{share}% · {sideYes ? 'YES' : 'NO'}</div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// 最近动态
function Activity({ d }) {
  const act = d?.activity || []
  if (!act.length) return <div className="text-center text-[11px] text-sub py-6">暂无动态</div>
  return (
    <div className="space-y-3">
      {act.map((a, i) => (
        <div key={i} className="flex items-center gap-2.5">
          <Avatar addr={a.address} size={26} />
          <div className="flex-1 min-w-0 text-[11px]">
            <span className="font-bold text-pur2">{short(a.address)}</span>
            <span className="text-sub"> 买入 </span>
            <span className={`font-bold ${a.side === 'yes' ? 'text-up' : 'text-down'}`}>{a.side.toUpperCase()}</span>
            <span className="text-sub"> · </span>
            <span className="font-bold">{fmt(Number(a.amount))}</span>
          </div>
          <span className="text-[9px] text-sub shrink-0">{fmtAgo(a.created_at)}</span>
        </div>
      ))}
    </div>
  )
}

// 评论输入
function CommentBox({ id, needLogin, onLogin, onPosted }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const send = async () => {
    const c = text.trim()
    if (!c || busy) return
    setBusy(true)
    try {
      await api.postComment(id, c)
      const address = JSON.parse(atob((getToken().split('.')[1] || '').padEnd(4, '=').replace(/-/g, '+').replace(/_/g, '/'))).address || ''
      onPosted({ id: Date.now(), content: c, address, created_at: new Date().toISOString() })
      setText('')
    } catch (e) { setErr(String(e.message || e)) }
    finally { setBusy(false) }
  }
  if (needLogin) {
    return (
      <div onClick={onLogin} className="press cursor-pointer rounded-2xl bg-panel2 py-3.5 text-center text-[12px] text-sub font-bold">
        连接钱包后参与讨论
      </div>
    )
  }
  return (
    <div>
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 500))}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder="说点什么…"
          className="flex-1 rounded-2xl bg-panel2 px-4 py-3 text-[12px] outline-none placeholder:text-sub/60 focus:ring-1 focus:ring-pur/50"
        />
        <div
          onClick={send}
          className={`press cursor-pointer rounded-2xl px-5 grid place-items-center text-[12px] font-extrabold text-white ${busy ? 'bg-pur/60' : 'bg-pur'}`}
        >发送</div>
      </div>
      {err && <div className="text-[10px] text-down mt-1.5">{err}</div>}
    </div>
  )
}

function BetSheet({ m, side, user, needLogin, close, onDone, onErr, onLogin }) {
  const [amt, setAmt] = useState('100')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const pct = m.poolYes + m.poolNo > 0 ? Math.round((m.poolYes / (m.poolYes + m.poolNo)) * 100) : 50
  const poolMe = side === 'YES' ? m.poolYes : m.poolNo
  const poolOther = side === 'NO' ? m.poolYes : m.poolNo
  const n = Number(amt) || 0
  const win = Math.round((n / (poolMe + n || 1)) * (poolMe + poolOther + n) * 0.97)

  const confirm = async () => {
    if (busy) return
    setBusy(true)
    try {
      await api.bet({ market_id: m.id, side: side.toLowerCase(), amount: n })
      setDone(true)
      setTimeout(() => onDone(n), 1100)
    } catch (e) {
      onErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[90] flex flex-col justify-end max-w-[430px] mx-auto">
      <div className="sheet-mask absolute inset-0 bg-black/60" onClick={close} />
      <div className="sheet-body relative rounded-t-[28px] bg-panel border-t border-line p-5 pb-8">
        {!done ? (
          needLogin ? (
            <>
              <div className="w-10 h-1 rounded-full bg-line mx-auto mb-4" />
              <div className="text-[16px] font-extrabold text-center">连接钱包后开始下注</div>
              <div className="text-[11px] text-sub text-center mt-1">无需注册, 签名即登录</div>
              <div onClick={onLogin} className="press cursor-pointer rounded-2xl bg-pur text-center py-4 mt-5 font-extrabold text-white text-[16px]">
                连接钱包
              </div>
            </>
          ) : (
            <>
              <div className="w-10 h-1 rounded-full bg-line mx-auto mb-4" />
              <div className="text-[16px] font-extrabold text-center">
                买 <span className={side === 'YES' ? 'text-up' : 'text-down'}>{side}</span>
              </div>
              <div className="text-[11px] text-sub text-center mt-1 truncate">{m.title}</div>

              <div className="rounded-2xl bg-panel2 p-4 mt-4">
                <div className="text-[11px] text-sub">下注金额 (积分)</div>
                <div className="flex items-center gap-2 mt-1">
                  <input
                    value={amt}
                    onChange={(e) => setAmt(e.target.value.replace(/[^\d]/g, ''))}
                    className="flex-1 bg-transparent text-[26px] font-extrabold outline-none text-ink"
                    inputMode="numeric"
                    autoFocus
                  />
                  <div className="text-[12px] text-sub">余额 {user ? fmt(user.balance) : '0'}</div>
                </div>
                <div className="flex gap-2 mt-3">
                  {[100, 500, 1000, 'MAX'].map((v) => (
                    <div
                      key={v}
                      onClick={() => setAmt(String(v === 'MAX' ? (user?.balance || 0) : v))}
                      className="press cursor-pointer flex-1 text-center rounded-xl bg-[#2a2637] py-1.5 text-[11px] font-bold text-pur2"
                    >
                      {v}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-between text-[12px] mt-4 px-1">
                <span className="text-sub">当前 {side} 赔率</span>
                <span className="font-bold">{side === 'YES' ? pct : 100 - pct}%</span>
              </div>
              <div className="flex justify-between text-[12px] mt-2 px-1">
                <span className="text-sub">赢了可得 (含本金,扣3%)</span>
                <span className="font-bold text-up num-pop">{fmt(win)} 积分</span>
              </div>

              <div
                onClick={confirm}
                className={`press cursor-pointer rounded-2xl text-center py-4 mt-5 font-extrabold text-white text-[16px] ${
                  side === 'YES' ? 'bg-up' : 'bg-down'} ${busy ? 'opacity-60' : ''}`}
              >
                {busy ? '确认中…' : '确认下注'}
              </div>
              <div
                onClick={() => { addToSlip({ market_id: m.id, side, title: m.title }); close() }}
                className="press cursor-pointer text-center text-[12px] font-bold text-pur2 mt-3"
              >
                ＋ 改为加入串关单（多场组合更高赔）
              </div>
            </>
          )
        ) : (
          <div className="py-10 text-center">
            <div className="check-pop w-16 h-16 rounded-full bg-up mx-auto grid place-items-center text-white text-3xl">✓</div>
            <div className="text-[16px] font-extrabold mt-4">下注成功</div>
            <div className="text-[12px] text-sub mt-1">
              {side} {fmt(n)} 积分
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
