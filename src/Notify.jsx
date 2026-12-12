import React, { useState, useEffect } from 'react'
import { Icon } from './ui.jsx'
import { api, getToken } from './api.js'

const fmtAgo = (t) => {
  const s = Math.floor((Date.now() - new Date(t).getTime()) / 1000)
  if (s < 60) return '刚刚'
  if (s < 3600) return `${Math.floor(s / 60)}分钟前`
  if (s < 86400) return `${Math.floor(s / 3600)}小时前`
  return `${Math.floor(s / 86400)}天前`
}
const TYPE_STYLE = {
  settle: ['trophy', 'text-gold'], deposit: ['wallet', 'text-up'], withdraw: ['wallet', 'text-down'],
  commission: ['gift', 'text-up'], parlay: ['bolt', 'text-pur'], info: ['list', 'text-sub'],
}

export function NotifySheet({ close, nav }) {
  const [data, setData] = useState(null)
  useEffect(() => {
    if (!getToken()) return
    api.notifications().then((r) => { setData(r); api.readNotifications().catch(() => {}) }).catch(() => setData({ list: [], unread: 0 }))
  }, [])
  const go = (n) => {
    close()
    if (n.market_id) nav('detail', n.market_id)
  }
  return (
    <div className="fixed inset-0 z-[70] flex flex-col max-w-[430px] mx-auto bg-bg page-enter">
      <div className="flex items-center gap-2 px-3 py-3">
        <div onClick={close} className="press cursor-pointer text-sub inline-flex p-1">
          <Icon name="arrow" size={18} />
        </div>
        <div className="text-[15px] font-extrabold flex-1">消息中心</div>
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-8">
        {!data ? (
          <div className="space-y-2 mt-2">{[1, 2, 3].map((i) => <div key={i} className="skeleton rounded-2xl h-16" />)}</div>
        ) : data.list.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-sub inline-flex"><Icon name="headset" size={40} strokeWidth={1.5} /></div>
            <div className="text-[12px] text-sub mt-3">暂无消息, 下注后结算结果会推送到这里</div>
          </div>
        ) : (
          data.list.map((n) => {
            const [ic, color] = TYPE_STYLE[n.type] || TYPE_STYLE.info
            return (
              <div key={n.id} onClick={() => go(n)} className={`press cursor-pointer flex gap-3 rounded-2xl border p-3.5 mb-2 ${n.is_read ? 'bg-panel border-line' : 'bg-pur/10 border-pur/30'}`}>
                <div className={`w-9 h-9 rounded-full bg-panel2 grid place-items-center shrink-0 ${color}`}>
                  <Icon name={ic} size={16} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[12.5px] font-bold">{n.title}</div>
                  <div className="text-[11px] text-sub mt-0.5 leading-relaxed">{n.body}</div>
                  <div className="text-[9px] text-sub/70 mt-1">{fmtAgo(n.created_at)}</div>
                </div>
                {!n.is_read && <div className="w-2 h-2 rounded-full bg-pur shrink-0 mt-1.5" />}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
