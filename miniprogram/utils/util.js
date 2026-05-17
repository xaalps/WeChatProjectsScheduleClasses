/**
 * 通用工具函数
 */

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function formatDate(date) {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function showToast(title, icon) {
  icon = icon || 'none';
  wx.showToast({ title, icon, duration: 2000 });
}

function showLoading(title) {
  wx.showLoading({ title, mask: true });
}

function hideLoading() {
  wx.hideLoading();
}

function showConfirm(content) {
  return new Promise((resolve, reject) => {
    wx.showModal({
      title: '提示',
      content,
      confirmText: '确定',
      cancelText: '取消',
      success(res) {
        resolve(res.confirm);
      },
      fail() {
        reject(false);
      }
    });
  });
}

var db = require('./db.js');

var dayLabels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

function getDayLabel(day) {
  return dayLabels[day - 1] || '';
}

function getSlotLabel(slot) {
  var slots = db.getConfigValue('timeSlots') || [];
  var found = null;
  for (var i = 0; i < slots.length; i++) {
    if (slots[i].id === slot) { found = slots[i]; break; }
  }
  return found ? found.name : ('第' + slot + '节');
}

function getConfigTimeSlots() {
  return db.getConfigValue('timeSlots') || [];
}

function getConfigWeekdays() {
  return db.getConfigValue('weekdays') || 5;
}

function getConfigDays() {
  var weekdays = getConfigWeekdays();
  return dayLabels.slice(0, weekdays);
}

const roomTypeLabels = {
  normal: '普通教室',
  multimedia: '多媒体教室',
  lab: '实验室'
};

module.exports = {
  generateId,
  formatDate,
  showToast,
  showLoading,
  hideLoading,
  showConfirm,
  getDayLabel,
  getSlotLabel,
  getConfigTimeSlots,
  getConfigWeekdays,
  getConfigDays,
  roomTypeLabels,
  dayLabels
};
