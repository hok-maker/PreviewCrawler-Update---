/**
 * 启动预览页面爬虫（带定时任务）
 * 
 * 使用方法：
 * 1. 立即运行一次：node scripts/start_preview_crawler.js --now
 * 2. 仅启动定时任务：node scripts/start_preview_crawler.js
 * 3. 自定义时间：node scripts/start_preview_crawler.js --schedule "0 3 * * *"
 */

require('dotenv').config();
const { MongoClient } = require('mongodb');
const { PreviewCrawlerScheduler } = require('../modules');

// 解析命令行参数
const args = process.argv.slice(2);
const runNow = args.includes('--now');
const scheduleIndex = args.indexOf('--schedule');
const schedule = scheduleIndex !== -1 ? args[scheduleIndex + 1] : '0 3 * * *';

async function main() {
    console.log('\n🚀 启动预览页面爬虫系统');
    console.log('='.repeat(70));
    
    // 连接数据库
    console.log('📦 连接MongoDB...');
    const client = new MongoClient(process.env.MONGODB_URI);
    await client.connect();
    // ⭐ 使用爬虫数据库（与 NetworkCrawler 一致）
    const db = client.db('06_DB_crawler');
    console.log('✅ 数据库连接成功\n');
    console.log(`📊 数据库名称: 06_DB_crawler\n`);
    
    // 配置
    const config = {
        delayBetweenRequests: parseInt(process.env.DELAY_BETWEEN_REQUESTS) || 2000,
        concurrentRequests: parseInt(process.env.CONCURRENT_REQUESTS) || 3,
        timeout: 15000,
        runImmediately: runNow  // 是否立即运行
    };
    
    // 创建调度器
    const scheduler = new PreviewCrawlerScheduler(db, config);
    
    // 启动定时任务
    scheduler.start(schedule);
    
    // 显示状态
    setInterval(() => {
        const status = scheduler.getStatus();
        if (status.isRunning) {
            console.log('\n📊 爬虫状态:');
            console.log(`   🟢 运行中...`);
            if (status.stats) {
                console.log(`   - 已处理: ${status.stats.processed}`);
                console.log(`   - 成功: ${status.stats.success}`);
                console.log(`   - 失败: ${status.stats.failed}`);
            }
        }
    }, 10000);  // 每10秒显示一次状态
    
    // 优雅退出
    process.on('SIGINT', async () => {
        console.log('\n\n⏹️  收到退出信号，正在关闭...');
        scheduler.stop();
        await client.close();
        console.log('✅ 已安全退出');
        process.exit(0);
    });
    
    console.log('\n✅ 预览页面爬虫系统已启动');
    console.log('💡 按 Ctrl+C 退出\n');
}

// 启动
main().catch(error => {
    console.error('❌ 发生错误:', error);
    process.exit(1);
});

