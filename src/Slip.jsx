import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon, fmt } from './ui.jsx'
import { useApp } from './App.jsx'
import { api, getToken } from './api.js'

// 串关单: 浮动条 + 下单弹层
export default function SlipBar() {
  const { slip, removeFromSlip, clearSlip, user, login, markets } = useApp()
  const [open, setOpen] = useState(false)
  if (!slip.length) return null

  const liveSlip = slip.filter((l) => {
    const m = markets.find((x) => x.id === l.market_id)
    return m && m.status === 'live' && m.end > Date.now()
  })

  return createPortal(
    <>
      <div className="fixed bottom-24 left-0 right-0 max-w-[430px] mx-auto px-6 z-40">
        <div
          onClick={() => setOpen(true)}
          className="press cursor-pointer flex items-center gap-2 rounded-full bg-pur text-white pl-4 pr-2 py-2 shadow-2xl shadow-pur/40"
          style={{ animation: 'sheetUp .35s cubic-bezier(.22,1.1,.36,1) both' }}
        >
          <Icon name="bolt" size={15} strokeWidth={2.4} />
          <span className="text-[12px] font-extrabold flex-1">串关单 · {slip.length} 场</span>
          <span className="rounded-full bg-white/20 text-[11px] font-bold px-3 py-1.5">去下单 ›</span>
        </div>
      </div>
      {open && (
        <SlipSheet slip={liveSlip} all={slip} close={() => setOpen(false)} onRemove={removeFromSlip} onClear={clearSlip} user={user} login={login} markets={markets} />
      )}
    </>,
    document.body
  )
}

function SlipSheet({ slip, all, close, onRemove, onClear, user, login, markets }) {
  const [amt, setAmt] = useState('100')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(null)
  const needLogin = !getToken()

  // 组合赔率按当前池子实时算
  let mult = 1
  for (const l of slip) {
    const m = markets.find((x) => x.id === l.market_id)
    if (!m) continue
    const total = m.poolYes + m.poolNo
    const sidePool = l.side === 'YES' ? m.poolYes : m.poolNo
    const odds = total > 0 && sidePool > 0 ? total / sidePool : 2
    mult *= Math.max(odds, 1.05)
  }
  mult = Math.min(mult, 100)
  const n = Number(amt) || 0
  const payout = Math.floor(n * mult * 0.97)

  const confirm = async () => {
    if (busy) return
    setBusy(true); setErr('')
    try {
      const r = await api.parlay({ legs: slip.map((l) => ({ market_id: l.market_id, side: l.side.toLowerCase() })), amount: n })
      setDone(r)
      setTimeout(() => { onClear(); close() }, 1400)
    } catch (e) { setErr(e.message) }
    finally { setBusy(false) }
  }

  return (
    <div className="fixed inset-0 z-[80] flex flex-col justify-end max-w-[430px] mx-auto">
      <div className="sheet-mask absolute inset-0 bg-black/60" onClick={close} />
      <div className="sheet-body relative rounded-t-[28px] bg-panel border-t border-line p-5 pb-8 max-h-[82vh] overflow-y-auto">
        <div className="w-10 h-1 rounded-full bg-line mx-auto mb-4" />
        {!done ? (
          <>
            <div className="flex items-center justify-between">
              <div className="text-[16px] font-extrabold">串关单 · 全中才算赢</div>
              <div onClick={onClear} className="press cursor-pointer text-[11px] text-sub">清空</div>
            </div>
            <div className="space-y-2 mt-4">
              {all.map((l) => {
                const stale = !slip.some((x) => x.market_id === l.market_id)
                return (
                  <div key={l.market_id} className={`flex items-center gap-2.5 rounded-2xl bg-panel2 p-3 ${stale ? 'opacity-50' : ''}`}>
                    <span className={`text-[11px] font-extrabold rounded-lg px-2 py-1 ${l.side === 'YES' ? 'bg-up/15 text-up' : 'bg-down/15 text-down'}`}>{l.side}</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-[12px] font-bold truncate">{l.title}</div>
                      {stale && <div className="text-[9px] text-down">已截止/不可下注</div>}
                    </div>
                    <div onClick={() => onRemove(l.market_id)} className="press cursor-pointer text-sub p-1">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
                    </div>
                  </div>
                )
              })}
            </div>
            {slip.length < 2 && <div className="text-center text-[11px] text-gold mt-3">至少 2 场才能串关, 去事件页"加入串关"继续添加</div>}

            {needLogin ? (
              <div onClick={login} className="press cursor-pointer rounded-2xl bg-pur text-white text-center py-4 mt-4 font-extrabold text-[16px]">连接钱包后下单</div>
            ) : slip.length >= 2 ? (
              <>
                <div className="rounded-2xl bg-panel2 p-4 mt-4">
                  <div className="text-[11px] text-sub">串关金额 (积分)</div>
                  <div className="flex items-center gap-2 mt-1">
                    <input
                      value={amt}
                      onChange={(e) => setAmt(e.target.value.replace(/[^\d]/g, ''))}
                      className="flex-1 bg-transparent text-[26px] font-extrabold outline-none text-ink"
                      inputMode="numeric"
                    />
                    <div className="text-[12px] text-sub">余额 {user ? fmt(user.balance) : '0'}</div>
                  </div>
                </div>
                <div className="flex justify-between text-[12px] mt-4 px-1">
                  <span className="text-sub">组合赔率</span>
                  <span className="font-bold text-pur2 num-pop">{mult.toFixed(2)}x</span>
                </div>
                <div className="flex justify-between text-[12px] mt-2 px-1">
                  <span className="text-sub">全中可得 (扣3%水钱)</span>
                  <span className="font-bold text-up num-pop">{fmt(payout)} 积分</span>
                </div>
                {err && <div className="text-center text-[11px] text-down mt-3">{err}</div>}
                <div onClick={confirm} className={`press cursor-pointer rounded-2xl bg-pur text-white text-center py-4 mt-4 font-extrabold text-[16px] ${busy ? 'opacity-60' : ''}`}>
                  {busy ? '确认中…' : '确认串关'}
                </div>
              </>
            ) : null}
          </>
        ) : (
          <div className="py-8 text-center">
            <div className="check-pop w-16 h-16 rounded-full bg-up mx-auto grid place-items-center text-white text-3xl">✓</div>
            <div className="text-[16px] font-extrabold mt-4">串关下单成功</div>
            <div className="text-[12px] text-sub mt-1">{slip.length} 场 · {fmt(n)} 积分 · 赔率 {done.mult}x · 全中得 {fmt(done.payout)}</div>
          </div>
        )}
      </div>
    </div>
  )
}
