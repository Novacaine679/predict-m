import React, { useState, useEffect } from 'react'
import { fmt, Icon } from './ui.jsx'
import { useApp } from './App.jsx'
import { api, getToken } from './api.js'
import { RANKS as MOCK_RANKS } from './data.js'
import { Avatar } from './Detail.jsx'

const fmtEnd = (ts) => new Date(ts).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
const fmtAgo = (t) => {
  const s = Math.floor((Date.now() - new Date(t).getTime()) / 1000)
  if (s < 60) return '刚刚'
  if (s < 3600) return `${Math.floor(s / 60)}分钟前`
  if (s < 86400) return `${Math.floor(s / 3600)}小时前`
  return `${Math.floor(s / 86400)}天前`
}

// 流水类型 → 图标/颜色/名称
const LTYPES = {
  bet: { icon: 'chart', name: '下注', neg: true },
  win: { icon: 'trophy', name: '中奖', pos: true },
  deposit: { icon: 'wallet', name: '充值', pos: true },
  withdraw: { icon: 'wallet', name: '提现', neg: true },
  refund: { icon: 'arrow', name: '退款', pos: true },
  sell: { icon: 'arrow', name: '提前卖出', pos: true },
  task: { icon: 'gift', name: '任务奖励', pos: true },
  admin: { icon: 'gear', name: '系统', pos: true },
}

export function Positions() {
  const { user, nav } = useApp()
  const [rows, setRows] = useState([])
  const [parlays, setParlays] = useState(null)
  const [msg, setMsg] = useState('')
  const [selling, setSelling] = useState(0)
  const load = () => {
    if (!getToken()) return
    api.positions().then(setRows).catch(() => {})
    api.parlays().then(setParlays).catch(() => setParlays([]))
  }
  useEffect(() => { load() }, [])
  const active = rows.filter((r) => r.mstatus === 'live').length
  const profit = rows.filter((r) => r.profit > 0).reduce((s, r) => s + r.profit, 0)

  const sellIt = async (r) => {
    if (selling) return
    setSelling(r.id)
    try {
      const res = await api.sell(r.id)
      setMsg(`已卖出, 回款 ${fmt(res.value)} 积分`)
      load()
    } catch (e) { setMsg(String(e?.message || e)) }
    finally { setSelling(0) }
  }

  return (
    <div className="px-2.5 pb-28 page-enter">
      <div className="rounded-[22px] bg-panel border border-line px-4 py-3.5 mt-2.5">
        <div className="text-[22px] font-extrabold">我的持仓</div>
        <div className="text-[12px] text-sub mt-0.5">余额 {user ? fmt(user.balance) : 0} 积分</div>
      </div>
      <div className="grid grid-cols-2 gap-2 mt-2">
        <div className="rounded-[18px] bg-panel border border-line p-3.5">
          <div className="text-[10px] text-sub">进行中</div>
          <div className="text-[20px] font-extrabold mt-1">{active} 笔</div>
        </div>
        <div className="rounded-[18px] bg-panel border border-line p-3.5">
          <div className="text-[10px] text-sub">已赢奖金</div>
          <div className="text-[20px] font-extrabold mt-1 text-up num-pop">+{fmt(profit)}</div>
        </div>
      </div>
      <div className="text-[13px] font-bold mt-4 mb-2 px-1.5">持仓明细</div>
      {msg && <div className="rounded-2xl bg-gold/10 border border-gold/30 text-gold text-[12px] font-bold text-center py-3 mb-2.5">{msg}</div>}
      {!getToken() && <div className="text-center text-[12px] text-sub py-6">连接钱包后显示持仓</div>}
      {getToken() && rows.length === 0 && <div className="text-center text-[12px] text-sub py-6">暂无持仓, 去下一单吧</div>}
      {rows.map((r) => (
        <div key={r.id} onClick={() => nav('detail', r.market_id)} className="press cursor-pointer rounded-[20px] bg-panel border border-line p-4 mb-2.5">
          <div className="flex items-center justify-between">
            <div className="text-[13px] font-bold truncate flex-1">{r.title}</div>
            <div className={`text-[12px] font-bold ml-2 ${r.mstatus === 'live' ? 'text-gold' : r.status.startsWith('已赢') ? 'text-up' : 'text-sub'}`}>
              {r.status}
            </div>
          </div>
          <div className="text-[11px] text-sub mt-1.5">
            <b className={r.side === 'yes' ? 'text-up' : 'text-down'}>{r.side.toUpperCase()}</b> {fmt(r.amount)} 积分
            {r.mstatus === 'live' && r.expect > 0 && <span className="text-up"> · 若赢得 {fmt(r.expect)}</span>}
            {r.mstatus === 'live' && <span> · {fmtEnd(r.end_time)} 截止</span>}
          </div>
          {r.mstatus === 'live' && r.expect > 0 && (
            <div className="flex items-center justify-between mt-2.5 pt-2.5 border-t border-line/60">
              <div className="text-[10px] text-sub">提前卖出约 <b className="text-pur2">{fmt(Math.floor(r.expect * 0.95))}</b> 积分</div>
              <div
                onClick={(e) => { e.stopPropagation(); sellIt(r) }}
                className={`press cursor-pointer rounded-full px-3.5 py-1.5 text-[11px] font-extrabold ${selling === r.id ? 'bg-panel2 text-sub' : 'bg-pur text-white'}`}
              >
                {selling === r.id ? '卖出中…' : '提前卖出'}
              </div>
            </div>
          )}
        </div>
      ))}

      {/* 串关记录 */}
      <div className="text-[13px] font-bold mt-5 mb-2 px-1.5 flex items-center justify-between">
        <span>串关记录</span>
        {parlays && parlays.length > 0 && <span className="text-[10px] text-sub font-normal">{parlays.length} 单</span>}
      </div>
      {!getToken() && <div className="text-center text-[12px] text-sub py-4">连接钱包后显示串关记录</div>}
      {getToken() && parlays === null && <div className="space-y-2">{[1, 2].map((i) => <div key={i} className="skeleton rounded-2xl h-16" />)}</div>}
      {getToken() && parlays && parlays.length === 0 && <div className="text-center text-[12px] text-sub py-4">暂无串关, 在行情页底部加入串关单</div>}
      {parlays && parlays.map((p) => {
        const stMap = { active: ['待结算', 'text-gold'], won: ['已派彩', 'text-up'], lost: ['未命中', 'text-down'], refunded: ['已退款', 'text-sub'] }
        const [stName, stCls] = stMap[p.status] || stMap.active
        const odds = p.amount > 0 && p.payout > 0 ? (p.payout / p.amount).toFixed(2) : '--'
        return (
          <div key={p.id} className="rounded-[20px] bg-panel border border-line p-4 mb-2.5">
            <div className="flex items-center justify-between">
              <div className="text-[12px] font-extrabold text-pur2">串关 ×{p.legs.length}</div>
              <div className={`text-[11px] font-bold ${stCls}`}>{stName}</div>
            </div>
            <div className="mt-2 space-y-1.5">
              {p.legs.map((lg, i) => (
                <div key={i} onClick={() => nav('detail', lg.market_id)} className="press cursor-pointer flex items-center gap-2 text-[11px]">
                  <b className={`rounded-full px-2 py-0.5 text-[9px] ${lg.side === 'yes' ? 'bg-up/15 text-up' : 'bg-down/15 text-down'}`}>{lg.side.toUpperCase()}</b>
                  <span className="truncate flex-1 text-sub">{lg.title}</span>
                  {lg.result && <span className={lg.result === 'cancel' ? 'text-sub' : lg.result === 'win' ? 'text-up font-bold' : 'text-down font-bold'}>{lg.result === 'cancel' ? '流局' : lg.result === 'win' ? '中' : '负'}</span>}
                </div>
              ))}
            </div>
            <div className="text-[10px] text-sub mt-2.5 pt-2 border-t border-line/60 flex justify-between">
              <span>下注 {fmt(p.amount)} · 赔率 {odds}x</span>
              <span>{p.status === 'won' ? <b className="text-up">+{fmt(p.payout)}</b> : p.status === 'lost' ? <b className="text-down">-{fmt(p.amount)}</b> : ''}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function Rank() {
  const [rows, setRows] = useState(MOCK_RANKS)
  useEffect(() => { api.rank().then(setRows).catch(() => {}) }, [])
  return (
    <div className="px-2.5 pb-28 page-enter">
      <div className="rounded-[22px] bg-panel border border-line px-4 py-3.5 mt-2.5">
        <div className="text-[22px] font-extrabold flex items-center gap-2">
          <Icon name="trophy" size={20} className="text-gold" strokeWidth={2.2} />盈利排行
        </div>
        <div className="text-[12px] text-sub mt-0.5">按累计盈利排序 · 实时更新</div>
      </div>
      <div className="mt-3">
        {rows.map((r, i) => (
          <div key={r.address} className="press cursor-pointer flex items-center gap-3 rounded-[18px] bg-panel border border-line px-4 py-3 mb-2">
            <div className="w-7 text-center font-extrabold text-[14px]">
              <span className={i < 3 ? 'text-gold font-extrabold' : 'text-sub font-bold'}>{i + 1}</span>
            </div>
            <div className="flex-1">
              <div className="text-[13px] font-bold">{(r.address || '').slice(0, 6)}…{(r.address || '').slice(-4)}</div>
              <div className="text-[10px] text-sub">胜率 {r.win}%</div>
            </div>
            <div className="text-[14px] font-extrabold text-up">+{fmt(r.profit)}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function Profile() {
  const { user, login, refresh, nav } = useApp()
  const [tab, setTab] = useState('none') // none | deposit | withdraw | funds
  const [txHash, setTxHash] = useState('')
  const [depAmt, setDepAmt] = useState('')
  const [wdAddr, setWdAddr] = useState('')
  const [wdAmt, setWdAmt] = useState('')
  const [msg, setMsg] = useState('')
  const [funds, setFunds] = useState(null)
  const [ledger, setLedger] = useState(null)
  const [copied, setCopied] = useState(false)
  const [invite, setInvite] = useState(null)
  const [copiedLink, setCopiedLink] = useState(false)
  const [shareImg, setShareImg] = useState(null) // dataURL | 'loading'

  const authed = !!user
  const [logging, setLogging] = useState(false)
  useEffect(() => {
    if (!authed) return
    api.ledger().then(setLedger).catch(() => setLedger([]))
    api.invite().then(setInvite).catch(() => {})
    if (localStorage.getItem('px_open_dep') === '1') {
      localStorage.removeItem('px_open_dep')
      setTab('deposit')
    }
  }, [authed])

  const doLogin = async () => { setLogging(true); setMsg(''); try { await login() } catch (e) { setMsg(String(e?.message || e)) } finally { setLogging(false) } }
  const submitDeposit = async () => {
    try { await api.deposit({ tx_hash: txHash.trim(), amount: Number(depAmt) }); setMsg('已提交, 等待审核上分'); setTxHash(''); setDepAmt(''); refresh(); api.ledger().then(setLedger).catch(() => {}) }
    catch (e) { setMsg(e.message) }
  }
  const submitWithdraw = async () => {
    try { await api.withdraw({ to_address: wdAddr.trim(), amount: Number(wdAmt) }); setMsg('提现申请已提交, 审核后打款'); setWdAddr(''); setWdAmt(''); refresh(); api.ledger().then(setLedger).catch(() => {}) }
    catch (e) { setMsg(e.message) }
  }
  const loadFunds = () => { setTab('funds'); setFunds(null); api.funds().then(setFunds).catch((e) => { setTab('none'); setMsg(String(e?.message || e)) }) }
  const copyAddr = async () => {
    try { await navigator.clipboard.writeText(user.address); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* 忽略 */ }
  }
  const copyText = async (t, fn) => {
    try { await navigator.clipboard.writeText(t); fn(); setTimeout(() => fn(false), 1500) } catch { /* 忽略 */ }
  }

  // 战绩分享卡: canvas 生成 900x1100 图片
  const genShare = () => {
    setShareImg('loading')
    const W = 900, H = 1100
    const cv = document.createElement('canvas')
    cv.width = W; cv.height = H
    const c = cv.getContext('2d')
    const rr = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath() }
    const bg = c.createLinearGradient(0, 0, W, H)
    bg.addColorStop(0, '#1c1926'); bg.addColorStop(0.55, '#14121c'); bg.addColorStop(1, '#0f0d16')
    c.fillStyle = bg; c.fillRect(0, 0, W, H)
    const glow = c.createRadialGradient(W - 120, 120, 10, W - 120, 120, 420)
    glow.addColorStop(0, 'rgba(139,124,240,0.28)'); glow.addColorStop(1, 'rgba(139,124,240,0)')
    c.fillStyle = glow; c.fillRect(0, 0, W, H)
    c.fillStyle = '#8b7cf0'; c.font = 'bold 64px system-ui, sans-serif'; c.textAlign = 'left'
    c.fillText('PREDICT·M', 70, 130)
    c.fillStyle = '#7d7692'; c.font = '30px system-ui, sans-serif'
    c.fillText('预测市场 · 战绩分享', 72, 178)
    // 地址卡
    rr(70, 230, W - 140, 110, 26); c.fillStyle = 'rgba(139,124,240,0.12)'; c.fill()
    c.strokeStyle = 'rgba(139,124,240,0.35)'; c.lineWidth = 2; c.stroke()
    c.fillStyle = '#b9b3cc'; c.font = 'bold 34px ui-monospace, monospace'
    c.fillText(`${user.address.slice(0, 10)}…${user.address.slice(-8)}`, 105, 296)
    // 四宫格
    const stats = [
      [`${profit >= 0 ? '+' : ''}${fmt(profit)}`, '累计盈亏', profit >= 0 ? '#4ade80' : '#f87171'],
      [`${user.winrate}%`, '胜率', '#e8e6f0'],
      [fmt(user.total || 0), '总下注', '#e8e6f0'],
      [`${user.active || 0}笔`, '进行中', '#c9b84c'],
    ]
    stats.forEach((s, i) => {
      const x = 70 + (i % 2) * ((W - 140) / 2 + 0), y = 380 + Math.floor(i / 2) * 170
      const w = (W - 140 - 24) / 2
      rr(x + (i % 2) * 24, y, w, 150, 24)
      c.fillStyle = 'rgba(255,255,255,0.05)'; c.fill()
      c.strokeStyle = 'rgba(255,255,255,0.09)'; c.stroke()
      c.fillStyle = s[2]; c.font = 'bold 52px system-ui, sans-serif'; c.textAlign = 'center'
      c.fillText(s[0], x + (i % 2) * 24 + w / 2, y + 78)
      c.fillStyle = '#8f88a3'; c.font = '26px system-ui, sans-serif'
      c.fillText(s[1], x + (i % 2) * 24 + w / 2, y + 122)
    })
    c.textAlign = 'left'
    c.fillStyle = '#8b7cf0'; c.font = 'bold 34px system-ui, sans-serif'
    c.fillText('met-ai.io', 70, H - 100)
    c.fillStyle = '#6f6885'; c.font = '24px system-ui, sans-serif'
    c.fillText('下一个判断, 就是你最好的仓位', 72, H - 58)
    setShareImg(cv.toDataURL('image/png'))
  }
  const downloadShare = () => {
    if (!shareImg || shareImg === 'loading') return
    const a = document.createElement('a')
    a.href = shareImg; a.download = 'predictm-share.png'
    a.click()
  }

  const profit = Number(user?.profit || 0)
  const short = (s, a = 10, b = 8) => (s ? s.slice(0, a) + '…' + s.slice(-b) : '')

  return (
    <div className="px-2.5 pb-28 page-enter">
      {/* 账户主卡 */}
      <div className="relative overflow-hidden rounded-[24px] border border-line mt-2.5 px-4 py-5"
        style={{ background: 'linear-gradient(135deg, rgba(139,124,240,0.22) 0%, #262233 55%, #1e1b29 100%)' }}>
        <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-pur/15 blur-2xl pointer-events-none" />
        <div className="flex items-center gap-3 relative">
          {authed ? <Avatar addr={user.address} size={46} /> : (
            <div className="w-12 h-12 rounded-full bg-pur/30 grid place-items-center text-pur2"><Icon name="user" size={22} /></div>
          )}
          <div className="flex-1 min-w-0">
            <div className="text-[15px] font-extrabold truncate">{authed ? `${user.address.slice(0, 8)}…${user.address.slice(-4)}` : '未登录'}</div>
            <div className="text-[10px] text-sub">{authed ? 'PREDICT·M 积分账户' : '连接钱包自动注册'}</div>
          </div>
          {authed && (
            <div onClick={copyAddr} className="press cursor-pointer rounded-xl bg-black/25 px-2.5 py-1.5 text-[10px] font-bold text-pur2">
              {copied ? '✓ 已复制' : '复制'}
            </div>
          )}
        </div>
        <div className="mt-5 relative">
          <div className="text-[10px] text-sub">积分余额 (1 积分 = 1 USDT)</div>
          <div className="text-[32px] font-extrabold num-pop leading-tight">{authed ? fmt(user.balance) : '--'}</div>
        </div>
        {authed ? (
          <div className="flex gap-2 mt-4 relative">
            <div onClick={() => setTab(tab === 'deposit' ? 'none' : 'deposit')} className="press cursor-pointer flex-1 rounded-2xl bg-pur text-white text-center py-3 font-extrabold text-[14px]">充值</div>
            <div onClick={() => setTab(tab === 'withdraw' ? 'none' : 'withdraw')} className="press cursor-pointer flex-1 rounded-2xl bg-black/25 border border-line text-center py-3 font-extrabold text-[14px]">提现</div>
          </div>
        ) : (
          <div onClick={doLogin} className={`press cursor-pointer rounded-2xl bg-pur text-white text-center py-3.5 mt-4 font-extrabold text-[15px] relative ${logging ? 'opacity-60' : ''}`}>
            {logging ? '钱包连接中…' : '连接钱包登录'}
          </div>
        )}
      </div>

      {/* 战绩统计 */}
      {authed && (
        <div className="grid grid-cols-4 gap-2 mt-2.5">
          {[
            [`${profit >= 0 ? '+' : ''}${fmt(profit)}`, '累计盈亏', profit > 0 ? 'text-up' : profit < 0 ? 'text-down' : ''],
            [`${user.winrate}%`, '胜率', ''],
            [fmt(user.total || 0), '总下注', ''],
            [`${user.active || 0}笔`, '进行中', ''],
          ].map(([v, k, c]) => (
            <div key={k} className="rounded-[18px] bg-panel border border-line py-3 text-center">
              <div className={`text-[14px] font-extrabold num-pop ${c}`}>{v}</div>
              <div className="text-[9px] text-sub mt-0.5">{k}</div>
            </div>
          ))}
        </div>
      )}

      {/* 邀请返佣 */}
      {authed && invite && (
        <div className="relative overflow-hidden rounded-[20px] border border-line mt-3 p-4"
          style={{ background: 'linear-gradient(135deg, rgba(201,184,76,0.14) 0%, #211d2c 60%, #1a1724 100%)' }}>
          <div className="absolute -top-8 -right-8 w-32 h-32 rounded-full bg-gold/10 blur-2xl pointer-events-none" />
          <div className="flex items-center gap-2 relative">
            <Icon name="gift" size={17} className="text-gold" />
            <div className="text-[13px] font-extrabold">邀请好友 · 永久返佣</div>
          </div>
          <div className="mt-3 rounded-2xl bg-black/25 border border-line px-3.5 py-3 relative">
            <div className="text-[9px] text-sub">我的邀请码</div>
            <div className="flex items-center justify-between mt-1">
              <div className="text-[22px] font-extrabold tracking-[0.2em] text-gold">{invite.code}</div>
              <div onClick={() => copyText(invite.code, setCopiedLink)} className="press cursor-pointer rounded-full bg-gold/20 text-gold px-3 py-1.5 text-[10px] font-extrabold">
                {copiedLink ? '✓ 已复制' : '复制'}
              </div>
            </div>
            <div className="flex items-center justify-between mt-2.5 pt-2.5 border-t border-line/60">
              <div className="text-[10px] text-sub break-all flex-1 mr-2">https://met-ai.io/?ref={invite.code}</div>
              <div onClick={() => copyText(`https://met-ai.io/?ref=${invite.code}`, setCopiedLink)} className="press cursor-pointer rounded-full bg-panel2 px-3 py-1.5 text-[10px] font-bold text-pur2 shrink-0">复制链接</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-2.5 relative">
            <div className="rounded-2xl bg-black/20 px-3 py-2.5">
              <div className="text-[9px] text-sub">已邀请</div>
              <div className="text-[16px] font-extrabold mt-0.5">{invite.invited.length} 人</div>
            </div>
            <div className="rounded-2xl bg-black/20 px-3 py-2.5">
              <div className="text-[9px] text-sub">累计返佣</div>
              <div className="text-[16px] font-extrabold mt-0.5 text-gold">+{fmt(invite.commission_total)}</div>
            </div>
          </div>
          <div className="text-[9px] text-sub mt-2.5 relative">好友充值返 {Math.round((invite.pct?.deposit || 0) * 100)}% · 好友每笔下注返 {Math.round((invite.pct?.bet || 0) * 100)}% · 永久有效</div>
          {invite.commission_list.length > 0 && (
            <div className="mt-2 divide-y divide-line/50 relative">
              {invite.commission_list.slice(0, 5).map((cm, i) => (
                <div key={i} className="flex items-center justify-between py-1.5 text-[10px]">
                  <span className="text-sub">{short(cm.address, 6, 4)} · {cm.note}</span>
                  <span className="font-bold text-gold">+{fmt(Number(cm.amount))}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 功能菜单 */}
      {authed && (
        <div className="rounded-[20px] bg-panel border border-line mt-3 divide-y divide-line">
          {[
            ['list', '资金流水', '充值与提现记录', loadFunds],
            ['chart', '持仓明细', '进行中的下注', () => nav('positions')],
            ['trophy', '盈利排行', '看看谁赚最多', () => nav('rank')],
            ['share', '分享战绩', '生成你的专属战绩卡', genShare],
            ['globe', '全部市场', '浏览进行中的事件', () => nav('home')],
          ].map(([ic, name, sub, fn]) => (
            <div key={name} onClick={fn} className="press cursor-pointer flex items-center px-4 py-3.5">
              <span className="mr-3 text-pur inline-flex"><Icon name={ic} size={17} /></span>
              <span className="flex-1">
                <span className="block text-[13px] font-bold">{name}</span>
                <span className="block text-[10px] text-sub mt-0.5">{sub}</span>
              </span>
              <span className="text-sub inline-flex"><Icon name="arrow" size={14} /></span>
            </div>
          ))}
        </div>
      )}

      {/* 最近动态 */}
      {authed && (
        <div className="rounded-[20px] bg-panel border border-line mt-3 p-4">
          <div className="flex items-center justify-between mb-1">
            <div className="text-[13px] font-bold">最近动态</div>
            <div onClick={loadFunds} className="press cursor-pointer text-[10px] text-pur2 font-bold">全部流水 ›</div>
          </div>
          {!ledger ? (
            <div className="space-y-2 mt-2">{[1, 2, 3].map((i) => <div key={i} className="skeleton rounded-2xl h-10" />)}</div>
          ) : ledger.length === 0 ? (
            <div className="text-center text-[11px] text-sub py-5">暂无动态, 去下一单吧</div>
          ) : (
            <div className="divide-y divide-line/60">
              {ledger.slice(0, 6).map((l, i) => {
                const t = LTYPES[l.type] || LTYPES.admin
                const neg = Number(l.amount) < 0
                return (
                  <div key={i} className="flex items-center gap-3 py-2.5">
                    <div className={`w-8 h-8 rounded-full grid place-items-center shrink-0 ${neg ? 'bg-down/15 text-down' : 'bg-up/15 text-up'}`}>
                      <Icon name={t.icon} size={15} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[12px] font-bold truncate">{t.name}{l.note ? ` · ${l.note}` : ''}</div>
                      <div className="text-[9px] text-sub">{fmtAgo(l.created_at)}</div>
                    </div>
                    <div className={`text-[13px] font-extrabold num-pop ${neg ? 'text-down' : 'text-up'}`}>
                      {neg ? '' : '+'}{fmt(Number(l.amount))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {shareImg && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center max-w-[430px] mx-auto bg-black/75 px-6" onClick={() => setShareImg(null)}>
          <div className="text-[13px] font-bold text-white/90 mb-3">保存图片, 分享给你的朋友</div>
          {shareImg === 'loading' ? (
            <div className="w-64 h-80 rounded-3xl skeleton" />
          ) : (
            <img src={shareImg} alt="战绩卡" className="w-full max-w-[300px] rounded-3xl border border-line shadow-2xl" onClick={(e) => e.stopPropagation()} />
          )}
          <div className="flex gap-2.5 mt-4 w-full max-w-[300px]">
            <div onClick={downloadShare} className={`press cursor-pointer flex-1 rounded-2xl bg-pur text-white text-center py-3.5 font-extrabold text-[14px] ${shareImg === 'loading' ? 'opacity-40 pointer-events-none' : ''}`}>保存图片</div>
            <div onClick={() => setShareImg(null)} className="press cursor-pointer flex-1 rounded-2xl bg-panel border border-line text-center py-3.5 font-extrabold text-[14px]">关闭</div>
          </div>
        </div>
      )}

      {msg && <div className="text-center text-[12px] text-gold mt-3">{msg}</div>}

      {authed && tab === 'deposit' && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end max-w-[430px] mx-auto">
          <div className="sheet-mask absolute inset-0 bg-black/60" onClick={() => setTab('none')} />
          <div className="sheet-body relative rounded-t-[28px] bg-panel border-t border-line p-5 pb-8">
            <div className="w-10 h-1 rounded-full bg-line mx-auto mb-4" />
            <div className="text-[16px] font-extrabold text-center">充值 USDT</div>
            <div className="text-[11px] text-sub text-center mt-1">向平台地址转 USDT (BSC 链), 然后提交交易哈希</div>
            <div className="rounded-xl bg-panel2 px-3 py-2.5 mt-4 text-[12px] text-pur2 break-all select-all">
              {user.deposit_address || '平台地址待配置'}
            </div>
            <input value={txHash} onChange={(e) => setTxHash(e.target.value)} placeholder="交易哈希 0x…" className="w-full bg-panel2 border border-line rounded-xl px-3 py-3 mt-2 text-[13px] outline-none" />
            <input value={depAmt} onChange={(e) => setDepAmt(e.target.value.replace(/[^\d]/g, ''))} placeholder="金额 (USDT)" inputMode="numeric" className="w-full bg-panel2 border border-line rounded-xl px-3 py-3 mt-2 text-[13px] outline-none" />
            <div onClick={submitDeposit} className="press cursor-pointer rounded-2xl bg-pur text-white text-center py-4 mt-4 font-extrabold text-[15px]">提交审核</div>
          </div>
        </div>
      )}

      {authed && tab === 'withdraw' && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end max-w-[430px] mx-auto">
          <div className="sheet-mask absolute inset-0 bg-black/60" onClick={() => setTab('none')} />
          <div className="sheet-body relative rounded-t-[28px] bg-panel border-t border-line p-5 pb-8">
            <div className="w-10 h-1 rounded-full bg-line mx-auto mb-4" />
            <div className="text-[16px] font-extrabold text-center">提现 USDT</div>
            <div className="text-[11px] text-sub text-center mt-1">最低 10 USDT, 审核后人工打款到该地址</div>
            <input value={wdAddr} onChange={(e) => setWdAddr(e.target.value)} placeholder="收款地址 0x… (BSC)" className="w-full bg-panel2 border border-line rounded-xl px-3 py-3 mt-4 text-[13px] outline-none" />
            <input value={wdAmt} onChange={(e) => setWdAmt(e.target.value.replace(/[^\d]/g, ''))} placeholder="金额 (USDT)" inputMode="numeric" className="w-full bg-panel2 border border-line rounded-xl px-3 py-3 mt-2 text-[13px] outline-none" />
            <div onClick={submitWithdraw} className="press cursor-pointer rounded-2xl bg-down text-white text-center py-4 mt-4 font-extrabold text-[15px]">申请提现</div>
          </div>
        </div>
      )}

      {authed && tab === 'funds' && (
        <div className="fixed inset-0 z-50 flex flex-col max-w-[430px] mx-auto bg-bg page-enter">
          <div className="flex items-center gap-2 px-3 py-3">
            <div onClick={() => setTab('none')} className="press cursor-pointer text-sub inline-flex p-1">
              <Icon name="arrow" size={18} />
            </div>
            <div className="text-[15px] font-extrabold">资金流水</div>
          </div>
          <div className="flex-1 overflow-y-auto px-4 pb-8">
          {!funds ? (
            <div className="space-y-2 mt-2">
              {[1, 2, 3].map((i) => <div key={i} className="skeleton rounded-2xl h-12" />)}
            </div>
          ) : (<>
          <div className="text-[13px] font-bold mb-2 mt-1">最近充值</div>
          {funds.deposits.length === 0 && <div className="text-[11px] text-sub mb-3">暂无记录</div>}
          {funds.deposits.map((d) => (
            <div key={d.id} className="flex justify-between text-[12px] py-1.5 border-b border-line">
              <span className="text-sub">{short(d.tx_hash, 8, 6)}</span>
              <span>{fmt(d.amount)} USDT</span>
              <span className={d.status === 'approved' ? 'text-up' : d.status === 'rejected' ? 'text-down' : 'text-gold'}>
                {{ pending: '待审核', approved: '已到账', rejected: '已拒绝' }[d.status]}
              </span>
            </div>
          ))}
          <div className="text-[13px] font-bold mt-4 mb-2">最近提现</div>
          {funds.withdrawals.length === 0 && <div className="text-[11px] text-sub">暂无记录</div>}
          {funds.withdrawals.map((w) => (
            <div key={w.id} className="flex justify-between text-[12px] py-1.5 border-b border-line">
              <span className="text-sub">{short(w.to_address, 8, 6)}</span>
              <span>{fmt(w.amount)} USDT</span>
              <span className={w.status === 'approved' ? 'text-up' : w.status === 'rejected' ? 'text-down' : 'text-gold'}>
                {{ pending: '审核中', approved: '已打款', rejected: '已驳回' }[w.status]}
              </span>
            </div>
          ))}
          </>)}
          </div>
        </div>
      )}
    </div>
  )
}
