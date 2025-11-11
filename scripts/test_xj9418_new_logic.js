/**
 * 测试新的识别逻辑：@xj9418 应该被识别为个人用户
 */

require('dotenv').config();
const { MongoClient } = require('mongodb');
const PreviewCrawler = require('../modules/PreviewCrawler');

async function test() {
    const mongoClient = new MongoClient(process.env.MONGODB_URI);
    
    try {
        await mongoClient.connect();
        const db = mongoClient.db(process.env.DB_NAME_SCHEDULE);
        
        console.log('\n🧪 测试新的个人用户识别逻辑');
        console.log('='.repeat(70));
        console.log('测试用户名: @xj9418 (星际娱乐~客服)');
        console.log('预期结果: 识别为个人用户 → 移至 entities\n');
        
        const crawler = new PreviewCrawler(db, {
            concurrentRequests: 1,
            delayBetweenRequests: 0
        });
        
        // 测试爬取
        console.log('📡 开始爬取...');
        const result = await crawler.scrapeChannel('xj9418');
        
        console.log('\n📊 爬取结果：');
        console.log('-'.repeat(70));
        console.log(`成功: ${result.success ? '✅' : '❌'}`);
        
        if (result.success) {
            console.log(`是个人用户? ${result.isPersonalUser ? '✅ 是' : '❌ 否'}`);
            console.log(`实体类型: ${result.entityType || '(未设置)'}`);
            
            if (result.data) {
                console.log(`\n数据:`);
                console.log(`  标题: ${result.data.title || '(无)'}`);
                console.log(`  描述: ${result.data.description ? result.data.description.substring(0, 50) + '...' : '(无)'}`);
                console.log(`  头像: ${result.data.avatar ? '✅ 有' : '❌ 无'}`);
                console.log(`  订阅数: ${result.data.subscribersCount || 'N/A'}`);
            }
            
            console.log('\n' + '='.repeat(70));
            
            if (result.isPersonalUser) {
                console.log('✅ 测试通过！@xj9418 被正确识别为个人用户');
                console.log('   下一步会从 channels 删除并移至 entities');
            } else {
                console.log('❌ 测试失败！@xj9418 应该被识别为个人用户');
            }
        } else {
            console.log(`错误: ${result.error}`);
            console.log('❌ 测试失败！');
        }
        
    } catch (error) {
        console.error('❌ 错误:', error);
    } finally {
        await mongoClient.close();
    }
}

test();

