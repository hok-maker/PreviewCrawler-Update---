/**
 * 创建爬虫数据库索引
 * 
 * 为爬虫相关的集合创建必要的索引以提升查询性能
 */

require('dotenv').config();
const { MongoClient } = require('mongodb');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const DB_NAME = '06_DB_crawler';

/**
 * 创建索引
 */
async function createIndexes() {
    const client = new MongoClient(MONGODB_URI);
    
    try {
        await client.connect();
        console.log('✅ 已连接到 MongoDB\n');
        
        const db = client.db(DB_NAME);
        
        // ==================== channels 集合索引 ====================
        console.log('📊 创建 channels 集合索引...');
        const channelsCollection = db.collection('channels');
        
        await channelsCollection.createIndex(
            { username: 1 },
            { unique: true, name: 'idx_username_unique' }
        );
        console.log('   ✅ username (唯一索引)');
        
        await channelsCollection.createIndex(
            { 'quality.qualityScore': -1 },
            { name: 'idx_quality_score' }
        );
        console.log('   ✅ quality.qualityScore (降序)');
        
        await channelsCollection.createIndex(
            { 'crawlState.nextCrawlTime': 1 },
            { name: 'idx_next_crawl_time' }
        );
        console.log('   ✅ crawlState.nextCrawlTime (升序)');
        
        await channelsCollection.createIndex(
            { 'quality.discoveredChannels': -1 },
            { name: 'idx_discovered_channels' }
        );
        console.log('   ✅ quality.discoveredChannels (降序)');
        
        await channelsCollection.createIndex(
            { 'crawlState.lastCrawlTime': 1 },
            { name: 'idx_last_crawl_time' }
        );
        console.log('   ✅ crawlState.lastCrawlTime (升序)');
        
        await channelsCollection.createIndex(
            { 'crawlState.lastMessageId': 1 },
            { name: 'idx_last_message_id' }
        );
        console.log('   ✅ crawlState.lastMessageId (升序)');
        
        await channelsCollection.createIndex(
            { 'crawlState.isIndexChannel': 1 },
            { name: 'idx_is_index_channel' }
        );
        console.log('   ✅ crawlState.isIndexChannel');
        
        await channelsCollection.createIndex(
            { 'meta.isActive': 1 },
            { name: 'idx_is_active' }
        );
        console.log('   ✅ meta.isActive');
        
        // 复合索引：用于获取待爬取频道
        await channelsCollection.createIndex(
            {
                'crawlState.nextCrawlTime': 1,
                'quality.qualityScore': -1
            },
            { name: 'idx_crawl_queue' }
        );
        console.log('   ✅ 复合索引: nextCrawlTime + qualityScore');
        
        console.log('✅ channels 集合索引创建完成\n');
        
        // ==================== entities 集合索引 ====================
        console.log('📊 创建 entities 集合索引...');
        const entitiesCollection = db.collection('entities');
        
        await entitiesCollection.createIndex(
            { username: 1 },
            { unique: true, name: 'idx_username_unique' }
        );
        console.log('   ✅ username (唯一索引)');
        
        await entitiesCollection.createIndex(
            { 'checkInfo.recheckAfter': 1 },
            { name: 'idx_recheck_after' }
        );
        console.log('   ✅ checkInfo.recheckAfter');
        
        await entitiesCollection.createIndex(
            { entityType: 1 },
            { name: 'idx_entity_type' }
        );
        console.log('   ✅ entityType');
        
        console.log('✅ entities 集合索引创建完成\n');
        
        // ==================== accounts 集合索引 ====================
        console.log('📊 创建 accounts 集合索引...');
        const accountsCollection = db.collection('accounts');
        
        await accountsCollection.createIndex(
            { 'credentials.phone': 1 },
            { unique: true, name: 'idx_phone_unique' }
        );
        console.log('   ✅ credentials.phone (唯一索引)');
        
        await accountsCollection.createIndex(
            {
                'status.isActive': 1,
                'status.isAvailable': 1
            },
            { name: 'idx_account_status' }
        );
        console.log('   ✅ 复合索引: isActive + isAvailable');
        
        await accountsCollection.createIndex(
            { 'status.cooldownUntil': 1 },
            { name: 'idx_cooldown_until' }
        );
        console.log('   ✅ status.cooldownUntil');
        
        await accountsCollection.createIndex(
            { 'meta.priority': -1 },
            { name: 'idx_priority' }
        );
        console.log('   ✅ meta.priority (降序)');
        
        console.log('✅ accounts 集合索引创建完成\n');
        
        // ==================== crawl_logs 集合索引 ====================
        console.log('📊 创建 crawl_logs 集合索引...');
        const logsCollection = db.collection('crawl_logs');
        
        await logsCollection.createIndex(
            { username: 1, createdAt: -1 },
            { name: 'idx_username_created' }
        );
        console.log('   ✅ 复合索引: username + createdAt');
        
        await logsCollection.createIndex(
            { 'crawlInfo.accountUsed': 1 },
            { name: 'idx_account_used' }
        );
        console.log('   ✅ crawlInfo.accountUsed');
        
        await logsCollection.createIndex(
            { createdAt: -1 },
            { name: 'idx_created_at' }
        );
        console.log('   ✅ createdAt (降序)');
        
        // TTL 索引：自动删除30天前的日志
        await logsCollection.createIndex(
            { createdAt: 1 },
            {
                name: 'idx_ttl_30days',
                expireAfterSeconds: 30 * 24 * 60 * 60  // 30天
            }
        );
        console.log('   ✅ TTL 索引: 30天后自动删除');
        
        console.log('✅ crawl_logs 集合索引创建完成\n');
        
        // ==================== 显示索引信息 ====================
        console.log('\n' + '='.repeat(80));
        console.log('📊 索引创建总结');
        console.log('='.repeat(80));
        
        const collections = ['channels', 'entities', 'accounts', 'crawl_logs'];
        for (const collName of collections) {
            const coll = db.collection(collName);
            const indexes = await coll.indexes();
            console.log(`\n${collName} (${indexes.length} 个索引):`);
            indexes.forEach(idx => {
                const keysStr = Object.entries(idx.key)
                    .map(([k, v]) => `${k}: ${v}`)
                    .join(', ');
                const options = [];
                if (idx.unique) options.push('unique');
                if (idx.expireAfterSeconds) options.push(`TTL: ${idx.expireAfterSeconds}s`);
                const optStr = options.length ? ` [${options.join(', ')}]` : '';
                console.log(`   - ${idx.name}: { ${keysStr} }${optStr}`);
            });
        }
        
        console.log('\n' + '='.repeat(80));
        console.log('✅ 所有索引创建完成！');
        console.log('='.repeat(80) + '\n');
        
    } catch (error) {
        console.error('❌ 创建索引失败:', error);
        throw error;
    } finally {
        await client.close();
        console.log('🔌 已断开数据库连接');
    }
}

/**
 * 删除所有索引（危险操作！）
 */
async function dropAllIndexes() {
    const client = new MongoClient(MONGODB_URI);
    
    try {
        await client.connect();
        console.log('✅ 已连接到 MongoDB\n');
        
        const db = client.db(DB_NAME);
        const collections = ['channels', 'entities', 'accounts', 'crawl_logs'];
        
        console.log('⚠️  警告：准备删除所有索引（除了 _id）\n');
        
        for (const collName of collections) {
            console.log(`🗑️  删除 ${collName} 的索引...`);
            const coll = db.collection(collName);
            const indexes = await coll.indexes();
            
            for (const idx of indexes) {
                if (idx.name !== '_id_') {  // 不删除默认的 _id 索引
                    await coll.dropIndex(idx.name);
                    console.log(`   ✅ 已删除: ${idx.name}`);
                }
            }
        }
        
        console.log('\n✅ 所有索引删除完成！\n');
        
    } catch (error) {
        console.error('❌ 删除索引失败:', error);
        throw error;
    } finally {
        await client.close();
    }
}

/**
 * 查看索引信息
 */
async function listIndexes() {
    const client = new MongoClient(MONGODB_URI);
    
    try {
        await client.connect();
        const db = client.db(DB_NAME);
        const collections = ['channels', 'entities', 'accounts', 'crawl_logs'];
        
        console.log('\n' + '='.repeat(80));
        console.log('📊 当前索引信息');
        console.log('='.repeat(80));
        
        for (const collName of collections) {
            const coll = db.collection(collName);
            const exists = await db.listCollections({ name: collName }).hasNext();
            
            if (!exists) {
                console.log(`\n${collName}: 集合不存在`);
                continue;
            }
            
            const indexes = await coll.indexes();
            const stats = await coll.stats();
            
            console.log(`\n${collName}:`);
            console.log(`   文档数: ${stats.count.toLocaleString()}`);
            console.log(`   大小: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
            console.log(`   索引数: ${indexes.length}`);
            console.log(`   索引列表:`);
            
            indexes.forEach(idx => {
                const keysStr = Object.entries(idx.key)
                    .map(([k, v]) => `${k}: ${v}`)
                    .join(', ');
                const options = [];
                if (idx.unique) options.push('unique');
                if (idx.expireAfterSeconds) options.push(`TTL: ${idx.expireAfterSeconds}s`);
                const optStr = options.length ? ` [${options.join(', ')}]` : '';
                console.log(`      - ${idx.name}: { ${keysStr} }${optStr}`);
            });
        }
        
        console.log('\n' + '='.repeat(80) + '\n');
        
    } catch (error) {
        console.error('❌ 查看索引失败:', error);
    } finally {
        await client.close();
    }
}

/**
 * 主函数
 */
async function main() {
    const args = process.argv.slice(2);
    const command = args[0];

    if (!command) {
        console.log(`
📊 爬虫数据库索引管理工具

使用方法:
  node scripts/create_indexes.js <命令>

命令:
  create    创建所有索引
  list      查看当前索引信息
  drop      删除所有索引（危险！）

示例:
  node scripts/create_indexes.js create
  node scripts/create_indexes.js list
  node scripts/create_indexes.js drop
        `);
        process.exit(0);
    }

    try {
        switch (command) {
            case 'create':
                await createIndexes();
                break;
            
            case 'list':
                await listIndexes();
                break;
            
            case 'drop':
                console.log('⚠️  这是一个危险操作！');
                console.log('⚠️  将删除所有索引（除了 _id）\n');
                console.log('💡 如果确定要继续，请修改代码注释掉这个检查\n');
                // 取消下面的注释以启用删除功能
                // await dropAllIndexes();
                break;
            
            default:
                console.log(`❌ 未知命令: ${command}`);
                console.log('运行 node scripts/create_indexes.js 查看帮助');
        }
    } catch (error) {
        console.error('❌ 执行失败:', error);
        process.exit(1);
    }
}

// 如果直接运行此脚本
if (require.main === module) {
    main();
}

module.exports = {
    createIndexes,
    dropAllIndexes,
    listIndexes,
};

