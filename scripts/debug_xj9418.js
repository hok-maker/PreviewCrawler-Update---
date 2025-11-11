/**
 * 调试脚本：检查 @xj9418 的页面结构
 * 目的：找出为什么它被识别为频道而不是个人用户
 */

require('dotenv').config();
const axios = require('axios');
const cheerio = require('cheerio');

async function debugChannel(username) {
    try {
        console.log(`\n🔍 调试 @${username}`);
        console.log('='.repeat(70));
        
        const url = `https://t.me/${username}`;
        console.log(`📡 请求: ${url}\n`);
        
        const response = await axios.get(url, {
            timeout: 15000,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
        });
        
        const $ = cheerio.load(response.data);
        
        // ===== 提取所有关键信息 =====
        console.log('📊 页面信息：');
        console.log('-'.repeat(70));
        
        // 1. 标题
        const title = $('.tgme_page_title span').text().trim();
        console.log(`标题: ${title || '(无)'}`);
        
        // 2. Extra 区域
        const subscribersText = $('.tgme_page_extra').text().trim();
        console.log(`Extra 文本: ${subscribersText || '(无)'}`);
        
        // 3. 描述
        const description = $('.tgme_page_description').text().trim();
        console.log(`描述: ${description ? description.substring(0, 100) + '...' : '(无)'}`);
        
        // 4. 头像
        const avatar = $('img.tgme_page_photo_image').attr('src');
        console.log(`头像: ${avatar ? '✅ 有' : '❌ 无'}`);
        
        // 5. 页面类型
        const pageType = $('.tgme_page').attr('data-type');
        console.log(`data-type: ${pageType || '(无)'}`);
        
        // 6. 频道信息类
        const hasChannelInfo = $('.tgme_channel_info').length > 0;
        console.log(`tgme_channel_info: ${hasChannelInfo ? '✅ 有' : '❌ 无'}`);
        
        // 7. 按钮文本
        const actionButton = $('.tgme_action_button_new').text().trim();
        console.log(`操作按钮: ${actionButton || '(无)'}`);
        
        // 8. 所有按钮
        const allButtons = [];
        $('.tgme_action_button_new, .tgme_action_button').each((i, el) => {
            allButtons.push($(el).text().trim());
        });
        console.log(`所有按钮: ${allButtons.join(', ') || '(无)'}`);
        
        // 9. 页面类名
        const pageClasses = $('.tgme_page').attr('class');
        console.log(`页面类名: ${pageClasses || '(无)'}`);
        
        console.log('\n' + '='.repeat(70));
        
        // ===== 判断逻辑 =====
        console.log('\n🧠 判断逻辑：');
        console.log('-'.repeat(70));
        
        // 检查订阅者
        const hasSubscribers = subscribersText && 
            (subscribersText.toLowerCase().includes('subscriber') || 
             subscribersText.toLowerCase().includes('member'));
        console.log(`1. 有订阅者? ${hasSubscribers ? '✅ 是 → 频道/群组' : '❌ 否'}`);
        
        // 检查页面类型
        console.log(`2. 页面类型 = 'user'? ${pageType === 'user' ? '✅ 是 → 个人用户' : '❌ 否'}`);
        
        // 检查在线状态
        const extraText = subscribersText.toLowerCase();
        const hasOnlineStatus = extraText.includes('last seen') || 
                                extraText.includes('online') ||
                                extraText.includes('recently');
        console.log(`3. 有在线状态? ${hasOnlineStatus ? '✅ 是' : '❌ 否'}`);
        console.log(`   有频道信息? ${hasChannelInfo ? '✅ 是' : '❌ 否'}`);
        if (hasOnlineStatus && !hasChannelInfo) {
            console.log(`   → 个人用户`);
        }
        
        // 检查空订阅信息
        console.log(`4. 空订阅信息? ${!subscribersText ? '✅ 是' : '❌ 否'}`);
        console.log(`   无频道信息? ${!hasChannelInfo ? '✅ 是' : '❌ 否'}`);
        console.log(`   有标题? ${title ? '✅ 是' : '❌ 否'}`);
        if (!subscribersText && !hasChannelInfo && title) {
            console.log(`   → 个人用户（当前逻辑）`);
        }
        
        // ⭐ 新增：检查按钮文本
        const hasSendMessage = actionButton.toLowerCase().includes('send message') || 
                              actionButton.toLowerCase().includes('message');
        const hasJoinChannel = actionButton.toLowerCase().includes('join') || 
                              actionButton.toLowerCase().includes('view');
        console.log(`\n⭐ 5. 按钮判断（新增）:`);
        console.log(`   SEND MESSAGE? ${hasSendMessage ? '✅ 是 → 个人用户/机器人' : '❌ 否'}`);
        console.log(`   JOIN/VIEW? ${hasJoinChannel ? '✅ 是 → 频道/群组' : '❌ 否'}`);
        
        console.log('\n' + '='.repeat(70));
        console.log(`\n🎯 最终判断: ${
            hasSubscribers ? '频道/群组（有订阅者）' :
            pageType === 'user' ? '个人用户（data-type=user）' :
            hasOnlineStatus && !hasChannelInfo ? '个人用户（有在线状态）' :
            hasSendMessage ? '个人用户/机器人（SEND MESSAGE按钮）⭐' :
            !subscribersText && !hasChannelInfo && title ? '个人用户（无订阅+无频道信息）' :
            '频道/群组（默认）'
        }`);
        
    } catch (error) {
        console.error(`❌ 错误: ${error.message}`);
    }
}

// 调试 xj9418
debugChannel('xj9418');

