// API 客户端：钱包签名登录 + 数据接口（接口不通时前端用模拟数据兜底）
import { BrowserProvider } from 'ethers'

const TOKEN_KEY = 'px_token'
export const getToken = () => localStorage.getItem(TOKEN_KEY) || ''
export const logout = () => localStorage.removeItem(TOKEN_KEY)

async function req(path, body, method) {
  const r = await fetch(path, {
    method: method || (body ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) throw new Error(j.error || `请求失败 ${r.status}`)
  return j
}

// 钱包签名登录（兼容 OKX / MetaMask 等各种注入方式）
export async function walletLogin() {
  const eth = window.okxwallet || window.ethereum
  if (!eth) throw new Error('未检测到钱包, 请用 OKX 或 MetaMask 浏览器打开本站')
  try { await eth.request({ method: 'eth_requestAccounts' }) } catch { /* 用户可能已授权 */ }
  const provider = new BrowserProvider(eth)
  const signer = await provider.getSigner()
  const address = (await signer.getAddress()).toLowerCase()
  const ref = new URLSearchParams(location.search).get('ref') || localStorage.getItem('px_ref') || ''
  const { message } = await req('/api/auth/nonce', { address, ref })
  const signature = await signer.signMessage(message)
  const res = await req('/api/auth/login', { address, signature })
  localStorage.setItem(TOKEN_KEY, res.token)
  return res
}

export const api = {
  me: () => req('/api/me'),
  stats: () => req('/api/stats'),
  markets: () => req('/api/markets'),
  detail: (id) => req(`/api/markets/${id}`),
  comments: (id) => req(`/api/markets/${id}/comments`),
  postComment: (id, content) => req(`/api/markets/${id}/comments`, { content }),
  bet: (body) => req('/api/bet', body),
  positions: () => req('/api/positions'),
  rank: () => req('/api/rank'),
  deposit: (body) => req('/api/deposit', body),
  withdraw: (body) => req('/api/withdraw', body),
  funds: () => req('/api/funds'),
  ledger: () => req('/api/ledger'),
  notifications: () => req('/api/notifications'),
  readNotifications: () => req('/api/notifications/read', {}),
  favorite: (id) => req(`/api/markets/${id}/favorite`, {}),
  tasks: () => req('/api/tasks'),
  claimTask: (key) => req('/api/tasks/claim', { key }),
  invite: () => req('/api/invite'),
  parlay: (body) => req('/api/parlay', body),
  parlays: () => req('/api/parlays'),
  sell: (id) => req(`/api/positions/${id}/sell`, {}),
  likeComment: (id) => req(`/api/comments/${id}/like`, {}),
}
