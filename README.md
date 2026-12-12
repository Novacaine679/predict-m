# PREDICT·M 预测市场

类 Polymarket 的移动端预测市场网站（积分版）。线上地址: https://met-ai.io/

## 功能

- 事件市场: 多分类行情列表、置顶、搜索、收藏
- 下单: YES/NO 池子制下注, 平台抽水 3% (后台可调)
- 串关 Parlay: 2~4 场组合, 组合赔率按各场池子实时计算, 上限 100x
- 提前卖出: 持仓按当前池子估值 × (1-5% 折价) 卖给平台
- 充值/提现: USDT (BSC) 转账 + 哈希审核, 1 积分 = 1 USDT
- 邀请返佣: 好友充值返 5%, 好友每笔下注返 1%, 永久有效
- 新手任务: 首次下注 +200 / 首次充值 ≥100 奖 +500
- 消息中心: 结算/充值/提现/返佣/任务通知, 未读角标
- 评论区: 点赞、管理员置顶
- 战绩分享卡: Canvas 生成图片一键保存
- 管理后台: `/admin` 市场创建/结算、充提审核、用户积分调整、参数设置、评论置顶、Polymarket 热门市场一键导入(自动翻译标题与规则, 可选每 6 小时自动同步)

## 技术栈

- 前端: React 19 + Vite 8 + Tailwind CSS 4 (移动端优先, 炭黑 + 淡紫主题, 全圆角 + iOS 式动画)
- 后端: Node.js + Express + MySQL, JWT 钱包签名登录 (SIWE 风格)
- 部署: pm2 + Nginx 反代

## 目录

```
src/            前端 React 源码
  App.jsx       路由/全局状态/底部导航
  Home.jsx      行情首页
  Detail.jsx    市场详情 + 下注 + 评论
  Tabs.jsx      持仓(卖出/串关记录) / 排行 / 我的(邀请/分享卡/充提)
  Slip.jsx      串关单浮动条与下单面板
  Notify.jsx    消息中心
  ui.jsx        图标/卡片/工具函数
server/
  index.js      Express API + 结算/返佣/通知逻辑
  admin/        管理后台静态页
```

## 本地运行

```bash
cp .env.example .env   # 配置 JWT_SECRET / DB_HOST / DB_USER / DB_PASSWORD / DB_NAME
cd server && npm i && node index.js
npm i && npm run dev
```

## 环境变量

| 变量 | 说明 |
| --- | --- |
| JWT_SECRET | 登录令牌密钥 |
| DB_HOST / DB_USER / DB_PASSWORD / DB_NAME | MySQL 连接 |

## 备注

- `public/images/` 与 `src/assets/` 下的图片为二进制资源, 未纳入仓库, 线上备份在服务器 `/var/www/sites/predict.app/dist/images/`; 分类图可用管理后台 Polymarket 导入重新生成
- 管理后台地址 `/admin`, 管理员为数据库中 `is_admin=1` 的钱包地址
