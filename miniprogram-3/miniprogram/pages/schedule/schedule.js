const db = require('../../utils/db.js');
const util = require('../../utils/util.js');
const scheduleLib = require('../../utils/schedule.js');

Page({
  data: {
    isLoading: false,
    canSchedule: false,
    scheduleResult: null,
    hasConflicts: false,
    previewGrid: [],
    stats: { totalCourses: 0, arranged: 0 },
    slotLabels: [],
    weekdays: 5,
    hasTimeSlots: false
  },

  onLoad() { this.loadStatus(); },
  onShow() { this.loadStatus(); },

  loadStatus() {
    const teachers = db.getAll('teachers') || [];
    const classes = db.getAll('classes') || [];
    const rooms = db.getAll('rooms') || [];
    const courses = db.getAll('courses') || [];
    const schedules = db.getAll('schedules') || [];
    const configs = db.getAll('config') || [];
    let timeSlots = [];
    let weekdays = 5;
    for (let i = 0; i < configs.length; i++) {
      if (configs[i].key === 'timeSlots') timeSlots = configs[i].value || [];
      if (configs[i].key === 'weekdays') weekdays = configs[i].value || 5;
    }

    this.setData({
      canSchedule: (teachers.length > 0 && classes.length > 0 && rooms.length > 0 && courses.length > 0 && timeSlots.length > 0),
      stats: { totalCourses: courses.length, arranged: schedules.length },
      slotLabels: timeSlots.map(function(s) { return s.name || s.label || ''; }),
      weekdays: weekdays,
      hasTimeSlots: timeSlots.length > 0
    });
    this.loadPreview();
  },

  loadPreview() {
    const schedules = db.getAll('schedules') || [];
    const configs = db.getAll('config') || [];
    let timeSlots = [];
    let weekdays = 5;
    for (let i = 0; i < configs.length; i++) {
      if (configs[i].key === 'timeSlots') timeSlots = configs[i].value || [];
      if (configs[i].key === 'weekdays') weekdays = configs[i].value || 5;
    }

    if (schedules.length === 0 || timeSlots.length === 0) {
      this.setData({ previewGrid: [] });
      return;
    }

    const grid = [];
    for (let s = 0; s < timeSlots.length; s++) {
      const row = [];
      for (let d = 1; d <= weekdays; d++) {
        const match = schedules.find(function(sc) { return sc.day === d && sc.slot === s + 1; });
        row.push(match ? { courseName: match.courseName || '', roomName: match.roomName || '', className: match.className || '' } : null);
      }
      const slotObj = timeSlots[s] || {};
      grid.push({ cells: row, slotLabel: slotObj.name || slotObj.label || ('第' + (s + 1) + '节'), _idx: s });
    }
    this.setData({ previewGrid: grid });
  },

  checkPrerequisites() {
    const teachers = db.getAll('teachers') || [];
    const classes = db.getAll('classes') || [];
    const rooms = db.getAll('rooms') || [];
    const courses = db.getAll('courses') || [];
    const configs = db.getAll('config') || [];
    let timeSlots = null;
    for (let i = 0; i < configs.length; i++) {
      if (configs[i].key === 'timeSlots') { timeSlots = configs[i]; break; }
    }
    const missing = [];
    if (teachers.length === 0) missing.push('教师');
    if (classes.length === 0) missing.push('班级');
    if (rooms.length === 0) missing.push('教室');
    if (courses.length === 0) missing.push('课程');
    if (!timeSlots || !timeSlots.value || timeSlots.value.length === 0) missing.push('作息时间');
    if (missing.length > 0) {
      wx.showModal({
        title: '排课条件不足',
        content: '请先完善：' + missing.join('、'),
        confirmText: '去配置',
        success: function(res) { if (res.confirm) wx.navigateTo({ url: '/pages/config/config' }); }
      });
      return false;
    }
    return true;
  },

  autoSchedule() {
    var that = this;
    if (!this.checkPrerequisites()) return;
    this.setData({ isLoading: true, scheduleResult: null });
    wx.showLoading({ title: '正在排课...' });

    var teachers = db.getAll('teachers') || [];
    var classes = db.getAll('classes') || [];
    var rooms = db.getAll('rooms') || [];
    var courses = db.getAll('courses') || [];
    var configs = db.getAll('config') || [];
    var timeSlots = [];
    var weekdays = 5;
    for (var i = 0; i < configs.length; i++) {
      if (configs[i].key === 'timeSlots') timeSlots = configs[i].value || [];
      if (configs[i].key === 'weekdays') weekdays = configs[i].value || 5;
    }

    var result = scheduleLib.generateSchedule(teachers, classes, rooms, courses, { timeSlots: timeSlots, weekdays: weekdays });
    wx.hideLoading();

    // Save schedules even with partial conflicts
    if (result && result.schedules && result.schedules.length > 0) {
      db.clearSchedules();
      result.schedules.forEach(function(sc) { db.add('schedules', sc); });
    }

    // Save record
    var allConfigs = db.getAll('config') || [];
    var idx = -1;
    for (var j = 0; j < allConfigs.length; j++) { if (allConfigs[j].key === 'schedule') { idx = j; break; } }
    var record = {
      key: 'schedule',
      lastGenerated: new Date().toLocaleString('zh-CN'),
      stats: { total: courses.length, arranged: result ? (result.schedules || []).length : 0, conflicts: result ? (result.conflicts || []).length : 0 }
    };
    if (idx >= 0) allConfigs[idx] = record; else allConfigs.push(record);
    wx.setStorageSync('scheduler_config', allConfigs);

    this.setData({
      isLoading: false,
      scheduleResult: result,
      hasConflicts: result && result.conflicts && result.conflicts.length > 0
    });
    this.loadStatus();
  },

  clearSchedules() {
    var that = this;
    wx.showModal({
      title: '确认清空',
      content: '确定要清空所有排课记录吗？',
      success: function(res) {
        if (res.confirm) {
          db.clearSchedules();
          var allConfigs = db.getAll('config') || [];
          var idx = -1;
          for (var i = 0; i < allConfigs.length; i++) { if (allConfigs[i].key === 'schedule') { idx = i; break; } }
          if (idx >= 0) { allConfigs[idx] = { key: 'schedule', lastGenerated: '', stats: {} }; wx.setStorageSync('scheduler_config', allConfigs); }
          that.loadStatus();
          util.showToast('已清空', 'success');
        }
      }
    });
  },

  goToTimetable() { wx.navigateTo({ url: '/pages/timetable/timetable' }); }
});
