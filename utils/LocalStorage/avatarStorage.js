/**
 * 本地文件存储 - 头像保存工具
 * 替代 MinIO，使用本地文件系统
 */

const axios = require('axios');
const crypto = require('crypto');
const fs = require('fs').promises;
const path = require('path');

// 导入配置文件（相对路径，适配任意磁盘）
const diskConfig = require('../../../../../.路径配置/disk_config.js');

class AvatarStorage {
    constructor() {
        // 从配置文件获取存储路径
        this.storagePath = diskConfig.TG_CHANNEL_AVATARS;
    }

    /**
     * 确保存储目录存在
     */
    async ensureDirectory() {
        try {
            await fs.mkdir(this.storagePath, { recursive: true });
        } catch (error) {
            if (error.code !== 'EEXIST') {
                throw error;
            }
        }
    }

    /**
     * 下载 Telegram 头像并保存到本地
     * @param {string} telegramUrl - Telegram 头像 URL
     * @param {string} username - 频道用户名
     * @returns {string|null} 文件名（不含路径）或 null
     */
    async saveAvatar(telegramUrl, username) {
        if (!telegramUrl || telegramUrl.startsWith('data:image/svg+xml')) {
            return null;
        }

        try {
            // 1. 下载头像
            const response = await axios.get(telegramUrl, {
                responseType: 'arraybuffer',
                timeout: 10000,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
                }
            });

            const imageBuffer = Buffer.from(response.data);
            
            // 2. 检测图片类型
            const contentType = response.headers['content-type'] || 'image/jpeg';
            let ext = 'jpg';
            if (contentType.includes('png')) ext = 'png';
            else if (contentType.includes('webp')) ext = 'webp';
            else if (contentType.includes('gif')) ext = 'gif';

            // 3. 生成文件名（用户名 + 哈希）
            const hash = crypto.createHash('md5').update(imageBuffer).digest('hex').substring(0, 8);
            const filename = `${username}_${hash}.${ext}`;

            // 4. 确保目录存在
            await this.ensureDirectory();

            // 5. 保存到本地
            const filePath = path.join(this.storagePath, filename);
            await fs.writeFile(filePath, imageBuffer);

            // 6. 返回文件名（不含路径）
            return filename;

        } catch (error) {
            console.error(`   ⚠️  保存头像失败 (${username}):`, error.message);
            return null;
        }
    }

    /**
     * 删除头像文件（可选功能）
     */
    async deleteAvatar(filename) {
        try {
            const filePath = path.join(this.storagePath, filename);
            await fs.unlink(filePath);
            return true;
        } catch (error) {
            console.error('删除头像失败:', error.message);
            return false;
        }
    }
}

module.exports = AvatarStorage;

