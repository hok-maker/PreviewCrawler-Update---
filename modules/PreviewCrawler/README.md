# 预览页面爬虫模块

## 📖 功能说明

预览页面爬虫模块负责：
1. **补全频道数据**：头像、名称、描述、订阅人数
2. **追踪订阅变化**：记录30天订阅历史
3. **计算权重**：基于订阅数和增长趋势，检测刷量行为
4. **定时调度**：每天凌晨3点自动运行

---

## 🚀 快速开始

### 方式1：独立运行（推荐开发测试）

```bash
node scripts/start_preview_crawler.js --now
```

### 方式2：集成到主程序（推荐生产环境）

在 `bot.js` 中添加：

```javascript
const { PreviewCrawlerScheduler } = require('./modules');

// 数据库连接后
const scheduler = new PreviewCrawlerScheduler(db, {
    delayBetweenRequests: 2000,
    concurrentRequests: 3,
    timeout: 15000
});

// 启动定时任务
scheduler.start('0 3 * * *');  // 每天凌晨3点
```

---

## ⚙️ 配置参数

### 基础配置

| 参数 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `delayBetweenRequests` | number | 2000 | 请求间隔（毫秒） |
| `concurrentRequests` | number | 3 | 并发请求数 |
| `timeout` | number | 15000 | 请求超时（毫秒） |
| `runImmediately` | boolean | false | 启动时立即运行一次 |

### 权重计算配置（可选）

```javascript
{
    growthBonusRatio: 0.1,           // 增长加分系数（10%）
    abnormalPenaltyRatio: 0.5,       // 异常惩罚系数（50%）
    decreasePenaltyRatio: 0.2,       // 下降惩罚系数（20%）
    
    abnormalThresholds: {
        extremePercent: 50,           // 极度异常：>50%
        highPercent: 20,              // 高增长：>20%
        highMultiple: 3,              // 高倍数：历史平均的3倍
        largeAmount: 10000,           // 大量增长：>10000
        largeMultiple: 5              // 大倍数：日均的5倍
    }
}
```

---

## 📊 权重计算规则

### 公式

```
权重 = 基础权重 + 增长加分 - 异常惩罚

其中：
- 基础权重 = 当前订阅人数
- 增长加分 = min(增长人数 × 0.1, 订阅人数 × 0.1)
- 异常惩罚 = 异常增长人数 × 0.5
```

### 异常检测规则

| 规则 | 条件 | 说明 |
|------|------|------|
| 规则1 | 单日增长 > 50% | 极度异常 |
| 规则2 | 单日增长 > 20% 且是历史平均的3倍以上 | 增长异常加速 |
| 规则3 | 单日增长 > 10,000 且是日均的5倍以上 | 大量增长异常 |

### 计算示例

#### 正常增长
```
订阅: 120,000 → 121,000 (+1,000, +0.83%)
历史日均: 800

权重计算:
- 基础: 121,000
- 加分: 1,000 × 0.1 = 100
- 惩罚: 0
- 最终: 121,100
```

#### 异常暴涨（刷量）
```
订阅: 100,000 → 150,000 (+50,000, +50%)
历史日均: 1,000

权重计算:
- 基础: 150,000
- 加分: 0 (被异常检测)
- 惩罚: 50,000 × 0.5 = 25,000
- 最终: 125,000 (降权)
```

---

## 📁 数据库字段

### channels 集合更新字段

```javascript
{
    // 基础信息（预览页面获取）
    name: 'BBC News 中文',
    description: 'BBC中文网新闻频道',
    avatar: 'https://cdn4.telegram-cdn.org/...',
    
    // 统计
    'stats.members': 120000,
    'stats.memberHistory': [
        {
            date: ISODate(),
            members: 120000,
            change: 1000,
            changePercent: 0.84,
            weight: 120100,         // ⭐ 当日权重
            weightReason: '正常增长' // ⭐ 权重原因
        }
    ],
    
    // ⭐ 权重（新增）
    weight: {
        value: 120100,              // 当前权重
        baseWeight: 120000,         // 基础权重
        growthBonus: 100,           // 增长加分
        abnormalPenalty: 0,         // 异常惩罚
        lastCalculated: ISODate(),
        calculationReason: '正常增长'
    },
    
    // 元数据
    'meta.isActive': true,
    'meta.previewCrawl.lastChecked': ISODate(),
    'meta.previewCrawl.lastSuccess': ISODate(),
    
    // 数据源
    'dataSources.previewPage': {
        lastUpdate: ISODate(),
        hasData: true,
        hasAvatar: true
    }
}
```

### preview_crawl_logs 集合（新增）

```javascript
{
    _id: ObjectId,
    startTime: ISODate('2025-10-27 03:00:00'),
    endTime: ISODate('2025-10-27 03:45:23'),
    duration: 2723000,
    
    success: true,
    
    stats: {
        processed: 2450,
        success: 2398,
        failed: 52,
        withAvatar: 2350,
        weightUpdated: 2398
    },
    
    error: null,
    createdAt: ISODate()
}
```

---

## 🔍 使用示例

### 1. 手动运行一次

```javascript
const { PreviewCrawler } = require('./modules');

const crawler = new PreviewCrawler(db, {
    delayBetweenRequests: 2000,
    concurrentRequests: 3
});

await crawler.start();
```

### 2. 定时任务（每天凌晨3点）

```javascript
const { PreviewCrawlerScheduler } = require('./modules');

const scheduler = new PreviewCrawlerScheduler(db, config);
scheduler.start('0 3 * * *');
```

### 3. 查询权重排序

```javascript
// 前端查询热门频道
const channels = await db.collection('channels').find({
    'meta.isActive': true,
    'weight.value': { $exists: true }
})
.sort({ 'weight.value': -1 })  // ⭐ 按权重降序
.limit(50)
.toArray();
```

### 4. 查询刷量频道

```javascript
// 查询可能刷量的频道
const suspicious = await db.collection('channels').find({
    'weight.abnormalPenalty': { $gt: 10000 },
    'weight.calculationReason': { $regex: '异常' }
})
.sort({ 'weight.abnormalPenalty': -1 })
.limit(20)
.toArray();
```

---

## 🕐 定时任务说明

### Cron 表达式

```bash
# 格式
# ┌───────────── 分钟 (0 - 59)
# │ ┌─────────── 小时 (0 - 23)
# │ │ ┌───────── 日期 (1 - 31)
# │ │ │ ┌─────── 月份 (1 - 12)
# │ │ │ │ ┌───── 星期 (0 - 7, 0和7都表示周日)
# │ │ │ │ │
# * * * * *

'0 3 * * *'     # 每天凌晨3点
'0 */6 * * *'   # 每6小时
'0 3,15 * * *'  # 每天3点和15点
'0 3 * * 1'     # 每周一凌晨3点
```

### 更新策略

| 频道类型 | 订阅人数 | 更新频率 |
|---------|---------|---------|
| **热门** | ≥ 100,000 | 每天 |
| **中等** | 10,000 - 99,999 | 每3天 |
| **小型** | < 10,000 | 每7天 |
| **新发现** | 无数据 | 立即 |

---

## 📊 监控和日志

### 查看运行日志

```javascript
// 查询最近10次运行记录
const logs = await db.collection('preview_crawl_logs')
    .find()
    .sort({ startTime: -1 })
    .limit(10)
    .toArray();

logs.forEach(log => {
    console.log(`${log.startTime.toLocaleString()}: ${log.stats.success}/${log.stats.processed}`);
});
```

### 查看权重统计

```javascript
// 权重分布
const distribution = await db.collection('channels').aggregate([
    { $match: { 'weight.value': { $exists: true } } },
    {
        $bucket: {
            groupBy: '$weight.value',
            boundaries: [0, 10000, 50000, 100000, 500000, 1000000],
            default: '1000000+',
            output: { count: { $sum: 1 } }
        }
    }
]).toArray();

console.log('权重分布:');
console.log(distribution);
```

---

## ⚠️ 注意事项

### 1. 请求频率控制

- 建议 `delayBetweenRequests` 不低于 2000ms
- `concurrentRequests` 建议不超过 5
- 避免被 Telegram 限流

### 2. 数据库性能

- 确保创建权重索引：
```javascript
db.channels.createIndex({ 'weight.value': -1 });
db.channels.createIndex({ 'weight.lastCalculated': 1 });
```

### 3. 异常处理

- 爬虫会自动重试失败的请求
- 连续失败的频道会被标记
- 定期检查 `preview_crawl_logs` 中的错误

### 4. 存储空间

- `memberHistory` 只保留30天
- `preview_crawl_logs` 建议定期清理
- 平均每个频道约 2.5KB

---

## 🔧 故障排查

### 问题1：爬虫没有运行

**检查：**
```bash
# 查看定时任务状态
const status = scheduler.getStatus();
console.log(status);

# 查看最近运行日志
db.preview_crawl_logs.find().sort({ startTime: -1 }).limit(1);
```

### 问题2：权重计算不正确

**检查：**
```javascript
// 查看某个频道的权重历史
const channel = await db.channels.findOne(
    { username: 'example' },
    { projection: { 'stats.memberHistory': { $slice: -7 }, weight: 1 } }
);

console.log(channel.weight);
console.log(channel.stats.memberHistory);
```

### 问题3：请求超时

**解决：**
```javascript
// 增加超时时间
const config = {
    timeout: 30000,  // 30秒
    delayBetweenRequests: 3000,  // 增加间隔
    concurrentRequests: 2  // 减少并发
};
```

---

## 📈 性能指标

### 预期性能

| 指标 | 值 |
|------|------|
| **爬取速度** | 2-3秒/频道 |
| **成功率** | > 95% |
| **权重更新率** | 100% |
| **头像获取率** | > 90% |

### 10,000 个频道完整爬取

- 首次爬取：约 6 小时
- 后续更新：根据策略动态调整
- 热门频道（10%）：每天更新
- 中等频道（30%）：每3天更新
- 小型频道（60%）：每7天更新

---

## 🤝 与 NetworkCrawler 配合

| 模块 | 负责 | 数据来源 | API 限制 |
|------|------|---------|---------|
| **NetworkCrawler** | 发现频道 + 提取链接 | Telegram Client API | 有限制 |
| **PreviewCrawler** | 补全数据 + 权重计算 | 预览页面（HTTP） | 无限制 |

**工作流：**
```
NetworkCrawler 发现频道
    ↓
保存到数据库（部分字段为空）
    ↓
PreviewCrawler 补全数据
    ↓
计算权重
    ↓
前端按权重排序展示
```

---

**版本：** V1.0  
**创建日期：** 2025-10-26

