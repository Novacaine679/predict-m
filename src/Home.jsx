import React, { useState, useEffect } from 'react'
import { TICKER, catImg, CATMETA } from './data.js'
import { MarketCard, DualBar, Icon, fmtBig } from './ui.jsx'
import { useApp } from './App.jsx'
import { api, getToken } from './api.js'
import { NotifySheet } from './Notify.jsx'

const CATS = ['全部', '加密', '时政', '体育', '科技', '财经', '娱乐', '游戏', '社会', '国际', 'AI']
const fmt = (n) => n.toLocaleString('en-US')
const fmtLeft = (ts) => {
  const d = Math.floor((ts - Date.now()) / 86400e3)
  if (d >= 1) return `${d}天`
  return `${Math.max(1, Math.floor((ts - Date.now()) / 3600e3))}小时`
}

export default function Home() {
  const { nav, user, markets, stats, notifUnread, toggleFav } = useApp()
  const [cat, setCat] = useState('全部')
  const [searching, setSearching] = useState(false)
  const [showNotif, setShowNotif] = useState(false)
  const [tasks, setTasks] = useState(null)
  const [sort, setSort] = useState('hot')
  const featured = markets.find((m) => m.featured && m.status === 'live') || markets.find((m) => m.status === 'live')
  const list = markets
    .filter((m) => m.id !== featured?.id && (cat === '收藏' ? m.fav : cat === '全部' || m.cat === cat))
    .sort((a, b) =>
      sort === 'hot' ? (b.poolYes + b.poolNo) - (a.poolYes + a.poolNo)
      : sort === 'new' ? b.id - a.id
      : a.end - b.end)

  useEffect(() => {
    if (!getToken()) return
    api.tasks().then((r) => setTasks(r.filter((t) => !t.claimed))).catch(() => {})
  }, [user?.address])

  const claimTask = async (key) => {
    try {
      await api.claimTask(key)
      setTasks((ts) => ts.filter((t) => t.key !== key))
    } catch { /* 忽略 */ }
  }

  const fpct = featured && featured.poolYes + featured.poolNo > 0
    ? Math.round((featured.poolYes / (featured.poolYes + featured.poolNo)) * 100) : 50

  return (
    <div className="px-2.5 pb-28">
      {/* 顶栏 */}
      <div className="flex items-center gap-2 rounded-[22px] bg-panel border border-line px-3.5 py-3 mt-2.5">
        <div className="w-8 h-8 rounded-full bg-pur grid place-items-center font-black text-white">P</div>
        <div className="font-extrabold tracking-wide">PREDICT·M</div>
        <div className="flex-1" />
        <div onClick={() => setSearching(true)} className="press cursor-pointer flex items-center gap-1.5 rounded-2xl bg-panel2 px-3.5 py-2 text-[13px] text-sub">
          <Icon name="search" size={14} />搜索
        </div>
        <div onClick={() => setShowNotif(true)} className="press cursor-pointer relative rounded-2xl bg-panel2 p-2 text-sub">
          <Icon name="bell" size={16} />
          {notifUnread > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-0.5 rounded-full bg-down text-white text-[9px] font-bold grid place-items-center num-pop">
              {notifUnread > 9 ? '9+' : notifUnread}
            </span>
          )}
        </div>
        <div onClick={() => nav('profile')} className="press cursor-pointer rounded-2xl bg-pur px-3 py-1.5 text-center leading-tight">
          <div className="text-[12px] font-bold text-white num-pop">{user ? fmt(user.balance) : '登录'}</div>
          <div className="text-[10px] text-pur2">{user ? '积分 ▾' : '连接钱包'}</div>
        </div>
      </div>

      {/* 跑马灯 */}
      <div className="rounded-[15px] bg-panel border border-line overflow-hidden mt-2">
        <div className="flex whitespace-nowrap marquee py-2 text-[11px] text-sub">
          {[...TICKER, ...TICKER].map((t, i) => (
            <span key={i} className="mx-4">
              {t.t} <b className={t.side === 'YES' ? 'text-up' : 'text-down'}>{t.side}</b>{' '}
              <b className="text-pur2">↑{t.chg}%</b>
            </span>
          ))}
        </div>
      </div>

      {/* 数据横幅 */}
      <div className="grid grid-cols-4 gap-2 mt-2">
        {[
          [fmtBig(stats.vol24), '24h 成交量'],
          [String(stats.live), '进行中市场'],
          [fmt(stats.users), '总参与人数'],
          [String(stats.fresh), '24h 新建'],
        ].map(([v, t]) => (
          <div key={t} className="rounded-[18px] bg-panel border border-line px-3 py-2.5">
            <div className="text-[16px] font-extrabold num-pop">{v}</div>
            <div className="text-[9px] text-sub mt-0.5">{t}</div>
          </div>
        ))}
      </div>

      {/* 分类 */}
      <div className="flex gap-2 mt-3 overflow-x-auto">
        {['⭐ 收藏', ...CATS].map((c) => {
          const isFavCat = c === '⭐ 收藏'
          const label = isFavCat ? '收藏' : c
          const activeCat = isFavCat ? '收藏' : c
          return (
            <div
              key={c}
              onClick={() => setCat(activeCat)}
              className={`press cursor-pointer whitespace-nowrap flex items-center gap-1 px-3.5 py-1.5 rounded-2xl text-[12px] font-bold ${
                cat === activeCat ? (isFavCat ? 'bg-gold text-bg' : 'bg-pur text-white') : 'bg-panel border border-line text-sub'
              }`}
            >
              {isFavCat ? <Icon name="heart" size={12} strokeWidth={2.2} /> : label !== '全部' && <Icon name={(CATMETA[label] || {}).icon || 'bolt'} size={12} strokeWidth={2.2} />}
              {label}
            </div>
          )
        })}
      </div>

      {/* 新手任务 */}
      {tasks && tasks.length > 0 && (
        <div className="rounded-[22px] bg-gradient-to-r from-gold/15 via-panel to-panel border border-gold/25 mt-3 p-4">
          <div className="flex items-center gap-1.5 text-[13px] font-extrabold">
            <Icon name="gift" size={15} className="text-gold" />新手任务
          </div>
          <div className="mt-2.5 space-y-2">
            {tasks.map((t) => (
              <div key={t.key} className="flex items-center gap-3 rounded-2xl bg-panel2/70 px-3.5 py-2.5">
                <div className="flex-1">
                  <div className="text-[12px] font-bold">{t.title}</div>
                  <div className="text-[10px] text-gold font-bold mt-0.5">奖励 +{fmt(t.reward)} 积分</div>
                </div>
                {t.done ? (
                  <div onClick={() => claimTask(t.key)} className="press cursor-pointer rounded-xl bg-up text-white text-[11px] font-extrabold px-4 py-2">领取</div>
                ) : (
                  <div onClick={() => {
                    if (t.key === 'first_deposit') { localStorage.setItem('px_open_dep', '1'); nav('profile') }
                    else nav('home')
                  }} className="press cursor-pointer rounded-xl bg-panel border border-line text-sub text-[11px] font-bold px-4 py-2">去完成</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 置顶大卡 */}
      {featured && (
        <div
          onClick={() => nav('detail', featured.id)}
          className="press cursor-pointer rounded-[24px] bg-panel2 border border-line mt-3 overflow-hidden"
        >
          <img src={featured.image || catImg(featured.cat)} alt="" className="w-full h-28 object-cover" />
          <div className="p-4">
          <div className="flex items-center gap-2 -mt-14 mb-3">
            <span className="rounded-xl bg-pur text-white text-[11px] font-bold px-3 py-1 flex items-center gap-1">
              <Icon name="pin" size={11} strokeWidth={2.4} />置顶 · 本周金题
            </span>
            <span className="rounded-xl bg-[#2a2637] text-gold text-[11px] font-bold px-3 py-1 flex items-center gap-1">
              <Icon name="clock" size={11} strokeWidth={2.4} />{fmtLeft(featured.end)}
            </span>
          </div>
          <div className="mt-3 text-[15px] font-bold leading-snug">{featured.title}</div>
          <div className="mt-3 flex items-center gap-3">
            <div className="flex-1"><DualBar pct={fpct} h="h-3" /></div>
            <div className="text-[13px] font-bold text-up">YES {fpct}%</div>
          </div>
          <div className="mt-2 text-[10px] text-sub">
            <span className="inline-flex items-center gap-0.5">
              <Icon name="users" size={10} strokeWidth={2.4} />{featured.people} 人参与
            </span>
          </div>
          </div>
        </div>
      )}

      {/* 热门列表 */}
      <div className="flex items-center justify-between mt-4 mb-2 px-1.5">
        <div className="text-[15px] font-extrabold flex items-center gap-1.5">
          <Icon name="flame" size={15} className="text-pur2" strokeWidth={2.2} />热门市场
        </div>
        <div
          onClick={() => setSort((s) => (s === 'hot' ? 'new' : s === 'new' ? 'end' : 'hot'))}
          className="press cursor-pointer rounded-xl bg-panel border border-line px-3 py-1 text-[10px] text-sub"
        >
          {sort === 'hot' ? '按热度 ▾' : sort === 'new' ? '最新发布 ▾' : '最快截止 ▾'}
        </div>
      </div>
      {list.map((m) => (
        <MarketCard key={m.id} m={m} onClick={() => nav('detail', m.id)} onFav={getToken() ? () => toggleFav(m.id) : null} />
      ))}

      {searching && <SearchSheet markets={markets} close={() => setSearching(false)} nav={nav} />}
      {showNotif && <NotifySheet close={() => setShowNotif(false)} nav={nav} />}
    </div>
  )
}

// 搜索弹层: 输入实时过滤
function SearchSheet({ markets, close, nav }) {
  const [kw, setKw] = useState('')
  const inputRef = React.useRef(null)
  React.useEffect(() => { setTimeout(() => inputRef.current?.focus(), 350) }, [])
  const hits = kw.trim()
    ? markets.filter((m) => m.title.toLowerCase().includes(kw.trim().toLowerCase()))
    : markets
  return (
    <div className="fixed inset-0 z-50 flex flex-col max-w-[430px] mx-auto bg-bg page-enter">
      <div className="flex items-center gap-2 px-3 py-3">
        <div onClick={close} className="press cursor-pointer text-sub inline-flex p-1">
          <Icon name="arrow" size={18} />
        </div>
        <div className="flex-1 flex items-center gap-2 rounded-2xl bg-panel border border-line px-3.5 py-2.5">
          <Icon name="search" size={15} className="text-sub" />
          <input
            ref={inputRef}
            value={kw}
            onChange={(e) => setKw(e.target.value)}
            placeholder="搜索事件, 如: BTC"
            className="flex-1 bg-transparent outline-none text-[14px] text-ink placeholder:text-sub"
          />
          {kw && (
            <div onClick={() => setKw('')} className="press cursor-pointer text-sub text-[12px]">清除</div>
          )}
        </div>
      </div>
      <div className="px-4 text-[11px] text-sub mb-1">
        {kw.trim() ? `找到 ${hits.length} 个相关事件` : '全部事件'}
      </div>
      <div className="flex-1 overflow-y-auto px-2.5 pb-8">
        {hits.map((m) => (
          <MarketCard key={m.id} m={m} onClick={() => { close(); nav('detail', m.id) }} />
        ))}
        {hits.length === 0 && (
          <div className="text-center text-[12px] text-sub py-10">没有匹配的事件</div>
        )}
      </div>
    </div>
  )
}
