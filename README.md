# 📸 Telegram 预览页面爬虫

> 纯 HTTP 爬虫，不需要 Telegram 账号！

## 🎯 功能

PreviewCrawler 是一个专门爬取 Telegram 预览页面（t.me）的爬虫，用于：

1. **补全频道信息**
   - 头像（avatar）
   - 名称（name）
   - 描述（description）

2. **追踪订阅数**
   - 实时订阅人数
   - 历史变化记录（`memberHistory`）
   - **⭐ 增长趋势统计（v2.2 新增）**
     - 最近7天增长
     - 最近30天增长
     - 日均增长
     - 增长率
     - 增长趋势判断

3. **权重计算**
   - 基于订阅数
   - 基于增长率
   - 用于排序和推荐

4. **⭐ 个人用户识别（v2.1.0 新增，v2.1.2 优化）**
   - **准确率 99%+**（使用按钮文本判断）
   - 自动识别个人用户、机器人、客服账号
   - 从 `channels` 集合删除
   - 移至 `entities` 集合
   - 避免 NetworkCrawler 浪费 API

5. **⭐ 不存在用户名识别（v2.1.1 新增）**
   - 自动识别已删除/不存在的用户名
   - 从 `channels` 集合删除
   - 移至 `entities` 集合（标记不可访问）
   - 90天后自动重新检查

---

## 🚀 快速开始

### 1. 安装依赖

```bash
cd PreviewCrawler
npm install
```

### 2. 配置环境变量

```bash
# 复制模板
cp env.template .env

# 修改配置（如果需要）
nano .env
```

### 3. 启动爬虫

**方式 1: 直接启动（推荐）**
```bash
node bot.js
```

**方式 2: PM2 启动（生产环境）**
```bash
pm2 start bot.js --name PreviewCrawler
pm2 logs PreviewCrawler
```

**方式 3: 使用 scripts（带定时任务）**
```bash
# 立即运行一次
node scripts/start_preview_crawler.js --now

# 启动定时任务（每天凌晨3点）
node scripts/start_preview_crawler.js
```

---

## ⚙️ 配置说明

### 环境变量（.env）

```bash
# 数据库配置
MONGODB_URI=mongodb://127.0.0.1:27017,127.0.0.1:27018/?replicaSet=LocalRS_01
DB_NAME=06_DB_crawler

# 爬虫配置
CONCURRENT_REQUESTS=3          # 并发请求数（2-3 推荐）
DELAY_BETWEEN_REQUESTS=2000    # 请求间隔（毫秒）
CONTINUOUS_MODE=true           # 持续运行模式
CHECK_INTERVAL_HOURS=24        # 检查间隔（小时）
```

### 配置建议

| 参数 | 推荐值 | 说明 |
|------|--------|------|
| CONCURRENT_REQUESTS | 2-3 | 太高可能被限流 |
| DELAY_BETWEEN_REQUESTS | 2000-3000 | 避免请求过快 |
| CONTINUOUS_MODE | true | 持续运行，定期检查 |
| CHECK_INTERVAL_HOURS | 24 | 每天检查一次 |

---

## 📊 工作流程

```
1. 从数据库读取频道列表
   └─ 筛选需要更新的频道
      （根据 updatedAt 和优先级）

2. 并发爬取预览页面
   ├─ 发起 HTTP 请求到 t.me/username
   ├─ 解析 HTML（cheerio）
   └─ 提取：头像、名称、描述、订阅数

3. 更新数据库
   ├─ 保存基础信息
   ├─ 记录订阅历史
   ├─ 计算权重
   └─ 更新 updatedAt

4. 统计报告
   └─ 处理总数、成功数、失败数、权重更新数

5. 等待下次检查
   └─ 如果是持续运行模式，等待 CHECK_INTERVAL_HOURS
```

---

## 📁 文件结构

```
PreviewCrawler/
├── bot.js                          # 主程序入口
├── env.template                    # 环境变量模板
├── package.json                    # 依赖配置
│
├── modules/
│   ├── index.js                    # 模块入口
│   └── PreviewCrawler/
│       ├── index.js                # 爬虫核心
│       └── scheduler.js            # 定时任务调度器
│
├── scripts/
│   ├── start_preview_crawler.js   # 启动脚本（带定时任务）
│   └── create_indexes.js          # 创建数据库索引
│
├── db/
│   └── db6_crawler.js              # 数据库连接
│
└── utils/
    └── logger.js                   # 日志工具
```

---

## 🛠️ 脚本说明

### 1. `bot.js` - 主程序

**功能：** 持续运行的爬虫程序

**启动：**
```bash
node bot.js

# 或使用 PM2
pm2 start bot.js --name PreviewCrawler
```

**输出示例：**
```
🌐 Telegram 预览页面爬虫系统
======================================================================

🔧 连接数据库...
✅ 数据库连接成功
📊 数据库: 06_DB_crawler

⚙️  爬虫配置:
   并发请求数: 3
   请求间隔: 2000ms
   超时时间: 15000ms
   持续运行: ✅ 是
   检查间隔: 24小时

🚀 启动预览页面爬虫...

📊 开始爬取预览页面数据
======================================================================
总频道数: 1912
需要更新: 856 个
并发数: 3
延迟: 2000ms
======================================================================

🌐 [1/856] @shenmashenma
   ✅ 成功 | 订阅: 12,345 | 权重: 12,345

...

✅ 爬虫运行完成
⏰ 将在 24 小时后重新检查
```

---

### 2. `scripts/start_preview_crawler.js` - 定时任务

**功能：** 带 cron 定时任务的爬虫

**启动：**
```bash
# 立即运行一次
node scripts/start_preview_crawler.js --now

# 启动定时任务（默认每天凌晨3点）
node scripts/start_preview_crawler.js

# 自定义时间（每6小时）
node scripts/start_preview_crawler.js --schedule "0 */6 * * *"
```

---

### 3. `scripts/create_indexes.js` - 创建索引

**功能：** 创建数据库索引以提升查询性能

**启动：**
```bash
node scripts/create_indexes.js
```

---

## 📊 数据库结构

### `channels` 集合

```javascript
{
  _id: ObjectId,
  username: "shenmashenma",
  
  // 预览页面爬虫更新的字段
  name: "什么什么",
  description: "频道描述...",
  avatar: "https://cdn4.telegram-cdn.org/...",
  
  stats: {
    members: 12345,
    memberHistory: [
      {
        date: Date,
        members: 12345,
        change: +123,
        changePercent: 1.01
      }
    ],
    growth: {
      last7Days: +500,
      last30Days: +2000,
      growthRate: 0.05
    }
  },
  
  weight: 12345,  // 权重（用于排序）
  
  meta: {
    isActive: true,
    previewCrawl: {
      lastChecked: Date,
      nextCheckTime: Date,
      checkInterval: 86400000
    }
  },
  
  updatedAt: Date
}
```

---

## 🔍 常见问题

### 1. 为什么不需要 Telegram 账号？

PreviewCrawler 只爬取 **公开的预览页面**（t.me/username），不需要登录 Telegram。

### 2. 会被限流吗？

预览页面有访问频率限制，所以：
- 使用较低的并发数（2-3）
- 添加请求延迟（2-3秒）
- 如果遇到限流，会自动跳过并稍后重试

### 3. 如何调整爬取频率？

修改 `.env` 中的：
- `CONCURRENT_REQUESTS` - 并发数
- `DELAY_BETWEEN_REQUESTS` - 请求间隔
- `CHECK_INTERVAL_HOURS` - 检查间隔

### 4. 如何查看日志？

```bash
# PM2 方式
pm2 logs PreviewCrawler

# 直接运行方式
# 日志会直接输出到终端
```

### 5. 如何停止爬虫？

```bash
# PM2 方式
pm2 stop PreviewCrawler

# 直接运行方式
# 按 Ctrl + C
```

---

## 🎯 与其他爬虫的区别

| 爬虫 | 需要账号 | 数据来源 | 功能 |
|------|---------|---------|------|
| **PreviewCrawler** | ❌ 不需要 | t.me 预览页面 | 头像、订阅数、权重 |
| **NetworkCrawler** | ✅ 需要 | Telegram API | 消息、链接、网络关系 |
| **BotSearchCrawler** | ✅ 需要 | Telegram Bot | 关键词搜索、发现新频道 |

---

## 📝 注意事项

1. **不要过于频繁**
   - 预览页面有访问频率限制
   - 建议每天检查1-2次

2. **监控失败率**
   - 如果失败率过高，降低并发数
   - 增加请求延迟

3. **数据库索引**
   - 首次运行前，执行 `node scripts/create_indexes.js`

4. **资源占用**
   - 内存占用：< 100MB
   - CPU 占用：低（HTTP 请求为主）

---

## 🚀 下一步

1. ✅ 启动 PreviewCrawler
2. ✅ 检查数据库，确认数据更新
3. ⏳ 结合 NetworkCrawler 和 BotSearchCrawler 使用

---

## 🎯 个人用户识别（v2.1 新功能）⭐

### 功能说明

PreviewCrawler 现在可以**自动识别个人用户**，并将其从 `channels` 集合移至 `entities` 集合。

### 为什么需要？

```
channels 集合（优化前）
├─ @bbcchinese     ✅ 频道
├─ @telegram_news  ✅ 频道
├─ @hongzhong      ❌ 个人用户（脏数据！）
└─ @john_doe       ❌ 个人用户（脏数据！）

问题：
- NetworkCrawler 浪费 API 尝试访问个人用户
- 数据质量差
- 可能触发 FloodWait
```

### 工作流程

```
PreviewCrawler 爬取
    ↓
识别为个人用户？
    ├─ 是 → 删除 channels + 添加到 entities
    └─ 否 → 正常更新 channels
    ↓
NetworkCrawler 下次遇到
    ↓
检查 entities 缓存
    ↓
⚡ 跳过！节省 API
```

### 识别逻辑（v2.1.2 优化：准确率 99%+）⭐

**核心判断：按钮文本（优先级最高）**

| 特征 | 频道/群组 | 个人用户/机器人 |
|------|-----------|---------------|
| **🔘 操作按钮** ⭐ | `Join Channel` / `View in Telegram` | `Send Message` |
| **订阅者信息** | 有 `subscribers` 或 `members` | 无 |
| **在线状态** | 无 | 有 `last seen`、`online` |
| **页面标记** | `data-type="channel"` | `data-type="user"` |

**为什么按钮判断最准确？**
- 直接读取 Telegram 官方的判断结果
- 不受其他因素（如描述、Extra区域内容）干扰
- 准确率从 85% 提升到 99%+

### 示例输出

```
[1/1523] 处理: @bbcchinese
   ✅ 🖼️ BBC News 中文 | 订阅: 12,345 | 权重: 12,345 (0)

[2/1523] 处理: @xj9418
   👤 🖼️ 星际娱乐~客服 | 类型: 个人用户 → 已移至 entities ✅

[3/1523] 处理: @hongzhong
   👤 🖼️ Hong Zhong | 类型: 个人用户 → 已移至 entities ✅

📊 爬取完成！
======================================================================
✅ 成功: 1297
❌ 失败: 112
🖼️  有头像: 1180 / 1297
👤 个人用户（已移至 entities）: 52  ⭐
🚫 不存在用户名（已删除）: 60
======================================================================
```

### 测试

```bash
# 测试个人用户识别功能
node scripts/test_user_detection.js

# 查询移动的个人用户
mongosh
use 06_DB_crawler
db.entities.find({ 'meta.movedFromChannels': true }).count()
```

### 更多信息

查看 `CHANGELOG_个人用户识别.md` 了解完整实现细节。

---

## 🚫 不存在用户名识别（v2.1.1 新功能）⭐

### 功能说明

PreviewCrawler 现在可以**自动识别已删除/不存在的用户名**，并从 `channels` 集合删除。

### 识别场景

| 场景 | 预览页面显示 | 处理方式 |
|------|-------------|---------|
| **已改名** | "此用户名似乎不存在" | 删除 + 标记 not_found |
| **已删除** | "If you have Telegram, you can contact..." | 删除 + 标记 not_found |
| **被封禁** | 空白页面（无任何内容） | 删除 + 标记 not_found |

### 示例输出

```
[1/1409] 处理: @ur2k0
   🚫 用户名不存在 → 已从 channels 删除 ✅

[2/1409] 处理: @x6fez
   🚫 页面无内容（可能已删除） → 已从 channels 删除 ✅

[3/1409] 处理: @bbcchinese
   ✅ 🖼️ BBC News 中文 | 订阅: 12,345 | 权重: 12,345 (0)

📊 爬取完成！
======================================================================
✅ 成功: 1297
❌ 失败: 112
👤 个人用户（已移至 entities）: 52
🚫 不存在用户名（已删除）: 112  ⭐ 新增
======================================================================
```

### 数据处理

```javascript
// entities 集合
{
    username: 'ur2k0',
    entityType: 'not_found',     // ⭐ 标记为不存在
    checkInfo: {
        isAccessible: false,     // ⭐ 不可访问
        recheckAfter: Date + 90天 // 90天后重新检查
    }
}
```

### 为什么 90 天后重新检查？

- 用户名可能被释放后重新注册
- 频道可能解封后恢复
- 确保不会永久遗漏恢复的频道

### 更多信息

查看 `CHANGELOG_不存在用户名识别.md` 了解完整实现细节。

---

**最后更新:** 2025-10-27  
**版本:** 2.1.2（个人用户识别优化 - 按钮判断法，准确率 99%+）
