/**
 * R2 对象存储 - 头像保存工具 (V2 压缩优化版)
 * 
 * 功能：
 * 1. 下载 Telegram 头像
 * 2. 使用 sharp 压缩 (160x160, WebP, Q70)
 * 3. 上传到 Cloudflare R2
 * 4. 返回完整 CDN URL
 */

const axios = require('axios');
const crypto = require('crypto');
const sharp = require('sharp');
const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const path = require('path');

// 加载环境变量 (适配多目录执行)
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

class AvatarStorage {
    constructor() {
        // R2 配置
        this.bucket = process.env.R2_BUCKET_NAME || 'misskey-domi';
        this.publicDomain = process.env.R2_PUBLIC_DOMAIN || 'https://cdn.domi.love';
        
        // 初始化 S3 客户端
        this.s3Client = new S3Client({
            region: 'auto',
            endpoint: process.env.R2_ENDPOINT,
            credentials: {
                accessKeyId: process.env.R2_ACCESS_KEY_ID,
                secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
            },
        });

        // 压缩配置
        this.imageConfig = {
            width: 160,
            height: 160,
            quality: 70
        };
    }

    /**
     * 下载 Telegram 头像、压缩并上传到 R2
     * @param {string} telegramUrl - Telegram 头像 URL
     * @param {string} username - 频道用户名
     * @returns {Promise<string|null>} 完整的 CDN URL 或 null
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

            const originalBuffer = Buffer.from(response.data);
            
            // 2. 压缩并转换为 WebP
            const processedBuffer = await sharp(originalBuffer)
                .resize(this.imageConfig.width, this.imageConfig.height, { fit: 'cover' })
                .webp({ quality: this.imageConfig.quality })
                .toBuffer();

            // 3. 生成文件名 (username_hash.webp)
            const hash = crypto.createHash('md5').update(originalBuffer).digest('hex').substring(0, 8);
            const filename = `${username}_${hash}.webp`;
            const r2Key = `avatars/${filename}`;

            // 4. 上传到 R2
            await this.s3Client.send(new PutObjectCommand({
                Bucket: this.bucket,
                Key: r2Key,
                Body: processedBuffer,
                ContentType: 'image/webp',
                ACL: 'public-read',
                CacheControl: 'public, max-age=31536000' // 1年缓存
            }));

            // 5. 返回完整 URL
            return `${this.publicDomain}/${r2Key}`;

        } catch (error) {
            console.error(`   ⚠️  保存头像失败 (${username}):`, error.message);
            return null;
        }
    }

    /**
     * 删除 R2 上的头像文件
     * @param {string} avatarUrl - 完整的头像 URL
     */
    async deleteAvatar(avatarUrl) {
        if (!avatarUrl) return false;

        try {
            // 从 URL 中提取 Key (e.g. avatars/xxx.webp)
            const urlObj = new URL(avatarUrl);
            const key = urlObj.pathname.substring(1); // 去掉开头的 /

            await this.s3Client.send(new DeleteObjectCommand({
                Bucket: this.bucket,
                Key: key
            }));
            return true;
        } catch (error) {
            console.error('删除头像失败:', error.message);
            return false;
        }
    }
}

module.exports = AvatarStorage;
