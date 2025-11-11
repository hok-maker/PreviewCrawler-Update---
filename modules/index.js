/**
 * 预览页面爬虫模块统一入口
 */

const PreviewCrawler = require('./PreviewCrawler');                    // 预览页面爬虫核心
const PreviewCrawlerScheduler = require('./PreviewCrawler/scheduler'); // 预览页面爬虫调度器

module.exports = {
    PreviewCrawler,
    PreviewCrawlerScheduler,
};