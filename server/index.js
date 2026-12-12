// PREDICT·M 后端：钱包签名登录 + 积分账目 + 池子式预测市场
import express from 'express'
import mysql from 'mysql2/promise'
import jwt from 'jsonwebtoken'
import cors from 'cors'
import dotenv from 'dotenv'
import { verifyMessage, getAddress } from 'ethers'
import { createRequire } from 'module'

dotenv.config()
const require = createRequire(import.meta.url)
const app = express()
app.use(cors())
app.use(express.json({ limit: '1mb' }))

const PORT = Number(process.env.PORT || 9630)
const JWT_SECRET = process.env.JWT_SECRET
const RAKE = Number(process.env.RAKE || 0.03)

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  allowPublicKeyRetrieval: true,
})
const q = (sql, p = []) => pool.query(sql, p).then(([r]) => r)

// ---------- 初始化表 ----------
async function init() {
  await q(`CREATE TABLE IF NOT EXISTS users(
    id INT AUTO_INCREMENT PRIMARY KEY,
    address VARCHAR(42) UNIQUE NOT NULL,
    nonce VARCHAR(32) NOT NULL,
    balance BIGINT NOT NULL DEFAULT 0,
    is_admin TINYINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`)
  await q(`CREATE TABLE IF NOT EXISTS markets(
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    rule VARCHAR(500) DEFAULT '',
    cat VARCHAR(20) DEFAULT '加密',
    icon VARCHAR(30) DEFAULT 'bolt',
    end_time BIGINT NOT NULL,
    status ENUM('live','settled','cancelled') DEFAULT 'live',
    result ENUM('yes','no') NULL,
    featured TINYINT DEFAULT 0,
    image VARCHAR(500) DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`)
  const hasImg = await q(`SELECT COUNT(*) c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='markets' AND COLUMN_NAME='image'`, [process.env.DB_NAME])
  if (!hasImg[0].c) await q(`ALTER TABLE markets ADD COLUMN image VARCHAR(500) DEFAULT ''`)
  const hasDesc = await q(`SELECT COUNT(*) c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='markets' AND COLUMN_NAME='description'`, [process.env.DB_NAME])
  if (!hasDesc[0].c) await q(`ALTER TABLE markets ADD COLUMN description TEXT`)
  await q(`CREATE TABLE IF NOT EXISTS comments(
    id INT AUTO_INCREMENT PRIMARY KEY,
    market_id INT NOT NULL,
    user_id INT NOT NULL,
    content VARCHAR(500) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX(market_id))`)
  // ---------- v2 功能扩展 ----------
  const cl2 = await q(`SELECT COUNT(*) c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='comments' AND COLUMN_NAME='likes'`, [process.env.DB_NAME])
  if (!cl2[0].c) await q(`ALTER TABLE comments ADD COLUMN likes INT DEFAULT 0, ADD COLUMN pinned TINYINT DEFAULT 0`)
  const rc2 = await q(`SELECT COUNT(*) c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='users' AND COLUMN_NAME='ref_code'`, [process.env.DB_NAME])
  if (!rc2[0].c) await q(`ALTER TABLE users ADD COLUMN ref_code VARCHAR(10) DEFAULT '', ADD COLUMN referred_by INT DEFAULT 0`)
  const ext2 = await q(`SELECT COUNT(*) c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='markets' AND COLUMN_NAME='ext_id'`, [process.env.DB_NAME])
  if (!ext2[0].c) await q(`ALTER TABLE markets ADD COLUMN ext_id VARCHAR(50) DEFAULT ''`)
  const bst = await q(`SELECT COLUMN_TYPE t FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='bets' AND COLUMN_NAME='status'`, [process.env.DB_NAME])
  if (bst[0] && !String(bst[0].t).includes('house')) await q(`ALTER TABLE bets MODIFY status ENUM('active','won','lost','refunded','house') DEFAULT 'active'`)
  await q(`UPDATE users SET ref_code=UPPER(SUBSTRING(MD5(RAND()),1,6)) WHERE ref_code=''`)
  await q(`CREATE TABLE IF NOT EXISTS favorites(user_id INT NOT NULL, market_id INT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY uk_fav(user_id, market_id))`)
  await q(`CREATE TABLE IF NOT EXISTS notifications(id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, type VARCHAR(20) DEFAULT 'info', title VARCHAR(120) NOT NULL, body VARCHAR(255) DEFAULT '', market_id INT DEFAULT 0, is_read TINYINT DEFAULT 0, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(user_id))`)
  await q(`CREATE TABLE IF NOT EXISTS commissions(id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, from_id INT DEFAULT 0, amount BIGINT NOT NULL, note VARCHAR(255) DEFAULT '', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(user_id))`)
  await q(`CREATE TABLE IF NOT EXISTS newbie_tasks(user_id INT NOT NULL, task_key VARCHAR(30) NOT NULL, claimed TINYINT DEFAULT 0, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id, task_key))`)
  await q(`CREATE TABLE IF NOT EXISTS parlays(id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, legs JSON NOT NULL, amount BIGINT NOT NULL, payout BIGINT NOT NULL, status ENUM('active','won','lost','refunded') DEFAULT 'active', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(user_id))`)
  await q(`CREATE TABLE IF NOT EXISTS comment_likes(comment_id INT NOT NULL, user_id INT NOT NULL, UNIQUE KEY uk_cl(comment_id, user_id))`)
  await q(`CREATE TABLE IF NOT EXISTS bets(
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    market_id INT NOT NULL,
    side ENUM('yes','no') NOT NULL,
    amount BIGINT NOT NULL,
    status ENUM('active','won','lost','refunded') DEFAULT 'active',
    payout BIGINT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX(user_id), INDEX(market_id))`)
  await q(`CREATE TABLE IF NOT EXISTS ledger(
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    type VARCHAR(20) NOT NULL,
    amount BIGINT NOT NULL,
    note VARCHAR(255) DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX(user_id))`)
  await q(`CREATE TABLE IF NOT EXISTS deposits(
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    tx_hash VARCHAR(100) NOT NULL,
    amount BIGINT NOT NULL,
    status ENUM('pending','approved','rejected') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`)
  await q(`CREATE TABLE IF NOT EXISTS withdrawals(
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    to_address VARCHAR(42) NOT NULL,
    amount BIGINT NOT NULL,
    status ENUM('pending','approved','rejected') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`)
  await q(`CREATE TABLE IF NOT EXISTS settings(
    skey VARCHAR(50) PRIMARY KEY,
    sval VARCHAR(500) DEFAULT '')`)
  await q(`INSERT IGNORE INTO settings(skey,sval) VALUES('rake','${RAKE}'),('deposit_address','${process.env.DEPOSIT_ADDRESS || ''}'),('ref_deposit_pct','0.05'),('ref_bet_pct','0.01'),('sell_margin','0.05'),('pm_auto','0')`)
  // 初始管理员
  const admins = (process.env.ADMIN_ADDRESSES || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
  for (const a of admins) {
    await q(`INSERT INTO users(address,nonce,is_admin) VALUES(?,?,1) ON DUPLICATE KEY UPDATE is_admin=1`, [a, Math.random().toString(36).slice(2, 10)])
  }
  console.log('DB ready')
}

// ---------- 工具 ----------
const randNonce = () => Math.random().toString(36).slice(2, 10)
const auth = (req, res, next) => {
  const t = (req.headers.authorization || '').replace(/^Bearer /, '')
  try { req.user = jwt.verify(t, JWT_SECRET) } catch { return res.status(401).json({ error: '未登录' }) }
  next()
}
const adminOnly = async (req, res, next) => {
  const u = await q(`SELECT is_admin FROM users WHERE id=?`, [req.user.uid])
  if (!u[0]?.is_admin) return res.status(403).json({ error: '无权限' })
  next()
}
// 可选登录：有 token 就解析，没有就匿名
const optionalAuth = (req, res, next) => {
  const t = (req.headers.authorization || '').replace(/^Bearer /, '')
  req.user = { uid: 0 }
  if (t) { try { req.user = jwt.verify(t, JWT_SECRET) } catch { /* 匿名 */ } }
  next()
}
const setting = async (k) => (await q(`SELECT sval FROM settings WHERE skey=?`, [k]))[0]?.sval
// 站内通知
async function notify(uid, type, title, body, marketId = 0) {
  await q(`INSERT INTO notifications(user_id,type,title,body,market_id) VALUES(?,?,?,?,?)`, [uid, type, title, body, marketId]).catch(() => {})
}
// 给推荐人发返佣
async function payCommission(conn, userId, base, note) {
  const [ru] = await conn.query(`SELECT referred_by FROM users WHERE id=?`, [userId])
  if (!ru[0]?.referred_by) return
  const pct = Number(await setting('ref_bet_pct'))
  const comm = Math.floor(base * pct)
  if (comm <= 0) return
  await conn.query(`UPDATE users SET balance=balance+? WHERE id=?`, [comm, ru[0].referred_by])
  await conn.query(`INSERT INTO commissions(user_id,from_id,amount,note) VALUES(?,?,?,?)`, [ru[0].referred_by, userId, comm, note])
  await conn.query(`INSERT INTO ledger(user_id,type,amount,note) VALUES(?,?,?,?)`, [ru[0].referred_by, 'commission', comm, '邀请返佣'])
  notify(ru[0].referred_by, 'commission', '返佣到账', `${note} +${comm} 积分`, 0)
}

// ---------- 认证 ----------
app.post('/api/auth/nonce', async (req, res) => {
  let address = String(req.body.address || '').toLowerCase()
  try { address = getAddress(address).toLowerCase() } catch { return res.status(400).json({ error: '地址无效' }) }
  const nonce = randNonce()
  const ref = String(req.body.ref || '').toUpperCase().trim()
  const existing = await q(`SELECT id FROM users WHERE address=?`, [address])
  if (!existing[0]) {
    let referredBy = 0
    if (ref) {
      const r = await q(`SELECT id FROM users WHERE ref_code=? AND address!=?`, [ref, address])
      if (r[0]) referredBy = r[0].id
    }
    await q(`INSERT INTO users(address,nonce,ref_code,referred_by) VALUES(?,?,UPPER(SUBSTRING(MD5(RAND()),1,6)),?) ON DUPLICATE KEY UPDATE nonce=?`, [address, nonce, referredBy, nonce])
  } else {
    await q(`UPDATE users SET nonce=? WHERE id=?`, [nonce, existing[0].id])
  }
  res.json({ message: `登录 PREDICT·M\n\n地址: ${address}\n验证码: ${nonce}\n\n签名即代表同意用户协议`, nonce })
})

app.post('/api/auth/login', async (req, res) => {
  const { address, signature } = req.body
  const addr = String(address || '').toLowerCase()
  const u = await q(`SELECT * FROM users WHERE address=?`, [addr])
  if (!u[0]) return res.status(400).json({ error: '请先获取验证码' })
  const msg = `登录 PREDICT·M\n\n地址: ${addr}\n验证码: ${u[0].nonce}\n\n签名即代表同意用户协议`
  try {
    const recovered = verifyMessage(msg, signature).toLowerCase()
    if (recovered !== addr) return res.status(400).json({ error: '签名校验失败' })
  } catch { return res.status(400).json({ error: '签名校验失败' }) }
  const nonce = randNonce()
  await q(`UPDATE users SET nonce=? WHERE id=?`, [nonce, u[0].id])
  const token = jwt.sign({ uid: u[0].id, address: addr, admin: !!u[0].is_admin }, JWT_SECRET, { expiresIn: '30d' })
  res.json({ token, address: addr, admin: !!u[0].is_admin })
})

// ---------- 用户 ----------
app.get('/api/me', auth, async (req, res) => {
  const u = (await q(`SELECT address,balance,is_admin FROM users WHERE id=?`, [req.user.uid]))[0]
  if (!u) return res.status(404).json({ error: '用户不存在' })
  const pos = await q(`SELECT COUNT(*) c FROM bets WHERE user_id=? AND status='active'`, [req.user.uid])
  const won = await q(`SELECT COALESCE(SUM(payout-amount),0) p FROM bets WHERE user_id=? AND status='won'`, [req.user.uid])
  const agg = await q(`SELECT COUNT(*) total,
      SUM(CASE WHEN status='won' THEN 1 ELSE 0 END) wins,
      COALESCE(SUM(CASE WHEN status!='refunded' THEN amount ELSE 0 END),0) wagered
    FROM bets WHERE user_id=?`, [req.user.uid])
  const total = Number(agg[0].total || 0)
  res.json({
    ...u,
    active: pos[0].c,
    profit: Number(won[0].p),
    total,
    wins: Number(agg[0].wins || 0),
    winrate: total ? Math.round((Number(agg[0].wins || 0) / total) * 100) : 0,
    wagered: Number(agg[0].wagered),
    deposit_address: await setting('deposit_address'),
  })
})

app.get('/api/ledger', auth, async (req, res) => {
  const rows = await q(`SELECT type,amount,note,created_at FROM ledger WHERE user_id=? ORDER BY id DESC LIMIT 20`, [req.user.uid])
  res.json(rows)
})

// ---------- 市场 ----------
app.get('/api/markets', optionalAuth, async (req, res) => {
  const mine = req.user ? req.user.uid : 0
  const rows = await q(
    `SELECT m.*,
       COALESCE((SELECT SUM(amount) FROM bets b WHERE b.market_id=m.id AND b.side='yes' AND b.status!='refunded'),0) pool_yes,
       COALESCE((SELECT SUM(amount) FROM bets b WHERE b.market_id=m.id AND b.side='no' AND b.status!='refunded'),0) pool_no,
       (SELECT COUNT(DISTINCT user_id) FROM bets b WHERE b.market_id=m.id) people,
       (SELECT COALESCE(SUM(amount),0) FROM bets b WHERE b.market_id=m.id AND b.user_id=? AND b.side='yes' AND b.status!='refunded') my_yes,
       (SELECT COALESCE(SUM(amount),0) FROM bets b WHERE b.market_id=m.id AND b.user_id=? AND b.side='no' AND b.status!='refunded') my_no,
       EXISTS(SELECT 1 FROM favorites f WHERE f.market_id=m.id AND f.user_id=?) is_fav
     FROM markets m ORDER BY m.featured DESC, m.status='live' DESC, m.end_time ASC`, [mine, mine, mine])
  res.json(rows.map((m) => ({ ...m, trend: [50, 52, 51, 54, 55, 56, 55] })))
})

app.get('/api/stats', async (req, res) => {
  const vol = await q(`SELECT COALESCE(SUM(amount),0) v FROM bets WHERE created_at > NOW() - INTERVAL 1 DAY`)
  const live = await q(`SELECT COUNT(*) c FROM markets WHERE status='live'`)
  const users = await q(`SELECT COUNT(*) c FROM users`)
  const fresh = await q(`SELECT COUNT(*) c FROM markets WHERE created_at > NOW() - INTERVAL 1 DAY`)
  res.json({ vol24: Number(vol[0].v), live: live[0].c, users: users[0].c, fresh: fresh[0].c, rake: Number(await setting('rake')) })
})

// ---------- 行情/详情 ----------
// 由真实下注流水推导 YES 占比时间序列
function oddsSeries(bets, endTime, points = 60) {
  const now = Date.now()
  const t0 = bets.length ? new Date(bets[0].created_at).getTime() : now - 86400e3
  const t1 = Math.min(Number(endTime) || now, now)
  const span = Math.max(t1 - t0, 3600e3)
  const step = span / (points - 1)
  let yes = 0, no = 0, idx = 0
  const out = []
  for (let i = 0; i < points; i++) {
    const t = t0 + step * i
    while (idx < bets.length && new Date(bets[idx].created_at).getTime() <= t) {
      if (bets[idx].side === 'yes') yes += Number(bets[idx].amount); else no += Number(bets[idx].amount)
      idx++
    }
    const pct = yes + no > 0 ? Math.round((yes / (yes + no)) * 1000) / 10 : 50
    out.push([t, pct])
  }
  return out
}

app.get('/api/markets/:id', optionalAuth, async (req, res) => {
  const m = (await q(`SELECT * FROM markets WHERE id=?`, [req.params.id]))[0]
  if (!m) return res.status(404).json({ error: '市场不存在' })
  const mine = req.user ? req.user.uid : 0
  const pool = await q(
    `SELECT
       COALESCE((SELECT SUM(amount) FROM bets b WHERE b.market_id=m.id AND b.side='yes' AND b.status!='refunded'),0) pool_yes,
       COALESCE((SELECT SUM(amount) FROM bets b WHERE b.market_id=m.id AND b.side='no' AND b.status!='refunded'),0) pool_no,
       (SELECT COUNT(DISTINCT user_id) FROM bets b WHERE b.market_id=m.id) people,
       (SELECT COALESCE(SUM(amount),0) FROM bets b WHERE b.market_id=m.id AND b.user_id=? AND b.side='yes' AND b.status!='refunded') my_yes,
       (SELECT COALESCE(SUM(amount),0) FROM bets b WHERE b.market_id=m.id AND b.user_id=? AND b.side='no' AND b.status!='refunded') my_no
     FROM markets m WHERE m.id=?`, [mine, mine, m.id])
  const bets = await q(`SELECT side, amount, created_at FROM bets WHERE market_id=? AND status!='refunded' ORDER BY id ASC`, [m.id])
  // 持仓分布: 按用户聚合
  const holders = await q(
    `SELECT u.address,
       SUM(CASE WHEN b.side='yes' THEN b.amount ELSE 0 END) yes_amt,
       SUM(CASE WHEN b.side='no' THEN b.amount ELSE 0 END) no_amt
     FROM bets b JOIN users u ON u.id=b.user_id
     WHERE b.market_id=? AND b.status!='refunded'
     GROUP BY u.address ORDER BY (yes_amt+no_amt) DESC LIMIT 8`, [m.id])
  // 最近动态
  const activity = await q(
    `SELECT u.address, b.side, b.amount, b.created_at FROM bets b JOIN users u ON u.id=b.user_id
     WHERE b.market_id=? AND b.status!='refunded' ORDER BY b.id DESC LIMIT 12`, [m.id])
  res.json({
    ...m, end_time: Number(m.end_time),
    pool_yes: Number(pool[0].pool_yes), pool_no: Number(pool[0].pool_no),
    people: pool[0].people, my_yes: Number(pool[0].my_yes), my_no: Number(pool[0].my_no),
    history: oddsSeries(bets, m.end_time),
    holders, activity,
  })
})

app.get('/api/markets/:id/comments', optionalAuth, async (req, res) => {
  const mine = req.user ? req.user.uid : 0
  const rows = await q(
    `SELECT c.id, c.content, c.created_at, c.likes, c.pinned, u.address,
       EXISTS(SELECT 1 FROM comment_likes cl WHERE cl.comment_id=c.id AND cl.user_id=?) liked
     FROM comments c JOIN users u ON u.id=c.user_id
     WHERE c.market_id=? ORDER BY c.pinned DESC, c.likes DESC, c.id DESC LIMIT 100`, [mine, req.params.id])
  res.json(rows)
})

app.post('/api/comments/:id/like', auth, async (req, res) => {
  const c = await q(`SELECT id FROM comments WHERE id=?`, [req.params.id])
  if (!c[0]) return res.status(404).json({ error: '评论不存在' })
  const ex = await q(`SELECT 1 x FROM comment_likes WHERE comment_id=? AND user_id=?`, [req.params.id, req.user.uid])
  let liked
  if (ex.length) {
    await q(`DELETE FROM comment_likes WHERE comment_id=? AND user_id=?`, [req.params.id, req.user.uid])
    await q(`UPDATE comments SET likes=GREATEST(likes-1,0) WHERE id=?`, [req.params.id])
    liked = false
  } else {
    await q(`INSERT INTO comment_likes(comment_id,user_id) VALUES(?,?)`, [req.params.id, req.user.uid])
    await q(`UPDATE comments SET likes=likes+1 WHERE id=?`, [req.params.id])
    liked = true
  }
  const n = (await q(`SELECT likes FROM comments WHERE id=?`, [req.params.id]))[0]
  res.json({ liked, likes: n.likes })
})

app.post('/api/markets/:id/comments', auth, async (req, res) => {
  const content = String(req.body.content || '').trim()
  if (!content || content.length > 500) return res.status(400).json({ error: '评论内容需 1-500 字' })
  const m = await q(`SELECT id, status FROM markets WHERE id=?`, [req.params.id])
  if (!m[0]) return res.status(404).json({ error: '市场不存在' })
  await q(`INSERT INTO comments(market_id,user_id,content) VALUES(?,?,?)`, [req.params.id, req.user.uid, content])
  res.json({ ok: true })
})

// ---------- 下注 ----------
app.post('/api/bet', auth, async (req, res) => {
  const { market_id, side, amount } = req.body
  const amt = Math.floor(Number(amount))
  if (!['yes', 'no'].includes(side) || !(amt >= 1)) return res.status(400).json({ error: '参数错误' })
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [mu] = await conn.query(`SELECT * FROM markets WHERE id=? FOR UPDATE`, [market_id])
    const m = mu[0]
    if (!m || m.status !== 'live') throw new Error('市场不可下注')
    if (Date.now() > Number(m.end_time)) throw new Error('已截止')
    const [uu] = await conn.query(`SELECT balance FROM users WHERE id=? FOR UPDATE`, [req.user.uid])
    if (Number(uu[0].balance) < amt) throw new Error('余额不足')
    await conn.query(`UPDATE users SET balance=balance-? WHERE id=?`, [amt, req.user.uid])
    await conn.query(`INSERT INTO bets(user_id,market_id,side,amount) VALUES(?,?,?,?)`, [req.user.uid, market_id, side, amt])
    await conn.query(`INSERT INTO ledger(user_id,type,amount,note) VALUES(?,?,?,?)`, [req.user.uid, 'bet', -amt, `下注 ${side.toUpperCase()} #${market_id}`])
    await payCommission(conn, req.user.uid, amt, '好友下注返佣')
    await conn.commit()
    res.json({ ok: true })
  } catch (e) {
    await conn.rollback()
    res.status(400).json({ error: e.message })
  } finally { conn.release() }
})

// ---------- 持仓 ----------
app.get('/api/positions', auth, async (req, res) => {
  const rows = await q(
    `SELECT b.*, m.title, m.status mstatus, m.result, m.end_time,
       COALESCE((SELECT SUM(amount) FROM bets x WHERE x.market_id=b.market_id AND x.side='yes' AND x.status!='refunded'),0) pool_yes,
       COALESCE((SELECT SUM(amount) FROM bets x WHERE x.market_id=b.market_id AND x.side='no' AND x.status!='refunded'),0) pool_no
     FROM bets b JOIN markets m ON m.id=b.market_id
     WHERE b.user_id=? AND b.status!='house' ORDER BY b.id DESC`, [req.user.uid])
  res.json(rows.map((r) => {
    let status = r.status, expect = 0
    if (r.mstatus === 'settled') {
      status = r.status === 'won' ? '已赢 +' + (r.payout - r.amount) : r.status === 'lost' ? '已亏' : r.status
    } else if (r.mstatus === 'live') {
      status = '进行中'
      const poolMe = r.side === 'yes' ? Number(r.pool_yes) : Number(r.pool_no)
      const poolAll = Number(r.pool_yes) + Number(r.pool_no)
      if (poolMe > 0) expect = Math.round((r.amount / poolMe) * poolAll * (1 - RAKE))
    } else status = '已取消'
    return { id: r.id, market_id: r.market_id, title: r.title, side: r.side, amount: r.amount, status, expect, profit: r.status === 'won' ? Number(r.payout) - Number(r.amount) : 0, end_time: Number(r.end_time), mstatus: r.mstatus }
  }))
})

// ---------- 充值/提现 ----------
app.post('/api/deposit', auth, async (req, res) => {
  const { tx_hash, amount } = req.body
  const amt = Math.floor(Number(amount))
  if (!/^0x[0-9a-fA-F]{64}$/.test(String(tx_hash || '')) || !(amt >= 1)) return res.status(400).json({ error: '参数错误' })
  const dup = await q(`SELECT id FROM deposits WHERE tx_hash=?`, [tx_hash])
  if (dup.length) return res.status(400).json({ error: '该交易哈希已提交过' })
  await q(`INSERT INTO deposits(user_id,tx_hash,amount) VALUES(?,?,?)`, [req.user.uid, tx_hash, amt])
  res.json({ ok: true })
})

app.post('/api/withdraw', auth, async (req, res) => {
  const { to_address, amount } = req.body
  const amt = Math.floor(Number(amount))
  let addr = ''
  try { addr = getAddress(String(to_address || '')).toLowerCase() } catch { return res.status(400).json({ error: '地址无效' }) }
  if (!(amt >= 10)) return res.status(400).json({ error: '最低提现 10 USDT' })
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [uu] = await conn.query(`SELECT balance FROM users WHERE id=? FOR UPDATE`, [req.user.uid])
    if (Number(uu[0].balance) < amt) throw new Error('余额不足')
    await conn.query(`UPDATE users SET balance=balance-? WHERE id=?`, [amt, req.user.uid])
    await conn.query(`INSERT INTO withdrawals(user_id,to_address,amount) VALUES(?,?,?)`, [req.user.uid, addr, amt])
    await conn.query(`INSERT INTO ledger(user_id,type,amount,note) VALUES(?,?,?,?)`, [req.user.uid, 'withdraw', -amt, `提现申请 → ${addr}`])
    await conn.commit()
    res.json({ ok: true })
  } catch (e) {
    await conn.rollback()
    res.status(400).json({ error: e.message })
  } finally { conn.release() }
})

app.get('/api/funds', auth, async (req, res) => {
  const d = await q(`SELECT * FROM deposits WHERE user_id=? ORDER BY id DESC LIMIT 20`, [req.user.uid])
  const w = await q(`SELECT * FROM withdrawals WHERE user_id=? ORDER BY id DESC LIMIT 20`, [req.user.uid])
  res.json({ deposits: d, withdrawals: w })
})

// ---------- 排行 ----------
app.get('/api/rank', async (req, res) => {
  const rows = await q(
    `SELECT u.address,
       COALESCE(SUM(CASE WHEN b.status='won' THEN b.payout-b.amount ELSE 0 END),0) profit,
       COUNT(*) total,
       SUM(CASE WHEN b.status='won' THEN 1 ELSE 0 END) wins
     FROM bets b JOIN users u ON u.id=b.user_id
     GROUP BY u.address ORDER BY profit DESC LIMIT 50`)
  res.json(rows.map((r) => ({ address: r.address, profit: Number(r.profit), win: r.total ? Math.round((r.wins / r.total) * 100) : 0 })))
})

// ---------- 串关结算 ----------
async function resolveParlays(marketId, outcome) {
  const rows = await q(`SELECT * FROM parlays WHERE status='active'`)
  for (const p of rows) {
    const legs = JSON.parse(p.legs)
    if (!legs.some((l) => Number(l.market_id) === Number(marketId))) continue
    for (const l of legs) {
      if (Number(l.market_id) !== Number(marketId)) continue
      l.result = outcome === 'cancel' ? 'cancel' : (l.side === outcome ? 'win' : 'lose')
    }
    let pending = false, anyLose = false, anyCancel = false
    for (const l of legs) {
      if (l.result === 'lose') anyLose = true
      else if (l.result === 'cancel') anyCancel = true
      else if (!l.result) pending = true
    }
    if (anyCancel) {
      await q(`UPDATE parlays SET status='refunded', legs=? WHERE id=?`, [JSON.stringify(legs), p.id])
      await q(`UPDATE users SET balance=balance+? WHERE id=?`, [p.amount, p.user_id])
      await q(`INSERT INTO ledger(user_id,type,amount,note) VALUES(?,?,?,?)`, [p.user_id, 'refund', p.amount, `串关退款 #${p.id}`])
      notify(p.user_id, 'parlay', '串关已退款', `串关#${p.id} 因某场取消, 退回本金`, 0)
    } else if (anyLose) {
      await q(`UPDATE parlays SET status='lost', legs=? WHERE id=?`, [JSON.stringify(legs), p.id])
      notify(p.user_id, 'parlay', '串关未命中', `串关#${p.id} 其中一场未猜中`, 0)
    } else if (!pending) {
      await q(`UPDATE parlays SET status='won', legs=? WHERE id=?`, [JSON.stringify(legs), p.id])
      await q(`UPDATE users SET balance=balance+? WHERE id=?`, [p.payout, p.user_id])
      await q(`INSERT INTO ledger(user_id,type,amount,note) VALUES(?,?,?,?)`, [p.user_id, 'win', p.payout, `串关中奖 #${p.id}`])
      notify(p.user_id, 'parlay', '串关全中', `串关#${p.id} 全部命中, +${p.payout} 积分已入账`, 0)
    } else {
      await q(`UPDATE parlays SET legs=? WHERE id=?`, [JSON.stringify(legs), p.id])
    }
  }
}

// ---------- 通知中心 ----------
app.get('/api/notifications', auth, async (req, res) => {
  const list = await q(`SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 30`, [req.user.uid])
  const unread = await q(`SELECT COUNT(*) c FROM notifications WHERE user_id=? AND is_read=0`, [req.user.uid])
  res.json({ list, unread: unread[0].c })
})
app.post('/api/notifications/read', auth, async (req, res) => {
  await q(`UPDATE notifications SET is_read=1 WHERE user_id=?`, [req.user.uid])
  res.json({ ok: true })
})

// ---------- 收藏 ----------
app.post('/api/markets/:id/favorite', auth, async (req, res) => {
  const m = await q(`SELECT id FROM markets WHERE id=?`, [req.params.id])
  if (!m[0]) return res.status(404).json({ error: '市场不存在' })
  const ex = await q(`SELECT 1 x FROM favorites WHERE user_id=? AND market_id=?`, [req.user.uid, req.params.id])
  if (ex.length) {
    await q(`DELETE FROM favorites WHERE user_id=? AND market_id=?`, [req.user.uid, req.params.id])
    return res.json({ fav: false })
  }
  await q(`INSERT INTO favorites(user_id,market_id) VALUES(?,?)`, [req.user.uid, req.params.id])
  res.json({ fav: true })
})

// ---------- 新手任务 ----------
const TASKS = [
  { key: 'first_bet', title: '首次下注', reward: 200, check: async (uid) => (await q(`SELECT COUNT(*) c FROM bets WHERE user_id=?`, [uid]))[0].c > 0 },
  { key: 'first_deposit', title: '首次充值 ≥100 USDT', reward: 500, check: async (uid) => (await q(`SELECT COUNT(*) c FROM deposits WHERE user_id=? AND status='approved' AND amount>=100`, [uid]))[0].c > 0 },
]
app.get('/api/tasks', auth, async (req, res) => {
  const claimed = await q(`SELECT task_key FROM newbie_tasks WHERE user_id=?`, [req.user.uid])
  const cset = new Set(claimed.map((r) => r.task_key))
  const out = []
  for (const t of TASKS) out.push({ key: t.key, title: t.title, reward: t.reward, done: await t.check(req.user.uid), claimed: cset.has(t.key) })
  res.json(out)
})
app.post('/api/tasks/claim', auth, async (req, res) => {
  const key = String(req.body.key || '')
  const t = TASKS.find((x) => x.key === key)
  if (!t) return res.status(400).json({ error: '任务不存在' })
  const ex = await q(`SELECT 1 x FROM newbie_tasks WHERE user_id=? AND task_key=?`, [req.user.uid, key])
  if (ex.length) return res.status(400).json({ error: '已领取' })
  if (!(await t.check(req.user.uid))) return res.status(400).json({ error: '任务未完成' })
  await q(`INSERT INTO newbie_tasks(user_id,task_key,claimed) VALUES(?,?,1)`, [req.user.uid, key])
  await q(`UPDATE users SET balance=balance+? WHERE id=?`, [t.reward, req.user.uid])
  await q(`INSERT INTO ledger(user_id,type,amount,note) VALUES(?,?,?,?)`, [req.user.uid, 'task', t.reward, `任务奖励: ${t.title}`])
  res.json({ ok: true, reward: t.reward })
})

// ---------- 邀请返佣 ----------
app.get('/api/invite', auth, async (req, res) => {
  let u = (await q(`SELECT ref_code FROM users WHERE id=?`, [req.user.uid]))[0]
  if (!u.ref_code) {
    await q(`UPDATE users SET ref_code=UPPER(SUBSTRING(MD5(RAND()),1,6)) WHERE id=?`, [req.user.uid])
    u = (await q(`SELECT ref_code FROM users WHERE id=?`, [req.user.uid]))[0]
  }
  const invited = await q(`SELECT address, created_at FROM users WHERE referred_by=? ORDER BY id DESC LIMIT 20`, [req.user.uid])
  const comm = await q(`SELECT COALESCE(SUM(amount),0) t FROM commissions WHERE user_id=?`, [req.user.uid])
  const rows = await q(`SELECT c.*, u.address FROM commissions c JOIN users u ON u.id=c.from_id WHERE c.user_id=? ORDER BY c.id DESC LIMIT 20`, [req.user.uid])
  const pct = { deposit: Number(await setting('ref_deposit_pct')), bet: Number(await setting('ref_bet_pct')) }
  res.json({ code: u.ref_code, invited, commission_total: Number(comm[0].t), commission_list: rows, pct })
})

// ---------- 串关 ----------
app.post('/api/parlay', auth, async (req, res) => {
  const legs = Array.isArray(req.body.legs) ? req.body.legs.slice(0, 4) : []
  const amt = Math.floor(Number(req.body.amount))
  if (legs.length < 2 || !(amt >= 10)) return res.status(400).json({ error: '至少 2 场, 最低 10 积分' })
  const seen = new Set()
  let mult = 1
  const clean = []
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    for (const l of legs) {
      const mid = Math.floor(Number(l.market_id))
      if (seen.has(mid)) throw new Error('同一场次不能重复加入')
      seen.add(mid)
      if (!['yes', 'no'].includes(l.side)) throw new Error('方向无效')
      const [mu] = await conn.query(`SELECT * FROM markets WHERE id=? FOR UPDATE`, [mid])
      const m = mu[0]
      if (!m || m.status !== 'live') throw new Error(`市场#${mid} 不可下注`)
      if (Date.now() > Number(m.end_time)) throw new Error(`市场#${mid} 已截止`)
      const [py] = await conn.query(`SELECT COALESCE(SUM(amount),0) y FROM bets WHERE market_id=? AND side='yes' AND status!='refunded'`, [mid])
      const [pn] = await conn.query(`SELECT COALESCE(SUM(amount),0) n FROM bets WHERE market_id=? AND side='no' AND status!='refunded'`, [mid])
      const total = Number(py[0].y) + Number(pn[0].n)
      const sidePool = l.side === 'yes' ? Number(py[0].y) : Number(pn[0].n)
      const odds = total > 0 && sidePool > 0 ? total / sidePool : 2
      mult *= Math.max(odds, 1.05)
      clean.push({ market_id: mid, side: l.side, title: m.title, result: null })
    }
    mult = Math.min(mult, 100)
    const payout = Math.floor(amt * mult * (1 - RAKE))
    const [uu] = await conn.query(`SELECT balance FROM users WHERE id=? FOR UPDATE`, [req.user.uid])
    if (Number(uu[0].balance) < amt) throw new Error('余额不足')
    await conn.query(`UPDATE users SET balance=balance-? WHERE id=?`, [amt, req.user.uid])
    const [r] = await conn.query(`INSERT INTO parlays(user_id,legs,amount,payout) VALUES(?,?,?,?)`, [req.user.uid, JSON.stringify(clean), amt, payout])
    await conn.query(`INSERT INTO ledger(user_id,type,amount,note) VALUES(?,?,?,?)`, [req.user.uid, 'bet', -amt, `串关 #${r.insertId}`])
    await payCommission(conn, req.user.uid, amt, '好友串关返佣')
    await conn.commit()
    res.json({ ok: true, id: r.insertId, mult: Math.round(mult * 100) / 100, payout })
  } catch (e) {
    await conn.rollback()
    res.status(400).json({ error: e.message })
  } finally { conn.release() }
})

app.get('/api/parlays', auth, async (req, res) => {
  const rows = await q(`SELECT * FROM parlays WHERE user_id=? ORDER BY id DESC LIMIT 20`, [req.user.uid])
  res.json(rows.map((p) => ({ id: p.id, legs: JSON.parse(p.legs), amount: Number(p.amount), payout: Number(p.payout), status: p.status, created_at: p.created_at })))
})

// ---------- 提前卖出 ----------
app.post('/api/positions/:id/sell', auth, async (req, res) => {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [bu] = await conn.query(`SELECT b.*, m.status mstatus, m.end_time FROM bets b JOIN markets m ON m.id=b.market_id WHERE b.id=? AND b.user_id=? FOR UPDATE`, [req.params.id, req.user.uid])
    const b = bu[0]
    if (!b || b.status !== 'active') throw new Error('该持仓不可卖出')
    if (b.mstatus !== 'live' || Date.now() > Number(b.end_time)) throw new Error('市场已截止')
    const [py] = await conn.query(`SELECT COALESCE(SUM(amount),0) y FROM bets WHERE market_id=? AND side='yes' AND status!='refunded'`, [b.market_id])
    const [pn] = await conn.query(`SELECT COALESCE(SUM(amount),0) n FROM bets WHERE market_id=? AND side='no' AND status!='refunded'`, [b.market_id])
    const total = Number(py[0].y) + Number(pn[0].n)
    const sidePool = b.side === 'yes' ? Number(py[0].y) : Number(pn[0].n)
    if (sidePool <= 0) throw new Error('暂不可卖出')
    const margin = Number(await setting('sell_margin'))
    const value = Math.floor((b.amount / sidePool) * total * (1 - RAKE) * (1 - margin))
    if (value < 1) throw new Error('当前价值过低')
    await conn.query(`UPDATE bets SET status='house' WHERE id=?`, [b.id])
    await conn.query(`UPDATE users SET balance=balance+? WHERE id=?`, [value, req.user.uid])
    await conn.query(`INSERT INTO ledger(user_id,type,amount,note) VALUES(?,?,?,?)`, [req.user.uid, 'sell', value, `提前卖出 市场#${b.market_id}`])
    await conn.commit()
    res.json({ ok: true, value })
  } catch (e) {
    await conn.rollback()
    res.status(400).json({ error: e.message })
  } finally { conn.release() }
})

// ---------- Polymarket 导入 ----------
async function pmCandidates() {
  const r = await fetch('https://gamma-api.polymarket.com/markets?limit=40&active=true&closed=false&order=volume24hr&ascending=false', { headers: { 'User-Agent': 'Mozilla/5.0' } })
  const rows = await r.json()
  const out = []
  for (const m of rows) {
    if (!m.question || !m.endDate) continue
    const end = new Date(m.endDate).getTime()
    if (!end || end < Date.now() + 864e5) continue
    const dup = await q(`SELECT 1 x FROM markets WHERE ext_id=?`, [String(m.id)])
    if (dup.length) continue
    out.push({ ext_id: String(m.id), title: m.question, end, image: m.image || '', vol: Number(m.volume24hr || 0) })
    if (out.length >= 15) break
  }
  return out
}
async function pmImport(ids) {
  const cands = await pmCandidates()
  const fs = require('fs')
  let saved = 0
  for (const c of cands) {
    if (!ids.includes(c.ext_id)) continue
    let img = ''
    if (c.image) {
      try {
        const ext = (c.image.split('?')[0].split('.').pop() || 'jpg').slice(0, 4)
        const fname = `pm_${c.ext_id}.${ext}`
        const fr = await fetch(c.image, { headers: { 'User-Agent': 'Mozilla/5.0' } })
        if (fr.ok) {
          fs.writeFileSync(`/var/www/sites/predict.app/dist/images/events/${fname}`, Buffer.from(await fr.arrayBuffer()))
          img = `/images/events/${fname}`
        }
      } catch { /* 图片失败不阻断 */ }
    }
    let title = c.title
    try {
      const tr = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(c.title.slice(0, 400))}&langpair=en|zh-CN`, { headers: { 'User-Agent': 'Mozilla/5.0' } })
      const tj = await tr.json()
      const t = tj?.responseData?.translatedText
      if (t && t.length <= 250) title = t
    } catch { /* 翻译失败用原文 */ }
    const cat = /bitcoin|crypto|eth|token|solana|airdrop/i.test(title) ? '加密'
      : /election|president|congress|trump|parliament|senate/i.test(title) ? '时政'
      : /win|vs\.? |game|match|fc|league|cup|nfl|nba|soccer|goal/i.test(title) ? '体育'
      : /ai|openai|apple|tech|chip|robot/i.test(title) ? '科技'
      : /fed|rate|gdp|inflation|stock|nasdaq/i.test(title) ? '财经'
      : '国际'
    await q(`INSERT INTO markets(title,rule,cat,icon,end_time,image,description,ext_id) VALUES(?,?,?,?,?,?,?,?)`,
      [title, '以 Polymarket 官方裁定为准', cat, 'bolt', c.end, img, '本事件同步自 Polymarket 热门市场, 官方结果以 Polymarket 裁定为准。', c.ext_id])
    saved++
  }
  return saved
}

app.get('/api/admin/pm-list', auth, adminOnly, async (req, res) => {
  res.json(await pmCandidates())
})
app.post('/api/admin/pm-import', auth, adminOnly, async (req, res) => {
  const ids = (Array.isArray(req.body.ids) ? req.body.ids : []).map(String)
  res.json({ ok: true, saved: await pmImport(ids) })
})

// 每日自动导入开关: settings.pm_auto = '1' 时每 6 小时导入最热 3 个
setInterval(async () => {
  try {
    if (String(await setting('pm_auto')) !== '1') return
    const cands = await pmCandidates()
    if (cands.length) await pmImport(cands.slice(0, 3).map((c) => c.ext_id))
  } catch { /* 静默 */ }
}, 6 * 3600e3).unref()

// ---------- 管理后台 ----------
app.post('/api/admin/market', auth, adminOnly, async (req, res) => {
  const { title, rule, cat, icon, end_time, featured, image, description } = req.body
  if (!title || !end_time) return res.status(400).json({ error: '缺少标题或截止时间' })
  const r = await q(`INSERT INTO markets(title,rule,cat,icon,end_time,featured,image,description) VALUES(?,?,?,?,?,?,?,?)`,
    [title, rule || '', cat || '加密', icon || 'bolt', Math.floor(Number(end_time)), featured ? 1 : 0, image || '', description || ''])
  res.json({ id: r.insertId })
})

app.post('/api/admin/market/:id', auth, adminOnly, async (req, res) => {
  const { title, rule, cat, icon, end_time, featured, image, description } = req.body
  const m = await q(`SELECT id FROM markets WHERE id=?`, [req.params.id])
  if (!m[0]) return res.status(404).json({ error: '市场不存在' })
  await q(`UPDATE markets SET title=?, rule=?, cat=?, icon=?, end_time=?, featured=?, image=?, description=? WHERE id=?`,
    [title ?? m[0].title, rule ?? m[0].rule, cat ?? m[0].cat, icon ?? m[0].icon,
     end_time ? Math.floor(Number(end_time)) : m[0].end_time, featured === undefined ? m[0].featured : (featured ? 1 : 0),
     image ?? m[0].image, description ?? m[0].description, req.params.id])
  res.json({ ok: true })
})

app.post('/api/admin/market/:id/settle', auth, adminOnly, async (req, res) => {
  const { result } = req.body // 'yes' | 'no' | 'cancel'
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [mu] = await conn.query(`SELECT * FROM markets WHERE id=? FOR UPDATE`, [req.params.id])
    const m = mu[0]
    if (!m || m.status !== 'live') throw new Error('市场状态不允许结算')
    if (result === 'cancel') {
      const [bets] = await conn.query(`SELECT * FROM bets WHERE market_id=? AND status='active'`, [m.id])
      for (const b of bets) {
        await conn.query(`UPDATE users SET balance=balance+? WHERE id=?`, [b.amount, b.user_id])
        await conn.query(`UPDATE bets SET status='refunded' WHERE id=?`, [b.id])
        await conn.query(`INSERT INTO ledger(user_id,type,amount,note) VALUES(?,?,?,?)`, [b.user_id, 'refund', b.amount, `退款 市场#${m.id}`])
        notify(b.user_id, 'settle', '市场已流局', `「${m.title}」已取消, 退回 ${b.amount} 积分`, m.id)
      }
      await conn.query(`UPDATE markets SET status='cancelled' WHERE id=?`, [m.id])
      await conn.commit()
      await resolveParlays(m.id, 'cancel')
      return res.json({ ok: true, refunded: bets.length })
    }
    if (!['yes', 'no'].includes(result)) throw new Error('结果无效')
    const [bets] = await conn.query(`SELECT * FROM bets WHERE market_id=? AND status='active'`, [m.id])
    const poolYes = bets.filter((b) => b.side === 'yes').reduce((s, b) => s + Number(b.amount), 0)
    const poolNo = bets.filter((b) => b.side === 'no').reduce((s, b) => s + Number(b.amount), 0)
    const total = poolYes + poolNo
    const rake = Number(await setting('rake'))
    const winPool = result === 'yes' ? poolYes : poolNo
    for (const b of bets) {
      if (b.side === result && winPool > 0) {
        const payout = Math.floor((b.amount / winPool) * total * (1 - rake))
        await conn.query(`UPDATE bets SET status='won', payout=? WHERE id=?`, [payout, b.id])
        await conn.query(`UPDATE users SET balance=balance+? WHERE id=?`, [payout, b.user_id])
        await conn.query(`INSERT INTO ledger(user_id,type,amount,note) VALUES(?,?,?,?)`, [b.user_id, 'win', payout, `中奖 市场#${m.id}`])
        notify(b.user_id, 'settle', '🎉 下注中奖', `「${m.title}」${b.side.toUpperCase()} 命中, +${payout} 积分已入账`, m.id)
      } else {
        await conn.query(`UPDATE bets SET status='lost' WHERE id=?`, [b.id])
        notify(b.user_id, 'settle', '下注未命中', `「${m.title}」结果为 ${result.toUpperCase()}, 再接再厉`, m.id)
      }
    }
    await conn.query(`UPDATE markets SET status='settled', result=? WHERE id=?`, [result, m.id])
    await conn.commit()
    await resolveParlays(m.id, result)
    res.json({ ok: true, settled: bets.length, platform_rake: Math.floor(total * rake) })
  } catch (e) {
    await conn.rollback()
    res.status(400).json({ error: e.message })
  } finally { conn.release() }
})

app.get('/api/admin/overview', auth, adminOnly, async (req, res) => {
  const users = await q(`SELECT COUNT(*) c, COALESCE(SUM(balance),0) b FROM users`)
  const betVol = await q(`SELECT COALESCE(SUM(amount),0) v FROM bets WHERE status!='refunded'`)
  const rakeEarned = await q(`SELECT COALESCE(SUM(payout),0) paid FROM bets WHERE status='won'`)
  const pendingD = await q(`SELECT COUNT(*) c FROM deposits WHERE status='pending'`)
  const pendingW = await q(`SELECT COUNT(*) c FROM withdrawals WHERE status='pending'`)
  const markets = await q(`SELECT m.*,
      COALESCE((SELECT SUM(amount) FROM bets b WHERE b.market_id=m.id AND b.side='yes' AND b.status!='refunded'),0) pool_yes,
      COALESCE((SELECT SUM(amount) FROM bets b WHERE b.market_id=m.id AND b.side='no' AND b.status!='refunded'),0) pool_no
    FROM markets m ORDER BY m.id DESC LIMIT 50`)
  const deposits = await q(`SELECT d.*, u.address FROM deposits d JOIN users u ON u.id=d.user_id WHERE d.status='pending' ORDER BY d.id`)
  const withdrawals = await q(`SELECT w.*, u.address FROM withdrawals w JOIN users u ON u.id=w.user_id WHERE w.status='pending' ORDER BY w.id`)
  const srows = await q(`SELECT skey, sval FROM settings`)
  const settings = Object.fromEntries(srows.map((r) => [r.skey, r.sval]))
  res.json({
    users: users[0].c, balanceSum: Number(users[0].b), betVol: Number(betVol[0].v),
    pendingDeposits: pendingD[0].c, pendingWithdrawals: pendingW[0].c, markets, deposits, withdrawals, settings,
  })
})

app.post('/api/admin/deposit/:id/:action', auth, adminOnly, async (req, res) => {
  const { action } = req.params
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [du] = await conn.query(`SELECT * FROM deposits WHERE id=? FOR UPDATE`, [req.params.id])
    const d = du[0]
    if (!d || d.status !== 'pending') throw new Error('记录不存在或已处理')
    if (action === 'approve') {
      await conn.query(`UPDATE users SET balance=balance+? WHERE id=?`, [d.amount, d.user_id])
      await conn.query(`INSERT INTO ledger(user_id,type,amount,note) VALUES(?,?,?,?)`, [d.user_id, 'deposit', d.amount, `充值 ${d.tx_hash.slice(0, 10)}…`])
      notify(d.user_id, 'deposit', '充值已到账', `${d.amount} 积分已入账`, 0)
      // 充值返佣
      const [uu] = await conn.query(`SELECT referred_by FROM users WHERE id=?`, [d.user_id])
      if (uu[0]?.referred_by) {
        const pct = Number(await setting('ref_deposit_pct'))
        const comm = Math.floor(d.amount * pct)
        if (comm > 0) {
          await conn.query(`UPDATE users SET balance=balance+? WHERE id=?`, [comm, uu[0].referred_by])
          await conn.query(`INSERT INTO commissions(user_id,from_id,amount,note) VALUES(?,?,?,?)`, [uu[0].referred_by, d.user_id, comm, '好友充值返佣'])
          await conn.query(`INSERT INTO ledger(user_id,type,amount,note) VALUES(?,?,?,?)`, [uu[0].referred_by, 'commission', comm, '邀请返佣'])
          notify(uu[0].referred_by, 'commission', '返佣到账', `好友充值返佣 +${comm} 积分`, 0)
        }
      }
    } else {
      notify(d.user_id, 'deposit', '充值被拒绝', '请核对交易哈希后重新提交', 0)
    }
    await conn.query(`UPDATE deposits SET status=? WHERE id=?`, [action === 'approve' ? 'approved' : 'rejected', d.id])
    await conn.commit()
    res.json({ ok: true })
  } catch (e) {
    await conn.rollback()
    res.status(400).json({ error: e.message })
  } finally { conn.release() }
})

app.post('/api/admin/withdrawal/:id/:action', auth, adminOnly, async (req, res) => {
  const { action } = req.params
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [wu] = await conn.query(`SELECT * FROM withdrawals WHERE id=? FOR UPDATE`, [req.params.id])
    const w = wu[0]
    if (!w || w.status !== 'pending') throw new Error('记录不存在或已处理')
    if (action === 'reject') {
      await conn.query(`UPDATE users SET balance=balance+? WHERE id=?`, [w.amount, w.user_id])
      await conn.query(`INSERT INTO ledger(user_id,type,amount,note) VALUES(?,?,?,?)`, [w.user_id, 'refund', w.amount, `提现驳回退回 申请#${w.id}`])
      notify(w.user_id, 'withdraw', '提现已驳回', '积分已退回账户余额', 0)
    } else {
      notify(w.user_id, 'withdraw', '提现已打款', `${w.amount} USDT 已打到 ${w.to_address.slice(0, 8)}…`, 0)
    }
    await conn.query(`UPDATE withdrawals SET status=? WHERE id=?`, [action === 'approve' ? 'approved' : 'rejected', w.id])
    await conn.commit()
    res.json({ ok: true })
  } catch (e) {
    await conn.rollback()
    res.status(400).json({ error: e.message })
  } finally { conn.release() }
})

app.post('/api/admin/user/adjust', auth, adminOnly, async (req, res) => {
  const { address, amount, note } = req.body
  const amt = Math.floor(Number(amount))
  if (!amt) return res.status(400).json({ error: '金额无效' })
  const addr = String(address || '').toLowerCase()
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [uu] = await conn.query(`SELECT * FROM users WHERE address=? FOR UPDATE`, [addr])
    if (!uu[0]) throw new Error('用户不存在')
    if (amt < 0 && Number(uu[0].balance) < -amt) throw new Error('余额不足以下调')
    await conn.query(`UPDATE users SET balance=balance+? WHERE id=?`, [amt, uu[0].id])
    await conn.query(`INSERT INTO ledger(user_id,type,amount,note) VALUES(?,?,?,?)`, [uu[0].id, 'admin', amt, note || '管理员调整'])
    await conn.commit()
    res.json({ ok: true })
  } catch (e) {
    await conn.rollback()
    res.status(400).json({ error: e.message })
  } finally { conn.release() }
})

app.post('/api/admin/settings', auth, adminOnly, async (req, res) => {
  const { key, value } = req.body
  if (!['rake', 'deposit_address', 'ref_deposit_pct', 'ref_bet_pct', 'sell_margin', 'pm_auto'].includes(key)) return res.status(400).json({ error: '不支持的设置项' })
  await q(`INSERT INTO settings(skey,sval) VALUES(?,?) ON DUPLICATE KEY UPDATE sval=?`, [key, String(value), String(value)])
  res.json({ ok: true })
})

app.post('/api/admin/comment/:id/pin', auth, adminOnly, async (req, res) => {
  const c = await q(`SELECT pinned FROM comments WHERE id=?`, [req.params.id])
  if (!c[0]) return res.status(404).json({ error: '评论不存在' })
  await q(`UPDATE comments SET pinned=? WHERE id=?`, [c[0].pinned ? 0 : 1, req.params.id])
  res.json({ ok: true, pinned: !c[0].pinned })
})

app.use('/admin', express.static('admin'))
app.use('/healthz', (req, res) => res.json({ ok: true }))

init().then(() => {
  app.listen(PORT, '127.0.0.1', () => console.log(`PREDICT·M api on :${PORT}`))
}).catch((e) => { console.error(e); process.exit(1) })
