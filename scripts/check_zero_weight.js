/**
 * 检查权重为 0 的频道
 * 分析是否需要支持负权重
 */

require('dotenv').config();
const { connectDB6, db6 } = require('../../NetworkCrawler/db/db6_crawler');

async function main() {
    try {
        await connectDB6();
        console.log('✅ 数据库连接成功\n');
        
        // 1. 查找权重为 0 的频道
        console.log('=' .repeat(70));
        console.log('🔍 查找权重为 0 的频道');
        console.log('='.repeat(70) + '\n');
        
        const zeroWeightChannels = await db6.channels.find({
            'weight.value': 0,
            'stats.members': { $exists: true }
        }).sort({ 'stats.members': -1 }).limit(20).toArray();
        
        console.log(`找到 ${zeroWeightChannels.length} 个权重为 0 的频道（显示前20个）\n`);
        
        if (zeroWeightChannels.length > 0) {
            console.log('详细信息：\n');
            
            for (const channel of zeroWeightChannels) {
                console.log(`📺 @${channel.username || '未知'}`);
                console.log(`   名称: ${channel.name || '未知'}`);
                console.log(`   订阅: ${channel.stats?.members || 0}`);
                console.log(`   权重: ${channel.weight?.value || 0}`);
                console.log(`   基础权重: ${channel.weight?.baseWeight || 0}`);
                console.log(`   增长加分: ${channel.weight?.growthBonus || 0}`);
                console.log(`   异常惩罚: ${channel.weight?.abnormalPenalty || 0}`);
                console.log(`   原因: ${channel.weight?.calculationReason || '未知'}`);
                
                // 计算如果没有 Math.max(0) 限制，权重会是多少
                const baseWeight = channel.weight?.baseWeight || 0;
                const growthBonus = channel.weight?.growthBonus || 0;
                const abnormalPenalty = channel.weight?.abnormalPenalty || 0;
                const theoreticalWeight = baseWeight + growthBonus - abnormalPenalty;
                
                if (theoreticalWeight < 0) {
                    console.log(`   ⚠️  理论权重（无限制）: ${theoreticalWeight} → 被限制为 0`);
                }
                
                console.log('');
            }
        } else {
            console.log('✅ 没有找到权重为 0 的频道\n');
        }
        
        // 2. 统计权重分布
        console.log('=' .repeat(70));
        console.log('📊 权重分布统计');
        console.log('='.repeat(70) + '\n');
        
        const stats = await db6.channels.aggregate([
            {
                $match: {
                    'weight.value': { $exists: true }
                }
            },
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    avgWeight: { $avg: '$weight.value' },
                    minWeight: { $min: '$weight.value' },
                    maxWeight: { $max: '$weight.value' },
                    zeroWeight: {
                        $sum: {
                            $cond: [{ $eq: ['$weight.value', 0] }, 1, 0]
                        }
                    },
                    lowWeight: {
                        $sum: {
                            $cond: [{ $and: [
                                { $gt: ['$weight.value', 0] },
                                { $lt: ['$weight.value', 100] }
                            ]}, 1, 0]
                        }
                    }
                }
            }
        ]).toArray();
        
        if (stats.length > 0) {
            const stat = stats[0];
            console.log(`总频道数: ${stat.total}`);
            console.log(`平均权重: ${Math.round(stat.avgWeight)}`);
            console.log(`最小权重: ${stat.minWeight}`);
            console.log(`最大权重: ${Math.round(stat.maxWeight)}`);
            console.log(`权重 = 0: ${stat.zeroWeight} 个 (${(stat.zeroWeight / stat.total * 100).toFixed(2)}%)`);
            console.log(`权重 < 100: ${stat.lowWeight} 个 (${(stat.lowWeight / stat.total * 100).toFixed(2)}%)`);
        }
        
        console.log('');
        
        // 3. 查找惩罚最重的频道
        console.log('=' .repeat(70));
        console.log('⚠️  惩罚最重的频道（前10个）');
        console.log('='.repeat(70) + '\n');
        
        const heavyPenalty = await db6.channels.find({
            'weight.abnormalPenalty': { $gt: 0 }
        }).sort({ 'weight.abnormalPenalty': -1 }).limit(10).toArray();
        
        for (const channel of heavyPenalty) {
            const baseWeight = channel.weight?.baseWeight || 0;
            const penalty = channel.weight?.abnormalPenalty || 0;
            const finalWeight = channel.weight?.value || 0;
            const theoreticalWeight = baseWeight - penalty;
            
            console.log(`📺 @${channel.username || '未知'}`);
            console.log(`   基础权重: ${baseWeight}`);
            console.log(`   异常惩罚: ${penalty}`);
            console.log(`   最终权重: ${finalWeight}`);
            
            if (theoreticalWeight < 0) {
                console.log(`   ⚠️  理论权重: ${theoreticalWeight} → 被限制为 0`);
            }
            
            console.log(`   原因: ${channel.weight?.calculationReason || '未知'}`);
            console.log('');
        }
        
        process.exit(0);
        
    } catch (error) {
        console.error('❌ 错误:', error);
        process.exit(1);
    }
}

main();

