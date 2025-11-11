# 🕷️ Telegram 网络爬虫系统

基于 MTProto 协议的 Telegram 频道网络爬虫，使用 BFS 递归算法实现百万级频道收集。

---

## 🎯 项目目标

- ✅ 收集 **50-100万** Telegram 频道数据
- ✅ 多账号轮换，避免 FloodWait
- ✅ 智能链接提取（描述 + 置顶消息）
- ✅ BFS 递归爬虫（网络效应）
- ✅ 可中断恢复（进度保存）
- ✅ 实时统计和监控

---

## ⚡ 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

```bash
# 复制配置模板
cp .env.crawler .env

# 编辑 .env 文件，填入您的账号信息
# 至少需要配置 1 个账号（建议 2-3 个）
```

### 3. 首次登录

```bash
# 运行爬虫（首次会要求输入验证码）
node bot_crawler.js
```

首次运行时，系统会要求：
1. 输入验证码（Telegram 会发送到您的手机）
2. 如果开启了两步验证，输入密码
3. 登录成功后会生成 `session_*.txt` 文件

### 4. 后续运行

```bash
# 直接运行，自动登录
node bot_crawler.js
```

---

## 📊 性能预期

### 2个账号

```
处理速度: 1-2秒/频道
每小时: 3,600-7,200 个频道
每天: 86,400-172,800 个频道
100万频道需要: 6-12 天
```

### 3个账号

```
处理速度: 1-2秒/频道
每小时: 5,400-10,800 个频道
每天: 129,600-259,200 个频道
100万频道需要: 4-8 天
```

---

## 🔧 配置说明

### 环境变量 (.env)

```env
# 账号配置（至少1个）
TELEGRAM_API_ID_1=your_api_id
TELEGRAM_API_HASH_1=your_api_hash
TELEGRAM_PHONE_1=+1234567890

# 数据库
MONGODB_URI=mongodb://localhost:27017

# 种子频道（逗号分隔）
SEED_CHANNELS=durov,telegram,bbcchinese

# 爬虫配置
PROCESS_DELAY=2000                # 处理间隔(ms)
SAVE_PROGRESS_INTERVAL=100        # 保存进度间隔
```

### 种子频道选择

选择**链接丰富**的频道作为种子：

```javascript
推荐种子类型：
✅ 频道目录/导航 (链接多)
✅ 资讯聚合频道 (推荐其他频道)
✅ 知名大频道 (相关频道多)

示例种子：
- durov (Telegram 创始人)
- telegram (官方频道)
- bbcchinese (BBC 中文)
- dw_chinese (德国之声中文)
```

---

## 🚀 使用方法

### 方法1：正常启动

```bash
node bot_crawler.js
```

### 方法2：从进度恢复

```bash
# 如果爬取中断，可以从进度文件恢复
node bot_crawler.js resume ./progress_crawler_1234567890.json
```

### 方法3：添加到 package.json

```json
{
  "scripts": {
    "crawler": "node bot_crawler.js",
    "crawler:resume": "node bot_crawler.js resume"
  }
}
```

然后：

```bash
npm run crawler
```

---

## 📁 项目结构

```
MTProto_Bot(爬虫)/
├── bot_crawler.js              # 🚀 爬虫主程序入口
│
├── lifecycleManager/
│   ├── MTProto.js             # MTProto 客户端管理
│   └── AccountPool.js         # 🔥 账号池管理器（新）
│
├── modules/
│   └── NetworkCrawler/         # 🔥 网络爬虫模块（新）
│       ├── index.js           # 爬虫入口
│       ├── crawler.js         # BFS 爬虫引擎
│       ├── channelProcessor.js # 频道处理器
│       └── linkExtractor.js   # 链接提取器
│
├── db/
│   ├── index.js               # 数据库统一入口
│   └── db6_crawler.js         # 🔥 爬虫数据库（新）
│
├── utils/                      # 工具模块（复用）
├── service/                    # 中间件（复用）
│
├── .env                        # 环境配置
├── session_*.txt               # 登录会话（自动生成）
└── progress_crawler_*.json     # 爬取进度（自动生成）
```

---

## 🔍 核心功能

### 1. 智能链接提取

```javascript
提取来源：
✅ 频道描述（最重要）
✅ 置顶消息
✅ 按钮链接（可选）

提取格式：
✅ @username
✅ t.me/username
✅ telegram.me/username

速度优化：
⚡ 不读取历史消息
⚡ 1-2秒/频道
⚡ FloodWait 风险极低
```

### 2. BFS 递归算法

```
种子频道(100个)
    ↓ 提取链接
第1层(1,000个)
    ↓ 递归提取
第2层(10,000个)
    ↓ 递归提取
第3层(100,000个)
    ↓ 继续...
最终: 50-100万频道
```

### 3. 多账号轮换

```
账号1 → 处理 → FloodWait → 冷却
账号2 → 接管 → FloodWait → 冷却
账号3 → 接管 → 完成任务
    ↓
账号1 冷却完成 → 恢复可用
```

### 4. FloodWait 处理

```javascript
检测到 FLOOD_WAIT：
1. 立即切换到下一个账号
2. 设置当前账号冷却时间
3. 继续爬取（无需等待）
4. 冷却结束后自动恢复

优势：
✅ 不中断爬取
✅ 自动恢复
✅ 高可用性
```

---

## 📊 监控和统计

### 运行时监控

```
=================================================================
📊 爬取统计
=================================================================
⏱️  运行时间: 125 分钟
🔍 已发现: 45,678 个频道
✅ 已处理: 45,234 个频道
⏳ 待处理: 234 个频道
💾 已保存: 44,891 个频道
❌ 失败: 343 个频道
🔗 发现链接: 12,456 个
=================================================================

📱 账号池状态
=================================================================
总账号数: 2
可用账号: 2
冷却中: 0

✅ 账号1 (+18169804797)
   请求: 831 | 成功: 821 | 失败: 10 | 限流: 2

✅ 账号2 (+16069530991)
   请求: 745 | 成功: 738 | 失败: 7 | 限流: 1
=================================================================
```

### 数据库查询

```javascript
// 连接 MongoDB
use telegram_crawler

// 查看总数
db.channels.count()

// Top 10 频道
db.channels.find().sort({"stats.members": -1}).limit(10)

// 搜索频道
db.channels.find({name: /新闻/})

// 统计订阅数
db.channels.aggregate([
  {$group: {_id: null, total: {$sum: "$stats.members"}}}
])
```

---

## 🛡️ 错误处理

### FloodWait

```
现象: FLOOD_WAIT_XX
原因: 请求过快，Telegram 限流
处理: 自动切换账号，设置冷却时间
```

### 频道不存在

```
现象: USERNAME_INVALID / CHANNEL_PRIVATE
原因: 频道不存在或私有
处理: 标记为失败，不重试
```

### 所有账号冷却

```
现象: 无可用账号
原因: 所有账号都在冷却期
处理: 等待最短冷却时间，自动恢复
```

---

## 💾 数据结构

### channels 集合

```javascript
{
  username: 'channelname',
  name: '频道名称',
  description: '频道描述',
  avatar: '头像URL',
  
  stats: {
    members: 10000,        // 订阅数
    posts: 0,              // 消息数
    photos: 10,
    videos: 5,
    files: 2,
    links: 8
  },
  
  isVerified: false,       // 是否认证
  isScam: false,           // 是否诈骗
  isFake: false,           // 是否假冒
  isRestricted: false,     // 是否受限
  isMegagroup: false,      // 是否超级群组
  
  discoveredLinks: [       // 发现的链接
    'link1',
    'link2'
  ],
  
  source: 'network_crawler',
  lastChecked: Date,
  isActive: true,
  createdAt: Date,
  updatedAt: Date
}
```

---

## 🔐 安全注意事项

### 1. Session 文件

```
⚠️ session_*.txt 包含登录凭据
✅ 已添加到 .gitignore
❌ 不要上传到 GitHub
❌ 不要公开分享
```

### 2. 账号安全

```
✅ 使用小号（不要用主账号）
✅ 准备 2-3 个账号
✅ 遵守 Telegram ToS
❌ 不要过于频繁请求
```

### 3. 数据使用

```
✅ 仅用于合法目的
✅ 尊重隐私
✅ 不滥用数据
```

---

## 🚨 常见问题

### Q1: 首次登录需要什么？

```
A: 需要输入验证码
- Telegram 会发送验证码到您的手机
- 如开启两步验证，还需输入密码
- 登录成功后会保存 session，下次自动登录
```

### Q2: 如何提升速度？

```
A: 增加账号数量
- 2个账号: 约6-12天完成100万
- 3个账号: 约4-8天完成100万
- 5个账号: 约2-5天完成100万
```

### Q3: 会被封号吗？

```
A: 正常使用不会
- 遵守频率限制
- 使用真实账号
- 不要过度频繁
- 有自动FloodWait处理
```

### Q4: 可以中断吗？

```
A: 可以随时中断
- 按 Ctrl+C 中断
- 自动保存进度
- 下次可以恢复运行
```

---

## 📈 优化建议

### 1. 种子频道优化

```
选择技巧：
✅ 选择"频道导航"类型（链接最多）
✅ 选择活跃的大频道
✅ 覆盖不同分类（新闻/科技/生活等）

避免：
❌ 单个用户的小频道
❌ 僵尸频道
❌ 纯图片/视频频道（链接少）
```

### 2. 性能优化

```
提升速度：
✅ 增加账号数量（最有效）
✅ 降低 PROCESS_DELAY（谨慎）
✅ 使用 SSD 硬盘
✅ 好的网络连接

保持稳定：
✅ 不要低于 1000ms 延迟
✅ 定期备份数据库
✅ 监控资源使用
```

### 3. 数据质量优化

```
提升质量：
✅ 定期验证频道有效性
✅ 清理失效频道
✅ 添加分类标签
✅ 人工审核抽查
```

---

## 📞 技术支持

### 相关文档

```
📄 最终方案的确定.md - 完整技术方案
📄 Client API.txt - 账号信息
📄 README.md - 原 MTProto 机器人说明
```

### 联系方式

如有问题，请检查：
1. 日志输出（控制台）
2. MongoDB 连接状态
3. 账号配置是否正确
4. Session 文件是否生成

---

## 🎉 开始使用

```bash
# 1. 配置账号
cp .env.crawler .env
# 编辑 .env 文件

# 2. 运行爬虫
node bot_crawler.js

# 3. 查看数据
mongo
use telegram_crawler
db.channels.find().limit(10)
```

**祝您爬取顺利！** 🚀

---

*版本: v1.0*  
*最后更新: 2025-10-22*

