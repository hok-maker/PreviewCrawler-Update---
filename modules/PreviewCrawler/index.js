/**
 * 预览页面爬虫模块
 * 负责从 Telegram 预览页面获取频道详细信息
 * - 补全头像、名称、描述
 * - 追踪订阅人数变化
 * - 计算权重（基于订阅数和增长趋势）
 */

const axios = require('axios');
const cheerio = require('cheerio');
const { AvatarStorage } = require('../../utils');

class PreviewCrawler {
    constructor(db, config = {}) {
        this.db = db;
        
        // 配置
        this.config = {
            delayBetweenRequests: config.delayBetweenRequests || 2000,
            concurrentRequests: config.concurrentRequests || 3,
            timeout: config.timeout || 15000,
            keywordCacheTTL: config.keywordCacheTTL || 5 * 60 * 1000, // 关键词缓存5分钟
            ...config
        };
        
        // 初始化头像存储
        this.avatarStorage = new AvatarStorage();
        
        // ⭐ 关键词缓存（降权关键词）
        this.keywordsCache = {
            keywords: [],
            lastUpdated: null
        };
        
        // 统计
        this.stats = {
            processed: 0,
            success: 0,
            failed: 0,
            withAvatar: 0,
            avatarSaved: 0,      // ⭐ 新增：成功保存的头像数
            weightUpdated: 0,
            movedToEntities: 0,  // ⭐ 移至 entities 的个人用户数
            notFound: 0,         // ⭐ 新增：不存在的用户名数
            keywordDemoted: 0    // ⭐ 新增：关键词降权数
        };
    }

    /**
     * 爬取单个频道的预览页面
     * 
     * ⭐ 新增：识别个人用户（非频道）
     */
    async scrapeChannel(username) {
        try {
            const url = `https://t.me/${username}`;
            const { data, status } = await axios.get(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
                },
                timeout: this.config.timeout
            });

            if (status !== 200) {
                return { success: false, error: `HTTP ${status}` };
            }

            if (!data || data.length < 100) {
                return { success: false, error: '响应内容太短' };
            }

            const $ = cheerio.load(data);

            // ⭐ 检测用户名是否存在
            const notFoundIndicators = [
                'If you have <b>Telegram</b>, you can contact',  // 英文提示
                '此用户名似乎不存在',  // 中文提示
                'does not exist',
                'not found',
                'doesn\'t exist'
            ];
            
            const pageText = $('body').text().toLowerCase();
            const isNotFound = notFoundIndicators.some(indicator => 
                pageText.includes(indicator.toLowerCase())
            );
            
            if (isNotFound) {
                return {
                    success: false,
                    notFound: true,  // ⭐ 标记为不存在
                    error: '用户名不存在'
                };
            }

            // 提取信息
            const avatar = $('img.tgme_page_photo_image').attr('src') || null;
            const title = $('.tgme_page_title span').text().trim() || null;
            const subscribersText = $('.tgme_page_extra').text().trim();
            const description = $('.tgme_page_description').text().trim() || null;
            
            // ⭐ 二次验证：如果所有关键信息都为空，可能是不存在
            if (!title && !subscribersText && !description && !avatar) {
                return {
                    success: false,
                    notFound: true,  // ⭐ 标记为不存在
                    error: '页面无内容（可能已删除）'
                };
            }

            // ⭐ 判断是否为个人用户（关键逻辑）
            const isPersonalUser = this.detectPersonalUser($, subscribersText, title);
            
            if (isPersonalUser) {
                return {
                    success: true,
                    isPersonalUser: true,
                    entityType: 'user',  // ⭐ 标记为用户
                    data: {
                        title,
                        description,
                        avatar: avatar && !avatar.startsWith('data:image/svg+xml') ? avatar : null,
                    }
                };
            }

            // 过滤SVG占位符
            const hasRealAvatar = avatar && !avatar.startsWith('data:image/svg+xml');
            const finalAvatar = hasRealAvatar ? avatar : null;

            // 解析订阅人数
            let subscribersCount = null;
            if (subscribersText) {
                const match = subscribersText.match(/([\d\s]+)\s*(subscribers|members)/i);
                if (match) {
                    subscribersCount = parseInt(match[1].replace(/\s/g, ''));
                }
            }

            return {
                success: true,
                isPersonalUser: false,
                entityType: 'channel',  // ⭐ 标记为频道
                data: {
                    title,
                    description,
                    avatar: finalAvatar,
                    subscribersCount
                }
            };
        } catch (error) {
            return {
                success: false,
                error: error.message,
                errorCode: error.code
            };
        }
    }
    
    /**
     * ⭐ 检测是否为个人用户
     * 
     * 核心逻辑（2025-11-07 优化）：
     * - 频道/群组一定有订阅信息（subscribers/members）
     * - 个人用户没有订阅信息
     * - 私有频道不收录，不需要考虑
     * - 新频道也有订阅信息（至少显示 "1 subscriber"）
     */
    detectPersonalUser($, subscribersText, title) {
        // 唯一判断：是否有订阅信息
        const hasSubscribers = subscribersText && 
            (subscribersText.toLowerCase().includes('subscriber') || 
             subscribersText.toLowerCase().includes('member'));
        
        // 没有订阅信息 → 个人用户
        // 有订阅信息 → 频道/群组
        return !hasSubscribers;
    }

    /**
     * ⭐ 检测文本是否包含中文字符
     * @param {string} text - 要检测的文本
     * @returns {boolean} 是否包含中文
     */
    hasChinese(text) {
        if (!text) return false;
        return /[\u4e00-\u9fff]/.test(text);
    }
    
    /**
     * ⭐ 从数据库加载降权关键词（带缓存）
     */
    async loadDemoteKeywords() {
        const now = Date.now();
        
        // 如果缓存未过期，直接返回
        if (this.keywordsCache.lastUpdated && 
            (now - this.keywordsCache.lastUpdated) < this.config.keywordCacheTTL) {
            return this.keywordsCache.keywords;
        }
        
        try {
            const collection = this.db.collection('demoteKeywords');
            const keywords = await collection.find({ 
                status: 'active' 
            }).toArray();
            
            this.keywordsCache.keywords = keywords.map(k => ({
                keyword: k.keyword,
                demotePercent: k.demotePercent,
                _id: k._id
            }));
            this.keywordsCache.lastUpdated = now;
            
            return this.keywordsCache.keywords;
        } catch (error) {
            console.error('⚠️ 加载降权关键词失败:', error.message);
            // 失败时返回缓存的旧数据
            return this.keywordsCache.keywords;
        }
    }
    
    /**
     * ⭐ 检查频道名称是否匹配降权关键词
     * @param {string} channelName - 频道名称
     * @returns {Object|null} 匹配的关键词信息，未匹配返回 null
     */
    async checkKeywordDemote(channelName) {
        if (!channelName) return null;
        
        const keywords = await this.loadDemoteKeywords();
        
        // 检查是否包含任何关键词
        for (const kw of keywords) {
            if (channelName.includes(kw.keyword)) {
                return {
                    keyword: kw.keyword,
                    demotePercent: kw.demotePercent,
                    demoteFactor: 1 - (kw.demotePercent / 100) // 65% -> 0.35
                };
            }
        }
        
        return null;
    }

    /**
     * ⭐ 计算权重
     * 规则：
     * 1. 基础权重 = 订阅人数
     * 2. 订阅增长加分（正常增长）
     * 3. 异常增长减分（可能是刷量）
     * 4. 降权：关键词 > 非中文（基础权重和增长加分应用降权系数）
     */
    async calculateWeight(channel, newMembers) {
        const oldMembers = channel.stats?.members || 0;
        const memberHistory = channel.stats?.memberHistory || [];
        
        // ⭐ 降权检测（优先级：关键词 > 非中文）
        let demoteFactor = 1.0;
        let demoted = false;
        let demoteReason = null;
        
        // 1. 检查关键词降权
        const keywordMatch = await this.checkKeywordDemote(channel.name);
        if (keywordMatch) {
            demoteFactor = keywordMatch.demoteFactor;
            demoted = true;
            demoteReason = `关键词"${keywordMatch.keyword}"降权${keywordMatch.demotePercent}%`;
            this.stats.keywordDemoted++;
        }
        // 2. 检查非中文降权（如果没有关键词匹配）
        else {
            const isNonChinese = !this.hasChinese(channel.name);
            if (isNonChinese) {
                demoteFactor = 0.1;  // 非中文频道降权90%，只保留10%（例如：10万订阅 → 1万权重）
                demoted = true;
                demoteReason = '非中文频道';
            }
        }
        
        // 基础权重 = 订阅人数 × 降权系数
        let baseWeight = newMembers * demoteFactor;
        let weight = baseWeight;
        
        // 如果是首次记录，直接返回基础权重
        if (oldMembers === 0 || memberHistory.length === 0) {
            return {
                weight: Math.round(weight),
                baseWeight: Math.round(baseWeight),
                growthBonus: 0,
                abnormalPenalty: 0,
                change: 0,
                changePercent: 0,
                reason: demoted ? `首次记录（${demoteReason}）` : '首次记录',
                demoted,
                demoteReason
            };
        }
        
        // 计算增长
        const change = newMembers - oldMembers;
        const changePercent = oldMembers > 0 ? (change / oldMembers * 100) : 0;
        
        // 计算历史平均增长率（最近7天）
        const recent7Days = memberHistory.slice(-7);
        let avgDailyGrowth = 0;
        let avgGrowthPercent = 0;
        
        if (recent7Days.length >= 2) {
            const totalChange = recent7Days.reduce((sum, record) => sum + (record.change || 0), 0);
            avgDailyGrowth = totalChange / recent7Days.length;
            
            const firstRecord = recent7Days[0];
            if (firstRecord.members > 0) {
                avgGrowthPercent = (avgDailyGrowth / firstRecord.members * 100);
            }
        }
        
        let growthBonus = 0;
        let abnormalPenalty = 0;
        let reason = '正常';
        
        // 增长加分
        if (change > 0) {
            // 正常增长：加分（⭐ 应用降权系数）
            growthBonus = Math.min(change * 0.1, newMembers * 0.1) * demoteFactor; // 最多加10%，应用降权系数
            
            // 异常增长检测
            const isAbnormal = this.detectAbnormalGrowth(change, changePercent, avgDailyGrowth, avgGrowthPercent);
            
            if (isAbnormal.isAbnormal) {
                // 异常增长：减少权重
                abnormalPenalty = change * 0.5; // 扣除50%的增长
                reason = demoted 
                    ? `异常增长: ${isAbnormal.reason}（${demoteReason}）`
                    : `异常增长: ${isAbnormal.reason}`;
            } else {
                reason = demoted ? `正常增长（${demoteReason}）` : '正常增长';
            }
        } else if (change < 0) {
            // 订阅减少：小幅减分
            abnormalPenalty = Math.abs(change) * 0.2; // 减少20%
            reason = demoted ? `订阅下降（${demoteReason}）` : '订阅下降';
        }
        
        // 最终权重
        weight = weight + growthBonus - abnormalPenalty;
        // ⭐ V2.4 更新：允许负权重（用于标记严重问题频道）
        // weight = Math.max(0, weight); // 已移除：不再限制为非负数
        
        return {
            weight: Math.round(weight),
            baseWeight: Math.round(baseWeight),
            growthBonus: Math.round(growthBonus),
            abnormalPenalty: Math.round(abnormalPenalty),
            change,
            changePercent: parseFloat(changePercent.toFixed(2)),
            reason,
            demoted,
            demoteReason
        };
    }

    /**
     * ⭐ 检测异常增长（刷量检测）
     */
    detectAbnormalGrowth(change, changePercent, avgDailyGrowth, avgGrowthPercent) {
        // 规则1: 单日增长超过50%（极度异常）
        if (changePercent > 50) {
            return {
                isAbnormal: true,
                reason: `单日暴涨${changePercent.toFixed(1)}%`
            };
        }
        
        // 规则2: 单日增长超过20%且高于历史平均3倍以上
        if (changePercent > 20 && avgGrowthPercent > 0) {
            const growthMultiple = changePercent / avgGrowthPercent;
            if (growthMultiple > 3) {
                return {
                    isAbnormal: true,
                    reason: `增长率是历史平均的${growthMultiple.toFixed(1)}倍`
                };
            }
        }
        
        // 规则3: 单日增长超过10000且是历史日均的5倍以上
        if (change > 10000 && avgDailyGrowth > 0) {
            const changeMultiple = change / avgDailyGrowth;
            if (changeMultiple > 5) {
                return {
                    isAbnormal: true,
                    reason: `单日增长${change}，是日均的${changeMultiple.toFixed(1)}倍`
                };
            }
        }
        
        return { isAbnormal: false };
    }

    /**
     * ⭐ 新增：计算增长趋势统计
     * 
     * 基于 memberHistory 计算：
     * - 最近7天总增长
     * - 最近30天总增长
     * - 日均增长
     * - 增长率
     */
    calculateGrowthStats(channel, currentMembers) {
        const memberHistory = channel.stats?.memberHistory || [];
        
        // 如果没有历史记录，返回默认值
        if (memberHistory.length === 0) {
            return {
                last7Days: 0,
                last30Days: 0,
                avgDailyGrowth: 0,
                growthRate: 0,
                isGrowing: false
            };
        }
        
        const now = new Date();
        const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        
        // 筛选最近7天和30天的记录
        const last7DaysRecords = memberHistory.filter(record => 
            new Date(record.date) >= sevenDaysAgo
        );
        const last30DaysRecords = memberHistory.filter(record => 
            new Date(record.date) >= thirtyDaysAgo
        );
        
        // 计算最近7天增长
        let growth7Days = 0;
        if (last7DaysRecords.length > 0) {
            const firstRecord = last7DaysRecords[0];
            growth7Days = currentMembers - firstRecord.members;
        }
        
        // 计算最近30天增长
        let growth30Days = 0;
        if (last30DaysRecords.length > 0) {
            const firstRecord = last30DaysRecords[0];
            growth30Days = currentMembers - firstRecord.members;
        }
        
        // 计算日均增长（基于30天数据）
        let avgDailyGrowth = 0;
        if (last30DaysRecords.length > 1) {
            const days = last30DaysRecords.length;
            avgDailyGrowth = growth30Days / days;
        }
        
        // 计算增长率（基于30天数据）
        let growthRate = 0;
        if (last30DaysRecords.length > 0) {
            const firstRecord = last30DaysRecords[0];
            if (firstRecord.members > 0) {
                growthRate = parseFloat(((growth30Days / firstRecord.members) * 100).toFixed(2));
            }
        }
        
        // 判断是否在增长（最近30天）
        const isGrowing = growth30Days > 0;
        
        return {
            last7Days: Math.round(growth7Days),
            last30Days: Math.round(growth30Days),
            avgDailyGrowth: Math.round(avgDailyGrowth),
            growthRate: growthRate,
            isGrowing: isGrowing
        };
    }

    /**
     * 下载并保存头像
     * @param {string} avatarUrl - Telegram 头像 URL
     * @param {string} username - 频道用户名
     * @returns {string|null} 文件名或 null
     */
    async downloadAndSaveAvatar(avatarUrl, username) {
        if (!avatarUrl) return null;
        
        try {
            const filename = await this.avatarStorage.saveAvatar(avatarUrl, username);
            if (filename) {
                this.stats.avatarSaved++;
            }
            return filename;
        } catch (error) {
            console.error(`   ⚠️  头像保存失败 (${username}):`, error.message);
            return null;
        }
    }

    /**
     * 更新数据库
     */
    async updateChannel(username, previewData) {
        const collection = this.db.collection('channels');
        
        // 获取现有数据
        const existingChannel = await collection.findOne({ username });
        
        if (!existingChannel) {
            console.log(`   ⚠️  频道不存在，跳过: @${username}`);
            return;
        }

        const oldMembers = existingChannel.stats?.members || 0;
        const newMembers = previewData.subscribersCount || oldMembers;
        const change = newMembers - oldMembers;

        // ⭐ 计算权重
        const weightCalc = await this.calculateWeight(existingChannel, newMembers);

        // ⭐ 新增：计算增长趋势（基于历史记录）
        const growthStats = this.calculateGrowthStats(existingChannel, newMembers);

        // ⭐ 下载并保存头像（更新时需要删除旧头像）
        let avatarFilename = null;
        if (previewData.avatar) {
            // 如果有旧头像且是本地文件（不是URL），先删除
            const oldAvatar = existingChannel.avatar;
            if (oldAvatar && !oldAvatar.startsWith('http')) {
                const deleted = await this.avatarStorage.deleteAvatar(oldAvatar);
                if (deleted) {
                    console.log(`   🗑️  已删除旧头像: ${oldAvatar}`);
                }
            }
            
            // 下载新头像
            avatarFilename = await this.downloadAndSaveAvatar(previewData.avatar, username);
        }

        // 构建更新数据
        const updateData = {
            // 补全基础信息
            name: previewData.title,
            description: previewData.description,
            avatar: avatarFilename || previewData.avatar,  // ⭐ 优先使用本地文件名，降级为URL
            
            // 更新统计
            'stats.members': newMembers,
            
            // ⭐ 新增：增长趋势统计
            'stats.growth.last7Days': growthStats.last7Days,
            'stats.growth.last30Days': growthStats.last30Days,
            'stats.growth.avgDailyGrowth': growthStats.avgDailyGrowth,
            'stats.growth.growthRate': growthStats.growthRate,
            'stats.growth.isGrowing': growthStats.isGrowing,
            'stats.growth.lastCalculated': new Date(),
            
            // ⭐ 更新权重
            'weight.value': weightCalc.weight,
            'weight.baseWeight': weightCalc.baseWeight,
            'weight.growthBonus': weightCalc.growthBonus,
            'weight.abnormalPenalty': weightCalc.abnormalPenalty,
            'weight.lastCalculated': new Date(),
            'weight.calculationReason': weightCalc.reason,
            
            // 元数据
            'meta.isActive': true,
            'meta.previewCrawl.lastChecked': new Date(),
            'meta.previewCrawl.lastSuccess': new Date(),
            'meta.previewCrawl.consecutiveFailures': 0,
            
            // 数据源标记
            'dataSources.previewPage.lastCrawl': new Date(),  // ⭐ 修复：统一使用 lastCrawl
            'dataSources.previewPage.hasData': true,
            'dataSources.previewPage.hasAvatar': previewData.avatar ? true : false,
            
            updatedAt: new Date()
        };

        // 构建 $push 操作（订阅历史）
        const pushData = {};
        if (newMembers !== oldMembers || !existingChannel.stats?.memberHistory) {
            pushData['stats.memberHistory'] = {
                $each: [{
                    date: new Date(),
                    members: newMembers,
                    change: change,
                    changePercent: oldMembers > 0 ? parseFloat((change / oldMembers * 100).toFixed(2)) : 0,
                    // ⭐ 记录权重变化
                    weight: weightCalc.weight,
                    weightReason: weightCalc.reason
                }],
                $slice: -30  // 只保留最近30天
            };
        }

        // 执行更新
        const updateOps = { $set: updateData };
        if (Object.keys(pushData).length > 0) {
            updateOps.$push = pushData;
        }

        await collection.updateOne({ username }, updateOps);

        return { weightCalc, growthStats };
    }

    /**
     * 处理单个频道
     */
    async processChannel(username, index, total) {
        console.log(`[${index}/${total}] 处理: @${username}`);

        // ⭐ 每个请求前增加随机延迟（避免太快）
        const randomDelay = Math.floor(Math.random() * 1000) + 500; // 500-1500ms
        await this.sleep(randomDelay);

        const result = await this.scrapeChannel(username);

        if (result.success) {
            // ⭐ 修复：PreviewCrawler_Update 只处理频道，不处理个人用户
            // 理由：个人用户已被 PreviewCrawler_New 过滤
            const updateResult = await this.updateChannel(username, result.data);
            const { weightCalc, growthStats } = updateResult || {};
            
            const avatarStatus = result.data.avatar ? '🖼️' : '⬜';
            const title = result.data.title || '(无标题)';
            const members = result.data.subscribersCount?.toLocaleString() || 'N/A';
            
            let weightInfo = '';
            if (weightCalc) {
                const changeSign = weightCalc.change > 0 ? '+' : '';
                weightInfo = ` | 权重: ${weightCalc.weight.toLocaleString()} (${changeSign}${weightCalc.change})`;
            }
            
            // ⭐ 新增：增长趋势信息
            let growthInfo = '';
            if (growthStats && growthStats.last7Days !== 0) {
                const trendIcon = growthStats.isGrowing ? '📈' : '📉';
                growthInfo = ` | ${trendIcon} 7天: ${growthStats.last7Days > 0 ? '+' : ''}${growthStats.last7Days.toLocaleString()}`;
            }
            
            console.log(`   ✅ ${avatarStatus} ${title} | 订阅: ${members}${weightInfo}${growthInfo}`);
            
            this.stats.success++;
            if (result.data.avatar) this.stats.withAvatar++;
            if (weightCalc) this.stats.weightUpdated++;
            
            return { success: true, username, data: result.data, weight: weightCalc, growth: growthStats };
        } else {
            // ⭐ 修复：处理"不存在"的情况 - 直接删除（不使用 entities）
            if (result.notFound) {
                // 直接从 channels 删除
                await this.db.collection('channels').deleteOne({ username });
                console.log(`   🚫 ${result.error} → 已从 channels 删除 ✅`);
                
                this.stats.failed++;
                this.stats.notFound = (this.stats.notFound || 0) + 1;
                
                return { 
                    success: false, 
                    username, 
                    notFound: true, 
                    error: result.error 
                };
            }
            
            // ⭐ 其他错误
            console.log(`   ❌ 失败: ${result.error}`);
            this.stats.failed++;
            return { success: false, username, error: result.error };
        }
    }
    
    // ⭐ 修复：删除 entities 相关方法
    // 理由：
    // 1. PreviewCrawler_Update 只处理已验证的频道，不应该处理个人用户
    // 2. entities 集合已不再使用（PreviewCrawler_New 直接删除非频道）
    // 3. 即使遇到"不存在"的情况，也应该直接删除

    /**
     * 批量处理频道（带并发控制）
     */
    async processBatch(channels) {
        const results = [];
        const total = channels.length;

        for (let i = 0; i < channels.length; i += this.config.concurrentRequests) {
            const batch = channels.slice(i, i + this.config.concurrentRequests);

            // ⭐ 串行处理（避免并发太快导致页面未加载）
            for (let j = 0; j < batch.length; j++) {
                const channel = batch[j];
                const result = await this.processChannel(channel.username, i + j + 1, total);
                results.push(result);
            }

            // 批次间延迟（额外增加）
            if (i + this.config.concurrentRequests < channels.length) {
                await this.sleep(this.config.delayBetweenRequests);
            }
        }

        return results;
    }

    /**
     * 查询需要更新的频道
     * 
     * ⭐ PreviewCrawler_Update 职责：
     * - 只处理已有数据的频道（hasData = true）
     * - 按订阅数分级更新（热门/中等/小型）
     * - 支持多实例分片（WORKER_INDEX / TOTAL_WORKERS）
     */
    async getChannelsToUpdate() {
        const collection = this.db.collection('channels');
        const now = Date.now();

        // ⭐ 查询策略：只更新已有数据的频道，按订阅数分级
        let query = {
            username: { $exists: true },
            'dataSources.previewPage.hasData': true,  // ⭐ 核心：只处理已有数据的频道
            $or: [
                // 1. 热门频道（>10万）：每天更新
                {
                    'stats.members': { $gte: 100000 },
                    $or: [
                        { 'meta.previewCrawl.lastChecked': { $exists: false } },
                        { 'meta.previewCrawl.lastChecked': { $lte: new Date(now - 24 * 60 * 60 * 1000) } }
                    ]
                },
                
                // 2. 中等频道（1-10万）：每3天更新
                {
                    'stats.members': { $gte: 10000, $lt: 100000 },
                    $or: [
                        { 'meta.previewCrawl.lastChecked': { $exists: false } },
                        { 'meta.previewCrawl.lastChecked': { $lte: new Date(now - 3 * 24 * 60 * 60 * 1000) } }
                    ]
                },
                
                // 3. 小频道（<1万）：每7天更新
                {
                    'stats.members': { $lt: 10000 },
                    $or: [
                        { 'meta.previewCrawl.lastChecked': { $exists: false } },
                        { 'meta.previewCrawl.lastChecked': { $lte: new Date(now - 7 * 24 * 60 * 60 * 1000) } }
                    ]
                }
            ]
        };

        let channels = await collection.find(query)
            .sort({ 'stats.members': -1 })  // 大频道优先
            .project({ 
                username: 1, 
                'stats.members': 1,
                'meta.previewCrawl.lastChecked': 1 
            })
        .toArray();

        // ⭐ 支持多实例分片（从 config 读取，而非直接读取 process.env）
        const workerIndex = this.config.workerIndex || 0;
        const totalWorkers = this.config.totalWorkers || 1;
        
        if (totalWorkers > 1) {
            channels = channels.filter((ch, index) => index % totalWorkers === workerIndex);
            console.log(`📊 Worker ${workerIndex + 1}/${totalWorkers}: 分配到 ${channels.length} 个频道`);
        }

        return channels;
    }

    /**
     * 启动爬虫
     */
    async start() {
        console.log('\n🚀 预览页面爬虫启动');
        console.log('='.repeat(70));
        console.log(`配置:`);
        console.log(`  - 请求间隔: ${this.config.delayBetweenRequests}ms`);
        console.log(`  - 并发数: ${this.config.concurrentRequests}`);
        console.log(`  - 超时: ${this.config.timeout}ms\n`);

        // 查询需要更新的频道
        console.log('📊 查询需要更新的频道...');
        
        // ⭐ 调试：显示数据库统计
        const collection = this.db.collection('channels');
        const totalChannels = await collection.countDocuments({ username: { $exists: true } });
        const withPreviewData = await collection.countDocuments({ 'dataSources.previewPage.hasData': true });
        const withoutPreviewData = await collection.countDocuments({ 'dataSources.previewPage.hasData': { $ne: true } });
        
        console.log(`   数据库统计:`);
        console.log(`   - 总频道数: ${totalChannels}`);
        console.log(`   - 有预览数据: ${withPreviewData}`);
        console.log(`   - 无预览数据: ${withoutPreviewData}\n`);
        
        const channels = await this.getChannelsToUpdate();
        console.log(`✅ 找到 ${channels.length} 个频道需要更新\n`);

        if (channels.length === 0) {
            console.log('⚠️  没有需要更新的频道');
            return {
                success: true,
                stats: {
                    processed: 0,
                    success: 0,
                    failed: 0,
                    withAvatar: 0,
                    weightUpdated: 0
                },
                results: []
            };
        }

        // 开始处理
        const startTime = Date.now();
        const results = await this.processBatch(channels);
        const duration = ((Date.now() - startTime) / 1000).toFixed(1);

        // 统计
        console.log('\n\n📊 爬取完成！');
        console.log('='.repeat(70));
        console.log(`✅ 成功: ${this.stats.success}`);
        console.log(`❌ 失败: ${this.stats.failed}`);
        console.log(`🖼️  有头像: ${this.stats.withAvatar} / ${this.stats.success}`);
        console.log(`💾 头像已保存: ${this.stats.avatarSaved}`);  // ⭐ 新增
        console.log(`⚖️  权重更新: ${this.stats.weightUpdated}`);
        console.log(`👤 个人用户（已移至 entities）: ${this.stats.movedToEntities || 0}`);
        console.log(`🚫 不存在用户名（已删除）: ${this.stats.notFound || 0}`);
        console.log(`⏱️  耗时: ${duration} 秒`);
        console.log(`📊 总计: ${this.stats.processed = results.length}`);
        console.log('='.repeat(70));

        // 显示失败的频道
        if (this.stats.failed > 0) {
            console.log('\n❌ 失败的频道：');
            results
                .filter(r => !r.success)
                .slice(0, 10)
                .forEach(r => {
                    console.log(`   - @${r.username}: ${r.error}`);
                });
            if (this.stats.failed > 10) {
                console.log(`   ... 还有 ${this.stats.failed - 10} 个`);
            }
        }

        return {
            success: true,
            stats: this.stats,
            results
        };
    }

    /**
     * 延迟函数
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

module.exports = PreviewCrawler;

