/**
 * PreviewCrawler_Update - PM2 配置文件
 * 
 * ⭐ 定期更新器：专门处理已有数据的频道更新
 * - 只处理 hasData = true 的频道
 * - 按订阅数分级更新（热门/中等/小型）
 * - 支持多实例水平扩展
 * 
 * 使用方法：
 * 1. 单实例：pm2 start ecosystem.config.js
 * 2. 多实例：取消注释下面的 Worker 2, 3...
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

    // ⭐ Worker 2（可选，多实例时启用）
    // {
    //   name: 'preview-update-2',
    //   script: './bot.js',
    //   cwd: __dirname,
    //   instances: 1,
    //   autorestart: true,
    //   watch: false,
    //   max_memory_restart: '256M',
    //   env: {
    //     NODE_ENV: 'production',
    //     TAG: 'PreviewCrawler_Update_2',
    //     CONCURRENT_REQUESTS: 3,
    //     CHECK_INTERVAL_HOURS: 24,
    //     CONTINUOUS_MODE: true,
    //     WORKER_INDEX: 1,      // ⭐ 实例索引
    //     TOTAL_WORKERS: 3      // ⭐ 总实例数
    //   },
    //   error_file: './logs/worker-2-error.log',
    //   out_file: './logs/worker-2-out.log',
    //   log_date_format: 'YYYY-MM-DD HH:mm:ss',
    //   merge_logs: true,
    //   wait_ready: true,
    //   listen_timeout: 10000,
    // },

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

