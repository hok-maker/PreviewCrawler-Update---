/**
 * 测试个人用户识别功能
 * 
 * 用法：
 * node scripts/test_user_detection.js
 */

require('dotenv').config();
const { MongoClient } = require('mongodb');
const PreviewCrawler = require('../modules/PreviewCrawler');

async function main() {
    console.log('\n🧪 测试个人用户识别功能');
    console.log('='.repeat(70) + '\n');
    
    // 连接数据库
    console.log('📦 连接MongoDB...');
    const client = new MongoClient(process.env.MONGODB_URI);
    await client.connect();
    const db = client.db(process.env.DB_NAME || '06_DB_crawler');
    console.log('✅ 数据库连接成功\n');
    
    // 创建爬虫实例
    const crawler = new PreviewCrawler(db, {
        delayBetweenRequests: 2000,
        concurrentRequests: 1,
        timeout: 15000
    });
    
    // 测试用例
    const testCases = [
        {
            username: 'telegram',  // Telegram 官方频道（应该是频道）
            expected: 'channel'
        },
        {
            username: 'durov',     // Pavel Durov（应该是个人用户）
            expected: 'user'
        },
        // 你可以添加更多测试用例
    ];
    
    console.log(`🧪 开始测试 ${testCases.length} 个用例\n`);
    
    for (let i = 0; i < testCases.length; i++) {
        const testCase = testCases[i];
        console.log(`[${i + 1}/${testCases.length}] 测试: @${testCase.username}`);
        console.log(`   预期: ${testCase.expected === 'channel' ? '频道' : '个人用户'}`);
        
        // 爬取预览页面
        const result = await crawler.scrapeChannel(testCase.username);
        
        if (result.success) {
            const actualType = result.isPersonalUser ? 'user' : 'channel';
            const match = actualType === testCase.expected;
            
            console.log(`   实际: ${actualType === 'user' ? '个人用户' : '频道'}`);
            console.log(`   结果: ${match ? '✅ 匹配' : '❌ 不匹配'}`);
            
            if (!match) {
                console.log(`   ⚠️  检测错误！预期 ${testCase.expected}，实际 ${actualType}`);
            }
        } else {
            console.log(`   ❌ 爬取失败: ${result.error}`);
        }
        
        console.log('');
        
        // 延迟（避免请求过快）
        await new Promise(resolve => setTimeout(resolve, 2000));
    }
    
    console.log('\n' + '='.repeat(70));
    console.log('🎯 查询数据库统计\n');
    
    // 查询统计
    const channelsCount = await db.collection('channels').countDocuments();
    const entitiesCount = await db.collection('entities').countDocuments();
    const movedCount = await db.collection('entities').countDocuments({ 
        'meta.movedFromChannels': true 
    });
    
    console.log(`📊 channels 集合: ${channelsCount} 个`);
    console.log(`📊 entities 集合: ${entitiesCount} 个`);
    console.log(`👤 从 channels 移动的用户: ${movedCount} 个\n`);
    
    // 显示最近移动的用户
    if (movedCount > 0) {
        console.log('📋 最近移动的个人用户（最多10个）:');
        const recentMoved = await db.collection('entities')
            .find({ 'meta.movedFromChannels': true })
            .sort({ 'meta.movedAt': -1 })
            .limit(10)
            .toArray();
        
        recentMoved.forEach((entity, index) => {
            const movedAt = entity.meta.movedAt.toLocaleString('zh-CN');
            console.log(`  ${index + 1}. @${entity.username} - ${entity.info?.firstName || '(无名称)'} (${movedAt})`);
        });
        console.log('');
    }
    
    console.log('='.repeat(70));
    console.log('✅ 测试完成！\n');
    
    await client.close();
}

// 运行
main().catch(error => {
    console.error('❌ 发生错误:', error);
    process.exit(1);
});

