// 模拟数据（第二阶段接后端 API 后替换）
export const MARKETS = [
  {
    id: 1, icon: 'bolt', cat: '加密', featured: true,
    title: 'BTC 2026年12月31日能否突破 150,000 USDT?',
    rule: '以币安现货12月31日 24:00 (UTC+8) 收盘价为准',
    end: Date.now() + 19 * 86400e3,
    poolYes: 930, poolNo: 500, people: 236,
    trend: [55, 57, 54, 60, 62, 61, 65],
    status: 'live',
  },
  {
    id: 2, icon: 'landmark', cat: '时政',
    title: '美联储12月会议会宣布降息吗?',
    rule: '以 FOMC 官方公布利率决议为准',
    end: Date.now() + 6 * 86400e3,
    poolYes: 155, poolNo: 213, people: 88,
    trend: [48, 45, 48, 42, 44, 40, 42],
    status: 'live',
  },
  {
    id: 3, icon: 'ball', cat: '体育',
    title: '世界杯决赛总进球数会超过 2.5 吗?',
    rule: '以官方全场比分（含加时，不含点球）为准',
    end: Date.now() + 18 * 3600e3,
    poolYes: 363, poolNo: 149, people: 142,
    trend: [60, 63, 68, 70, 69, 72, 71],
    status: 'live',
  },
  {
    id: 4, icon: 'game', cat: '游戏',
    title: '黑神话DLC年内销量破 500万?',
    rule: '以官方公布或权威数据平台统计为准',
    end: Date.now() + 21 * 86400e3,
    poolYes: 37, poolNo: 60, people: 41,
    trend: [42, 40, 39, 41, 37, 39, 38],
    status: 'live',
  },
  {
    id: 5, icon: 'film', cat: '娱乐',
    title: '贺岁档票房冠军会超过 40亿吗?',
    rule: '以猫眼/灯塔专业版最终累计票房为准',
    end: Date.now() + 30 * 86400e3,
    poolYes: 112, poolNo: 92, people: 67,
    trend: [50, 52, 54, 53, 55, 56, 55],
    status: 'live',
  },
]

export const RANKS = [
  { address: '0x7f3a5b889d12e4a6b3c7f90123456789c21', profit: 48210, win: 68 },
  { address: '0xb81de33445f67a89b0c1d2e3f4a5b644e7', profit: 35680, win: 61 },
  { address: '0x29c6a07b81c92d3e4f5a6b7c8d9e0a0f3', profit: 29840, win: 72 },
  { address: '0xe4551c23d4e5f6a7b8c9d0e1f2a3b17bd', profit: 22015, win: 55 },
  { address: '0x63a94d5e6f7a8b9c0d1e2f3a4b5c8e0', profit: 18760, win: 59 },
  { address: '0x1f772a3b4c5d6e7f8a9b0c1d2e3f3d92', profit: 15430, win: 52 },
  { address: '0x9d02b3c4d5e6f7a8b9c0d1e2f3a6b1a', profit: 12085, win: 57 },
  { address: '0x4ac3d4e5f6a7b8c9d0e1f2a3b4c5f5d8', profit: 9410, win: 49 },
  { address: '0x77e1f2a3b4c5d6e7f8a9b0c1d2e328c4', profit: 6720, win: 51 },
  { address: '0xc2b803c4d5e6f7a8b9c0d1e2f3a490aa', profit: 4150, win: 46 },
]

export const TICKER = [
  { t: 'BTC突破15万', side: 'YES', chg: 2.1 },
  { t: '美联储降息', side: 'NO', chg: 0.8 },
  { t: 'BNB涨3%', side: 'YES', chg: 4.5 },
  { t: '决赛进球2.5+', side: 'YES', chg: 1.2 },
  { t: '黑神话DLC 500万', side: 'NO', chg: 0.6 },
]

export const yesPct = (m) => (m.poolYes + m.poolNo === 0 ? 50 : Math.round((m.poolYes / (m.poolYes + m.poolNo)) * 100))
export const fmtTime = (ts) => {
  const d = Math.floor((ts - Date.now()) / 86400e3)
  if (d >= 1) return `${d}天后截止`
  const h = Math.floor((ts - Date.now()) / 3600e3)
  if (h >= 1) return `${h}小时后截止`
  return `${Math.max(1, Math.floor((ts - Date.now()) / 60e3))}分钟后截止`
}
export const fmt = (n) => n.toLocaleString('en-US')

// 分类元数据: 中文名 -> { 线性图标, 封面图 }
export const CATMETA = {
  '加密': { icon: 'bolt', img: '/images/cat_crypto.png' },
  '时政': { icon: 'landmark', img: '/images/cat_politics.png' },
  '政治': { icon: 'landmark', img: '/images/cat_politics.png' },
  '体育': { icon: 'ball', img: '/images/cat_sports.png' },
  '科技': { icon: 'cpu', img: '/images/cat_tech.png' },
  '财经': { icon: 'chart', img: '/images/cat_finance.png' },
  '娱乐': { icon: 'film', img: '/images/cat_fun.png' },
  '游戏': { icon: 'game', img: '/images/cat_game.png' },
  '社会': { icon: 'users', img: '/images/cat_society.png' },
  '国际': { icon: 'globe', img: '/images/cat_world.png' },
  'AI': { icon: 'bot', img: '/images/cat_ai.png' },
}
export const catImg = (cat) => (CATMETA[cat] || CATMETA['加密']).img
export const catIcon = (cat) => (CATMETA[cat] || CATMETA['加密']).icon
