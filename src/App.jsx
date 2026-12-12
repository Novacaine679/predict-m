import React, { useState, useEffect, useCallback, createContext, useContext } from 'react'
import Home from './Home.jsx'
import Detail from './Detail.jsx'
import { Positions, Rank, Profile } from './Tabs.jsx'
import { MARKETS as MOCK_MARKETS } from './data.js'
import { Icon } from './ui.jsx'
import { api, getToken, walletLogin, logout } from './api.js'
import SlipBar from './Slip.jsx'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

const TABS = [
  { key: 'home', icon: 'home', label: '市场' },
  { key: 'positions', icon: 'chart', label: '持仓' },
  { key: 'rank', icon: 'trophy', label: '排行' },
  { key: 'profile', icon: 'user', label: '我的' },
]

export default function App() {
  const [route, setRoute] = useState({ name: 'home' })
  const [pageKey, setPageKey] = useState(0)
  const [user, setUser] = useState(null) // {address, balance, ...}
  const [markets, setMarkets] = useState(MOCK_MARKETS)
  const [stats, setStats] = useState({ vol24: 2400000, live: MOCK_MARKETS.length, users: 12847, fresh: 9, rake: 0.03 })
  const [online, setOnline] = useState(false)
  const [slip, setSlip] = useState([]) // 串关单 [{market_id, side, title}]
  const [notifUnread, setNotifUnread] = useState(0)

  const nav = (name, id) => { setRoute({ name, id }); setPageKey((k) => k + 1) }

  // 邀请码: URL 带 ?ref= 时存本地, 注册时上报
  useEffect(() => {
    const ref = new URLSearchParams(location.search).get('ref')
    if (ref) localStorage.setItem('px_ref', ref.toUpperCase())
  }, [])

  const loadNotifs = useCallback(async () => {
    if (!getToken()) { setNotifUnread(0); return }
    try { const r = await api.notifications(); setNotifUnread(r.unread) } catch { /* 忽略 */ }
  }, [])

  const addToSlip = (leg) => setSlip((s) => {
    const rest = s.filter((x) => x.market_id !== leg.market_id)
    return [...rest, leg].slice(-4)
  })
  const removeFromSlip = (marketId) => setSlip((s) => s.filter((x) => x.market_id !== marketId))
  const clearSlip = () => setSlip([])

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); return }
    try { setUser(await api.me()) } catch { logout(); setUser(null) }
  }, [])

  const toggleFav = async (id) => {
    if (!getToken()) return false
    try {
      const r = await api.favorite(id)
      setMarkets((ms) => ms.map((m) => (m.id === id ? { ...m, fav: r.fav } : m)))
      return r.fav
    } catch { return null }
  }

  const loadMarkets = useCallback(async () => {
    try {
      const rows = await api.markets()
      setOnline(true)
      setMarkets(rows.map((m) => ({
        id: m.id, title: m.title, rule: m.rule, cat: m.cat, icon: m.icon, image: m.image,
        featured: !!m.featured, status: m.status, result: m.result,
        end: Number(m.end_time), poolYes: Number(m.pool_yes), poolNo: Number(m.pool_no),
        people: m.people, trend: m.trend, myYes: Number(m.my_yes), myNo: Number(m.my_no),
        fav: !!m.is_fav,
      })))
    } catch { setOnline(false) }
  }, [])

  useEffect(() => {
    refresh(); loadMarkets(); loadNotifs()
    const loadStats = () => api.stats().then(setStats).catch(() => {})
    loadStats()
    const t = setInterval(() => { loadMarkets(); loadStats(); loadNotifs() }, 15000)
    return () => clearInterval(t)
  }, [refresh, loadMarkets, loadNotifs])

  const login = async () => { await walletLogin(); await refresh(); await loadMarkets() }

  const onBet = (id, side, amt) => {
    setMarkets((ms) => ms.map((m) => (m.id === id ? { ...m, poolYes: side === 'YES' ? m.poolYes + amt : m.poolYes, poolNo: side === 'NO' ? m.poolNo + amt : m.poolNo } : m)))
    refresh()
  }

  const showTab = route.name !== 'detail'
  const activeTab = route.name === 'detail' ? 'home' : route.name

  return (
    <Ctx.Provider value={{ nav, user, refresh, login, markets, stats, online, slip, addToSlip, removeFromSlip, clearSlip, notifUnread, loadNotifs, toggleFav }}>
      <div className="min-h-screen max-w-[430px] mx-auto relative bg-bg">
        <div key={pageKey}>
          {route.name === 'home' && <Home />}
          {route.name === 'detail' && <Detail id={route.id} onBet={onBet} />}
          {route.name === 'positions' && <Positions />}
          {route.name === 'rank' && <Rank />}
          {route.name === 'profile' && <Profile />}
        </div>

        {showTab && (
          <div className="fixed bottom-3 left-0 right-0 max-w-[430px] mx-auto px-4 z-40">
            <SlipBar />
            <div className="flex items-center rounded-[26px] bg-panel/95 backdrop-blur border border-line py-2 px-2 shadow-2xl shadow-black/60">
              {TABS.map((t) => {
                const active = activeTab === t.key
                return (
                  <div key={t.key} onClick={() => nav(t.key)} className="press cursor-pointer flex-1 flex justify-center py-1">
                    <div className={`flex items-center justify-center h-10 rounded-full transition-all duration-500 ease-[cubic-bezier(.22,1,.36,1)] ${active ? 'bg-pur/20 px-4' : 'px-3'}`}>
                      <span className={`transition-all duration-500 ease-[cubic-bezier(.22,1,.36,1)] inline-flex ${active ? 'text-pur scale-110' : 'text-sub'}`}>
                        <Icon name={t.icon} size={19} strokeWidth={active ? 2.3 : 1.8} />
                      </span>
                      <span className={`text-[12px] font-bold whitespace-nowrap overflow-hidden transition-all duration-500 ease-[cubic-bezier(.22,1,.36,1)] ${active ? 'text-pur max-w-[44px] opacity-100 ml-0' : 'text-sub max-w-0 opacity-0 -ml-1.5'}`}>
                        {t.label}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </Ctx.Provider>
  )
}
