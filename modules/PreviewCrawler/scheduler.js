/**
 * 预览页面爬虫调度器
 * 每天凌晨3点自动运行
 */

const cron = require('node-cron');
const PreviewCrawler = require('./index');

class PreviewCrawlerScheduler {
    constructor(db, config = {}) {
        this.db = db;
        this.config = config;
        this.crawler = null;
        this.isRunning = false;
        this.lastRunTime = null;
        this.nextRunTime = null;
        
        // 定时任务
        this.cronJob = null;
    }

    /**
     * 启动定时任务
     * @param {string} schedule - cron表达式，默认 '0 3 * * *' (每天凌晨3点)
     */
    start(schedule = '0 3 * * *') {
        if (this.cronJob) {
            console.log('⚠️  定时任务已在运行');
            return;
        }

        console.log('\n🕐 启动预览页面爬虫定时任务');
        console.log('='.repeat(70));
        console.log(`定时计划: ${schedule} (每天凌晨3点)`);
        console.log('='.repeat(70) + '\n');

        // 创建定时任务
        this.cronJob = cron.schedule(schedule, async () => {
            await this.runCrawler();
        });

        // 计算下次运行时间
        this.nextRunTime = this.getNextRunTime(schedule);
        console.log(`✅ 定时任务已启动`);
        console.log(`⏰ 下次运行时间: ${this.nextRunTime.toLocaleString('zh-CN')}\n`);
        
        // 可选：立即运行一次
        if (this.config.runImmediately) {
            console.log('🚀 配置为立即运行一次...\n');
            setTimeout(() => this.runCrawler(), 1000);
        }
    }

    /**
     * 运行爬虫
     */
    async runCrawler() {
        if (this.isRunning) {
            console.log('⚠️  爬虫正在运行中，跳过本次执行');
            return;
        }

        this.isRunning = true;
        this.lastRunTime = new Date();

        console.log('\n' + '='.repeat(70));
        console.log(`🕐 定时任务触发: ${this.lastRunTime.toLocaleString('zh-CN')}`);
        console.log('='.repeat(70));

        try {
            // 创建爬虫实例
            this.crawler = new PreviewCrawler(this.db, this.config);
            
            // 启动爬虫
            const result = await this.crawler.start();
            
            // 记录运行日志到数据库
            await this.saveRunLog(result);
            
            console.log('\n✅ 定时任务执行完成\n');
            
        } catch (error) {
            console.error('\n❌ 定时任务执行失败:', error);
            
            // 记录错误日志
            await this.saveRunLog({
                success: false,
                error: error.message,
                stats: this.crawler?.stats || {}
            });
        } finally {
            this.isRunning = false;
            
            // 更新下次运行时间
            this.nextRunTime = this.getNextRunTime('0 3 * * *');
            console.log(`⏰ 下次运行时间: ${this.nextRunTime.toLocaleString('zh-CN')}\n`);
        }
    }

    /**
     * 手动触发运行
     */
    async runNow() {
        console.log('\n🚀 手动触发预览页面爬虫...\n');
        await this.runCrawler();
    }

    /**
     * 停止定时任务
     */
    stop() {
        if (this.cronJob) {
            this.cronJob.stop();
            this.cronJob = null;
            console.log('⏹️  定时任务已停止');
        }
    }

    /**
     * 保存运行日志到数据库
     */
    async saveRunLog(result) {
        try {
            const collection = this.db.collection('preview_crawl_logs');
            
            await collection.insertOne({
                startTime: this.lastRunTime,
                endTime: new Date(),
                duration: Date.now() - this.lastRunTime.getTime(),
                success: result.success || false,
                stats: result.stats || {},
                error: result.error || null,
                createdAt: new Date()
            });
        } catch (error) {
            console.error('❌ 保存运行日志失败:', error.message);
        }
    }

    /**
     * 获取状态信息
     */
    getStatus() {
        return {
            isRunning: this.isRunning,
            isScheduled: this.cronJob !== null,
            lastRunTime: this.lastRunTime,
            nextRunTime: this.nextRunTime,
            stats: this.crawler?.stats || null
        };
    }

    /**
     * 计算下次运行时间
     */
    getNextRunTime(schedule) {
        // 简化版：假设是每天凌晨3点
        const now = new Date();
        const next = new Date(now);
        next.setHours(3, 0, 0, 0);
        
        // 如果今天3点已过，设置为明天3点
        if (next <= now) {
            next.setDate(next.getDate() + 1);
        }
        
        return next;
    }
}

module.exports = PreviewCrawlerScheduler;

