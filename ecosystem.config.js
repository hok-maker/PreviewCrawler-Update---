/**
 * PreviewCrawler_Update - PM2 统一配置文件
 * 
 * ⭐ 核心原理：一份代码 + 多个 Worker 实例
 * - 同一份 bot.js 代码
 * - 通过环境变量 WORKER_INDEX 和 TOTAL_WORKERS 实现数据分片
 * - 只处理 hasData = true 的频道（已有数据的频道）
 * - 按订阅数分级更新（热门/中等/小型）
 * 
 * 🚀 当前配置：2个 Worker（推荐配置）
 *    - Worker 1: 处理偶数索引的频道 (0, 2, 4, 6...)
 *    - Worker 2: 处理奇数索引的频道 (1, 3, 5, 7...)
 * 
 * 📊 扩展到更多 Worker：
 *    1. 取消注释 Worker 3-5
 *    2. 修改所有 Worker 的 TOTAL_WORKERS 为相同的值（如 3、4、5）
 *    3. 重启：pm2 restart all
 * 
 * 💡 使用命令：
 *    pm2 start ecosystem.config.js              # 启动所有 Worker
 *    pm2 restart all                            # 重启所有
 *    pm2 logs                                   # 查看所有日志
 *    pm2 logs preview-update-1                  # 查看 Worker 1
 *    pm2 stop all                               # 停止所有
 * 
 * ⚠️  重要：所有 Worker 的 TOTAL_WORKERS 必须保持一致！
 */

module.exports = {
  apps: [
    // ⭐ Worker 1（默认启动）
    {
      name: 'preview-update-1',
      script: './bot.js',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'production',
        TAG: 'PreviewCrawler_Update_1',
        CONCURRENT_REQUESTS: 3,
        CHECK_INTERVAL_HOURS: 24,
        CONTINUOUS_MODE: true,
        WORKER_INDEX: 0,      // ⭐ 实例索引（从 0 开始）
        TOTAL_WORKERS: 2      // ⭐ 总实例数（已启用 Worker 2）
      },
      error_file: './logs/worker-1-error.log',
      out_file: './logs/worker-1-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      
      // 启动延迟（等待数据库启动）
      wait_ready: true,
      listen_timeout: 10000,
    },

    // ⭐ Worker 2（启用，与Worker 1配合处理）
    {
      name: 'preview-update-2',
      script: './bot.js',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'production',
        TAG: 'PreviewCrawler_Update_2',
        CONCURRENT_REQUESTS: 3,
        CHECK_INTERVAL_HOURS: 24,
        CONTINUOUS_MODE: true,
        WORKER_INDEX: 1,      // ⭐ 实例索引
        TOTAL_WORKERS: 2      // ⭐ 总实例数（与 Worker 1 保持一致）
      },
      error_file: './logs/worker-2-error.log',
      out_file: './logs/worker-2-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      wait_ready: true,
      listen_timeout: 10000,
    },

    // ⭐ Worker 3（可选，3实例模式）
    // {
    //   name: 'preview-update-3',
    //   script: './bot.js',
    //   cwd: __dirname,
    //   instances: 1,
    //   autorestart: true,
    //   watch: false,
    //   max_memory_restart: '256M',
    //   env: {
    //     NODE_ENV: 'production',
    //     TAG: 'PreviewCrawler_Update_3',
    //     CONCURRENT_REQUESTS: 3,
    //     CHECK_INTERVAL_HOURS: 24,
    //     CONTINUOUS_MODE: true,
    //     WORKER_INDEX: 2,      // ⭐ 实例索引
    //     TOTAL_WORKERS: 3      // ⭐ 总实例数
    //   },
    //   error_file: './logs/worker-3-error.log',
    //   out_file: './logs/worker-3-out.log',
    //   log_date_format: 'YYYY-MM-DD HH:mm:ss',
    //   merge_logs: true,
    //   wait_ready: true,
    //   listen_timeout: 10000,
    // },

    // ⭐ Worker 4（可选，5实例模式）
    // {
    //   name: 'preview-update-4',
    //   script: './bot.js',
    //   cwd: __dirname,
    //   instances: 1,
    //   autorestart: true,
    //   watch: false,
    //   max_memory_restart: '256M',
    //   env: {
    //     NODE_ENV: 'production',
    //     TAG: 'PreviewCrawler_Update_4',
    //     CONCURRENT_REQUESTS: 3,
    //     CHECK_INTERVAL_HOURS: 24,
    //     CONTINUOUS_MODE: true,
    //     WORKER_INDEX: 3,      // ⭐ 实例索引
    //     TOTAL_WORKERS: 5      // ⭐ 总实例数
    //   },
    //   error_file: './logs/worker-4-error.log',
    //   out_file: './logs/worker-4-out.log',
    //   log_date_format: 'YYYY-MM-DD HH:mm:ss',
    //   merge_logs: true,
    //   wait_ready: true,
    //   listen_timeout: 10000,
    // },

    // ⭐ Worker 5（可选，5实例模式）
    // {
    //   name: 'preview-update-5',
    //   script: './bot.js',
    //   cwd: __dirname,
    //   instances: 1,
    //   autorestart: true,
    //   watch: false,
    //   max_memory_restart: '256M',
    //   env: {
    //     NODE_ENV: 'production',
    //     TAG: 'PreviewCrawler_Update_5',
    //     CONCURRENT_REQUESTS: 3,
    //     CHECK_INTERVAL_HOURS: 24,
    //     CONTINUOUS_MODE: true,
    //     WORKER_INDEX: 4,      // ⭐ 实例索引
    //     TOTAL_WORKERS: 5      // ⭐ 总实例数
    //   },
    //   error_file: './logs/worker-5-error.log',
    //   out_file: './logs/worker-5-out.log',
    //   log_date_format: 'YYYY-MM-DD HH:mm:ss',
    //   merge_logs: true,
    //   wait_ready: true,
    //   listen_timeout: 10000,
    // }
  ]
};

