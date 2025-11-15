# PreviewCrawler_Update - 多Worker配置说明

## 🎯 核心原理

**一份代码 + 多个环境变量配置 = 无限个Worker实例**

```
                    同一份 bot.js
                         ↓
        ┌────────────────┼────────────────┐
        ↓                ↓                ↓
   Worker 1          Worker 2          Worker 3
 (WORKER_INDEX=0)  (WORKER_INDEX=1)  (WORKER_INDEX=2)
        ↓                ↓                ↓
  处理频道 0,3,6...  处理频道 1,4,7...  处理频道 2,5,8...
```

### 数据分片逻辑

```javascript
// bot.js 中的代码
const workerIndex = parseInt(process.env.WORKER_INDEX) || 0;
const totalWorkers = parseInt(process.env.TOTAL_WORKERS) || 1;

// 过滤出属于当前 Worker 的频道
channels = channels.filter((ch, index) => index % totalWorkers === workerIndex);
```

**与 PreviewCrawler_New 的区别：**

| 特性 | PreviewCrawler_New | PreviewCrawler_Update |
|------|-------------------|---------------------|
| **处理对象** | 新频道（hasData = false） | 已有数据的频道（hasData = true） |
| **检查频率** | 60秒 | 24小时 |
| **并发数** | 5 | 3 |
| **分级更新** | ❌ | ✅（热门/中等/小型） |

---

## 📊 当前配置：2个Worker（默认）

### 配置概览

```javascript
// ecosystem.config.js
{
  apps: [
    {
      name: 'preview-update-1',
      env: {
        WORKER_INDEX: 0,
        TOTAL_WORKERS: 2  // ← 总共2个Worker
      }
    },
    {
      name: 'preview-update-2',
      env: {
        WORKER_INDEX: 1,
        TOTAL_WORKERS: 2  // ← 总共2个Worker
      }
    }
  ]
}
```

### 分级更新策略

**热门频道（≥10万订阅）：**
- 更新间隔：每天
- 优先级：最高

**中等频道（1-10万订阅）：**
- 更新间隔：每3天
- 优先级：中等

**小型频道（<1万订阅）：**
- 更新间隔：每7天
- 优先级：最低

### 启动命令

```bash
cd /Volumes/.990Pro_macbook/Cursor工作区/996007工作区/PreviewCrawler_Update

# 启动所有 Worker
pm2 start ecosystem.config.js

# 查看状态
pm2 status

# 查看日志
pm2 logs

# 查看单个 Worker 日志
pm2 logs preview-update-1
pm2 logs preview-update-2

# 重启所有
pm2 restart all

# 停止所有
pm2 stop all
```

---

## 🚀 扩展到3个Worker

### Step 1: 编辑 ecosystem.config.js

修改所有Worker的 `TOTAL_WORKERS` 并取消注释 Worker 3：

```javascript
// Worker 1
env: {
  WORKER_INDEX: 0,
  TOTAL_WORKERS: 3  // ← 改为 3
}

// Worker 2
env: {
  WORKER_INDEX: 1,
  TOTAL_WORKERS: 3  // ← 改为 3
}

// Worker 3（取消注释）
{
  name: 'preview-update-3',
  env: {
    WORKER_INDEX: 2,
    TOTAL_WORKERS: 3  // ← 启用
  }
}
```

### Step 2: 重启

```bash
pm2 restart all
```

### Step 3: 验证

```bash
pm2 status

# 应该看到3个进程
# preview-update-1  online
# preview-update-2  online
# preview-update-3  online
```

---

## 📈 性能对比

### 单Worker vs 多Worker

| Worker数 | 并发数/Worker | 总并发 | 理论速度提升 |
|---------|-------------|-------|------------|
| 1个     | 3           | 3     | 1x（基准）  |
| 2个     | 3           | 6     | **2x** ⭐   |
| 3个     | 3           | 9     | **3x** ⭐   |
| 4个     | 3           | 12    | **4x** ⭐   |
| 5个     | 3           | 15    | **5x** ⭐   |

### 实际预期（4万已有数据的频道）

| Worker数 | 预计完成时间（完整轮次） | 说明 |
|---------|---------------------|------|
| 1个     | ~37小时             | 基准速度 |
| 2个     | ~18.5小时           | **推荐配置** ⭐ |
| 3个     | ~12小时             | 性能提升明显 |

**注意：** Update程序按分级策略更新，不是所有频道每天都更新：
- 热门频道：每天更新
- 中等频道：每3天更新
- 小型频道：每7天更新

---

## ⚠️ 注意事项

### 1. TOTAL_WORKERS 必须一致

**❌ 错误配置：**
```javascript
Worker 1: TOTAL_WORKERS: 2
Worker 2: TOTAL_WORKERS: 3  // 不一致！
```

**结果：数据会丢失或重复处理！**

**✅ 正确配置：**
```javascript
Worker 1: TOTAL_WORKERS: 2
Worker 2: TOTAL_WORKERS: 2  // 统一
```

### 2. Worker数量建议

- **测试环境：** 1-2个
- **生产环境（<5万频道）：** 2个 ⭐
- **生产环境（>5万频道）：** 2-3个

### 3. 与 PreviewCrawler_New 的协作

```
NetworkCrawler 发现新频道
    ↓
PreviewCrawler_New 快速补全（60秒检查）
    ↓
设置 hasData = true
    ↓
PreviewCrawler_Update 定期更新（24小时检查）
    ├─ 热门频道：每天
    ├─ 中等频道：每3天
    └─ 小型频道：每7天
```

---

## 🛠️ 故障排查

### 问题1：某些频道被跳过

**检查：**
```bash
# 查看日志
pm2 logs preview-update-1 --lines 100

# 确认所有Worker在线
pm2 status
```

### 问题2：更新速度慢

**可能原因：**
- 大量热门频道需要每天更新
- 账号FloodWait限流

**解决：**
```bash
# 查看账号FloodWait统计
mongo
> use 06_DB_crawler
> db.accounts.aggregate([
    { $match: { assignedTo: 'PreviewCrawler_Update' } },
    { $group: {
        _id: null,
        totalFloodWait: { $sum: '$stats.floodWaitCount' }
    }}
])
```

---

## 📝 配置模板

### 2个Worker（默认）
```javascript
TOTAL_WORKERS: 2
Worker 1: WORKER_INDEX=0
Worker 2: WORKER_INDEX=1
```

### 3个Worker
```javascript
TOTAL_WORKERS: 3
Worker 1: WORKER_INDEX=0
Worker 2: WORKER_INDEX=1
Worker 3: WORKER_INDEX=2  // 取消注释
```

---

## 💡 最佳实践

1. **不需要过多Worker**
   - Update程序是定期更新，不是持续高频
   - 2个Worker已足够，除非频道数超过10万

2. **监控日志**
   ```bash
   pm2 logs --lines 50
   ```

3. **定期重启**
   ```bash
   # 每周重启一次
   pm2 restart all
   ```

---

## 📊 统计查询

### 查询各级别频道数量

```javascript
// 连接MongoDB
mongo
> use 06_DB_crawler

// 热门频道（≥10万）
> db.channels.countDocuments({
    'dataSources.previewPage.hasData': true,
    'stats.members': { $gte: 100000 }
})

// 中等频道（1-10万）
> db.channels.countDocuments({
    'dataSources.previewPage.hasData': true,
    'stats.members': { $gte: 10000, $lt: 100000 }
})

// 小型频道（<1万）
> db.channels.countDocuments({
    'dataSources.previewPage.hasData': true,
    'stats.members': { $lt: 10000 }
})
```

### 查询待更新频道

```javascript
// 热门频道（需要每天更新）
> db.channels.countDocuments({
    'dataSources.previewPage.hasData': true,
    'stats.members': { $gte: 100000 },
    'meta.previewCrawl.lastChecked': {
        $lte: new Date(Date.now() - 24 * 60 * 60 * 1000)
    }
})
```

---

**最后更新：** 2025-11-13
**当前配置：** 2个Worker（推荐）
**处理对象：** 已有数据的频道（hasData = true）
**更新策略：** 分级更新（热门每天、中等3天、小型7天）

