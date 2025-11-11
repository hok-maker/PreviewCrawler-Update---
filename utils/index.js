/**
 * 工具模块统一接口文件
 * 集中导出所有工具模块的功能
 */

// ---------------------- 导入模块 ----------------------

const AvatarStorage = require('./LocalStorage');  // 头像存储工具

// ---------------------- 导出模块 ----------------------
module.exports = {
    AvatarStorage,      // 头像存储工具
};

/**
 * 使用示例（后台删除程序）：
 * 
 * const { 
 *   // Bot事件相关
 *   botEvents,           // 事件发射器
 *   setBotStartTime,     // 设置启动时间
 *   getBotStartTime,     // 获取启动时间
 *   
 *   // 错误处理相关
 *   errorHandler,        // 错误处理函数
 *   
 *   // 日志工具
 *   saveLogToLogMessage, // 保存日志到数据库
 *   
 *   // 消息处理
 *   deleteMessage,       // 删除消息
 *   sendMessage,         // 发送消息
 * } = require('../utils');
 * 
 * // 使用示例：
 * await deleteMessage(chatId, messageId);
 * await saveLogToLogMessage(null, "删除消息完成", "系统日志", "3");
 * 
 * 注意：只导入实际需要的函数
 */