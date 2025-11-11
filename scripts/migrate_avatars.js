/**
 * 头像迁移脚本
 * 将数据库中所有临时URL的头像下载到本地，并更新为文件名
 * 
 * 使用方法：
 *   node scripts/migrate_avatars.js
 */

require('dotenv').config();
const { MongoClient } = require('mongodb');
const AvatarStorage = require('../utils/LocalStorage');

// 配置（参照PreviewCrawler的配置）
const BATCH_SIZE = 3;              // 每批处理数量（和PreviewCrawler并发数一致）
const DELAY_BETWEEN_BATCHES = 2000; // 批次间延迟（毫秒）
const RANDOM_DELAY_MIN = 500;       // 每个请求的最小延迟
const RANDOM_DELAY_MAX = 1500;      // 每个请求的最大延迟

async function migrateAvatars() {
    console.log('\n' + '='.repeat(70));
    console.log('📸 头像迁移脚本');
    console.log('='.repeat(70) + '\n');

    let mongoClient = null;
    
    try {
        // 1. 连接数据库
        console.log('🔧 连接数据库...');
        mongoClient = new MongoClient(
            process.env.MONGODB_URI || 
            'mongodb://127.0.0.1:27017,127.0.0.1:27018/?replicaSet=LocalRS_01'
        );
        await mongoClient.connect();
        const db = mongoClient.db(process.env.DB_NAME || '06_DB_crawler');
        const channelsCollection = db.collection('channels');
        console.log('✅ 数据库连接成功\n');

        // 2. 初始化头像存储
        const avatarStorage = new AvatarStorage();
        
        // 3. 查询需要迁移的频道（头像是URL而不是文件名）
        console.log('📊 查询需要迁移的频道...');
        const channelsToMigrate = await channelsCollection.find({
            avatar: { 
                $exists: true, 
                $ne: null,
                $regex: '^http'  // 只匹配以http开头的URL
            }
        }).toArray();
        
        const totalCount = channelsToMigrate.length;
        console.log(`✅ 找到 ${totalCount} 个频道需要迁移头像\n`);

        if (totalCount === 0) {
            console.log('🎉 没有需要迁移的头像！\n');
            return;
        }

        // 4. 统计
        const stats = {
            total: totalCount,
            success: 0,
            failed: 0,
            skipped: 0
        };

        // 5. 批量处理
        console.log('🚀 开始迁移...');
        console.log(`⏱️  配置: 每批${BATCH_SIZE}个, 批次间隔${DELAY_BETWEEN_BATCHES}ms, 请求延迟${RANDOM_DELAY_MIN}-${RANDOM_DELAY_MAX}ms\n`);
        const startTime = Date.now();
        
        for (let i = 0; i < channelsToMigrate.length; i += BATCH_SIZE) {
            const batch = channelsToMigrate.slice(i, i + BATCH_SIZE);
            const batchNum = Math.floor(i / BATCH_SIZE) + 1;
            const totalBatches = Math.ceil(totalCount / BATCH_SIZE);
            
            console.log(`📦 批次 ${batchNum}/${totalBatches} (${i + 1}-${Math.min(i + BATCH_SIZE, totalCount)}/${totalCount})`);
            
            // ⭐ 顺序处理每个频道（带随机延迟）
            for (let j = 0; j < batch.length; j++) {
                // 随机延迟（模仿真实用户行为）
                const randomDelay = Math.floor(Math.random() * (RANDOM_DELAY_MAX - RANDOM_DELAY_MIN + 1)) + RANDOM_DELAY_MIN;
                await new Promise(resolve => setTimeout(resolve, randomDelay));
                
                await migrateChannelAvatar(batch[j], avatarStorage, channelsCollection, stats);
            }
            
            // 批次间延迟（避免太快）
            if (i + BATCH_SIZE < channelsToMigrate.length) {
                console.log(`   ⏸️  批次间隔 ${DELAY_BETWEEN_BATCHES}ms...\n`);
                await new Promise(resolve => setTimeout(resolve, DELAY_BETWEEN_BATCHES));
            }
        }
        
        // 6. 显示结果
        const duration = ((Date.now() - startTime) / 1000).toFixed(1);
        
        console.log('\n' + '='.repeat(70));
        console.log('🎉 迁移完成！');
        console.log('='.repeat(70));
        console.log(`✅ 成功: ${stats.success}`);
        console.log(`❌ 失败: ${stats.failed}`);
        console.log(`⏭️  跳过: ${stats.skipped}`);
        console.log(`⏱️  耗时: ${duration} 秒`);
        console.log(`📊 总计: ${stats.total}`);
        console.log('='.repeat(70) + '\n');

    } catch (error) {
        console.error('\n❌ 迁移失败:', error);
        console.error(error.stack);
    } finally {
        // 清理
        if (mongoClient) {
            await mongoClient.close();
            console.log('✅ 数据库连接已关闭\n');
        }
    }
}

/**
 * 迁移单个频道的头像
 */
async function migrateChannelAvatar(channel, avatarStorage, collection, stats) {
    const { username, avatar } = channel;
    
    try {
        // 跳过已经是文件名的
        if (!avatar.startsWith('http')) {
            console.log(`   ⏭️  ${username} - 已是本地文件`);
            stats.skipped++;
            return;
        }
        
        // 下载并保存头像
        const filename = await avatarStorage.saveAvatar(avatar, username);
        
        if (filename) {
            // 更新数据库
            await collection.updateOne(
                { username },
                { 
                    $set: { 
                        avatar: filename,
                        updatedAt: new Date()
                    } 
                }
            );
            
            console.log(`   ✅ ${username} → ${filename}`);
            stats.success++;
        } else {
            console.log(`   ❌ ${username} - 下载失败`);
            stats.failed++;
        }
        
    } catch (error) {
        console.log(`   ❌ ${username} - ${error.message}`);
        stats.failed++;
    }
}

// 启动脚本
if (require.main === module) {
    migrateAvatars()
        .then(() => {
            console.log('✅ 脚本执行完成');
            process.exit(0);
        })
        .catch(error => {
            console.error('❌ 脚本执行失败:', error);
            process.exit(1);
        });
}

module.exports = { migrateAvatars };

