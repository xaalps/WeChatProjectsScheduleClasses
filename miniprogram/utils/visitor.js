/**
 * 访客数据统计 & 许可管理
 * 功能：记录访客昵称、排课次数、排课时间
 */

var STATS_KEY = 'scheduler_visitor_stats';
var PERM_KEY = 'scheduler_visitor_permission';

// 默认数据结构
function getDefaultStats() {
  return {
    nickname: '',
    permissionGranted: false,
    totalScheduleCount: 0,
    scheduleTimes: [],   // ISO时间戳数组
    firstVisit: '',
    lastVisit: '',
    version: '1.0'
  };
}

// 读取统计数据
function getStats() {
  try {
    var raw = wx.getStorageSync(STATS_KEY);
    if (raw) {
      var stats = typeof raw === 'string' ? JSON.parse(raw) : raw;
      // 补全字段
      if (!stats.scheduleTimes) stats.scheduleTimes = [];
      if (!stats.version) stats.version = '1.0';
      return stats;
    }
  } catch(e) {}
  return getDefaultStats();
}

// 保存统计数据
function saveStats(stats) {
  wx.setStorageSync(STATS_KEY, stats);
}

// 记录许可（首次使用）
function grantPermission(nickname) {
  var stats = getStats();
  stats.permissionGranted = true;
  stats.nickname = nickname || '访客';
  if (!stats.firstVisit) stats.firstVisit = new Date().toISOString();
  stats.lastVisit = new Date().toISOString();
  saveStats(stats);
  return stats;
}

// 记录一次排课完成
function recordSchedule() {
  var stats = getStats();
  if (!stats.permissionGranted) return null;
  stats.totalScheduleCount += 1;
  stats.scheduleTimes.push(new Date().toISOString());
  stats.lastVisit = new Date().toISOString();
  saveStats(stats);
  return stats;
}

// 获取统计摘要
function getSummary() {
  var stats = getStats();
  return {
    nickname: stats.nickname || '未设置',
    permissionGranted: stats.permissionGranted,
    totalCount: stats.totalScheduleCount,
    scheduleTimes: stats.scheduleTimes || [],
    firstVisit: stats.firstVisit || '',
    lastVisit: stats.lastVisit || ''
  };
}

// 清除访客数据
function clearStats() {
  wx.removeStorageSync(STATS_KEY);
  wx.removeStorageSync(PERM_KEY);
  return getDefaultStats();
}

module.exports = {
  getStats: getStats,
  saveStats: saveStats,
  grantPermission: grantPermission,
  recordSchedule: recordSchedule,
  getSummary: getSummary,
  clearStats: clearStats
};