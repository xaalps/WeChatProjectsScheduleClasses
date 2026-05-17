const db = require('../../utils/db.js');
const util = require('../../utils/util.js');
const scheduleLib = require('../../utils/schedule.js');

Component({
  data: {
    isLoading: false,
    canSchedule: false,
    scheduleResult: null,
    hasConflicts: false,
    previewGrid: [],
    stats: { totalCourses: 0, arranged: 0 },
    slotLabels: [],
    weekdays: 5,
    hasTimeSlots: false,
    // 新增：冲突检测报告
    conflictReports: [],
    preCheckErrors: [],
    showConflictPanel: false
  },

  lifetimes: {
    attached() { this.loadStatus(); },
    show() { this.loadStatus(); }
  },

  methods: {
    loadStatus() {
      var teachers = db.getAll('teachers') || [];
      var classes = db.getAll('classes') || [];
      var rooms = db.getAll('rooms') || [];
      var courses = db.getAll('courses') || [];
      var schedules = db.getAll('schedules') || [];
      var configs = db.getAll('config') || [];
      var timeSlots = [];
      var weekdays = 5;
      for (var i = 0; i < configs.length; i++) {
        if (configs[i].key === 'timeSlots') timeSlots = configs[i].value || [];
        if (configs[i].key === 'weekdays') weekdays = (configs[i].value !== undefined) ? configs[i].value : 5;
      }

      this.setData({
        canSchedule: (teachers.length > 0 && classes.length > 0 && rooms.length > 0 && courses.length > 0 && timeSlots.length > 0),
        stats: { totalCourses: courses.length, arranged: schedules.length },
        slotLabels: timeSlots.map(function(s) { return s.name || s.label || ''; }),
        weekdays: weekdays,
        hasTimeSlots: timeSlots.length > 0
      });

      // 实时冲突预检测
      this._runConflictDetection(teachers, classes, rooms, courses, { timeSlots: timeSlots, weekdays: weekdays });

      this.loadPreview();
    },

    // 冲突预检测
    _runConflictDetection(teachers, classes, rooms, courses, config) {
      var reports = scheduleLib.detectConflicts(teachers, classes, rooms, config);
      this.setData({ conflictReports: reports.reports || [] });
    },

    // 预验证（排课前）
    _preValidate(teachers, classes, rooms, courses, config) {
      var result = scheduleLib.preValidate(teachers, classes, rooms, courses, config);
      this.setData({ preCheckErrors: result.errors || [] });
      return result.canProceed;
    },

    loadPreview() {
      var schedules = db.getAll('schedules') || [];
      var configs = db.getAll('config') || [];
      var timeSlots = [];
      var weekdays = 5;
      for (var i = 0; i < configs.length; i++) {
        if (configs[i].key === 'timeSlots') timeSlots = configs[i].value || [];
        if (configs[i].key === 'weekdays') weekdays = (configs[i].value !== undefined) ? configs[i].value : 5;
      }

      if (schedules.length === 0 || timeSlots.length === 0) {
        this.setData({ previewGrid: [] });
        return;
      }

      var grid = [];
      for (var s = 0; s < timeSlots.length; s++) {
        var row = [];
        for (var d = 1; d <= weekdays; d++) {
          var match = null;
          for (var i = 0; i < schedules.length; i++) {
            if (schedules[i].day === d && schedules[i].slot === s + 1) { match = schedules[i]; break; }
          }
          var cell = match ? {
            courseName: match.courseName || '',
            roomName: match.roomName || '',
            className: match.className || '',
            teacherName: match.teacherName || ''
          } : null;
          row.push(cell);
        }
        var slotObj = timeSlots[s] || {};
        grid.push({ cells: row, slotLabel: slotObj.name || slotObj.label || ('第' + (s + 1) + '节'), _idx: s });
      }
      this.setData({ previewGrid: grid });
    },

    checkPrerequisites() {
      var teachers = db.getAll('teachers') || [];
      var classes = db.getAll('classes') || [];
      var rooms = db.getAll('rooms') || [];
      var courses = db.getAll('courses') || [];
      var configs = db.getAll('config') || [];
      var timeSlots = null;
      for (var i = 0; i < configs.length; i++) {
        if (configs[i].key === 'timeSlots') { timeSlots = configs[i]; break; }
      }
      var missing = [];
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
      var self = this;
      if (!this.checkPrerequisites()) return;

      var teachers = db.getAll('teachers') || [];
      var classes = db.getAll('classes') || [];
      var rooms = db.getAll('rooms') || [];
      var courses = db.getAll('courses') || [];
      var configs = db.getAll('config') || [];
      var timeSlots = [];
      var weekdays = 5;
      for (var i = 0; i < configs.length; i++) {
        if (configs[i].key === 'timeSlots') timeSlots = configs[i].value || [];
        if (configs[i].key === 'weekdays') weekdays = (configs[i].value !== undefined) ? configs[i].value : 5;
      }

      var config = { timeSlots: timeSlots, weekdays: weekdays };

      // 预验证
      var preCheck = scheduleLib.preValidate(teachers, classes, rooms, courses, config);
      if (!preCheck.canProceed) {
        self.setData({ preCheckErrors: preCheck.errors });
        wx.showModal({
          title: '配置校验未通过',
          content: preCheck.errors.slice(0, 3).map(function(e) { return '• ' + (e.courseName || e.reason); }).join('\n') + (preCheck.errors.length > 3 ? '\n...等' + preCheck.errors.length + '项' : ''),
          showCancel: false
        });
        return;
      }

      // 先运行冲突检测
      var conflictReport = scheduleLib.detectConflicts(teachers, classes, rooms, courses, config);
      if (conflictReport.hasErrors) {
        var errMsgs = conflictReport.reports.filter(function(r) { return r.type === 'error'; }).map(function(r) { return '• ' + r.message; }).join('\n');
        wx.showModal({
          title: '检测到配置错误',
          content: errMsgs,
          confirmText: '继续排课（可能失败）',
          cancelText: '取消',
          success: function(res) {
            if (!res.confirm) return;
            self._doSchedule(teachers, classes, rooms, courses, config, conflictReport.reports);
          }
        });
        return;
      }
      if (conflictReport.hasWarnings) {
        var warnMsgs = conflictReport.reports.filter(function(r) { return r.type === 'warning'; }).map(function(r) { return '• ' + r.message; }).join('\n');
        wx.showModal({
          title: '配置提示（可继续）',
          content: warnMsgs,
          confirmText: '开始排课',
          cancelText: '取消',
          success: function(res) {
            if (!res.confirm) return;
            self._doSchedule(teachers, classes, rooms, courses, config, conflictReport.reports);
          }
        });
        return;
      }

      self._doSchedule(teachers, classes, rooms, courses, config, conflictReport.reports);
    },

    _doSchedule(teachers, classes, rooms, courses, config, conflictReports) {
      var self = this;
      self.setData({ isLoading: true, scheduleResult: null, conflictReports: conflictReports || [] });
      wx.showLoading({ title: '正在排课...' });

      setTimeout(function() {
        var result = scheduleLib.generateSchedule(teachers, classes, rooms, courses, config);
        wx.hideLoading();

        if (result && result.schedules && result.schedules.length > 0) {
          db.clearSchedules();
          result.schedules.forEach(function(sc) { db.add('schedules', sc); });
        }

        // 更新排课记录
        var allConfigs = db.getAll('config') || [];
        var idx = -1;
        for (var j = 0; j < allConfigs.length; j++) { if (allConfigs[j].key === 'schedule') { idx = j; break; } }
        var record = {
          key: 'schedule',
          lastGenerated: new Date().toLocaleString('zh-CN'),
          stats: {
            total: courses.length,
            arranged: result ? (result.schedules || []).length : 0,
            conflicts: result ? (result.conflicts || []).length : 0
          }
        };
        if (idx >= 0) allConfigs[idx] = record; else allConfigs.push(record);
        wx.setStorageSync('scheduler_config', allConfigs);

        self.setData({
          isLoading: false,
          scheduleResult: result,
          hasConflicts: result && result.conflicts && result.conflicts.length > 0,
          showConflictPanel: result && result.conflicts && result.conflicts.length > 0
        });
        self.loadStatus();

        if (result && result.success) {
          util.showToast('排课成功', 'success');
        } else if (result && result.conflicts && result.conflicts.length > 0) {
          util.showToast('部分课程冲突，请查看详情', 'none');
        }
      }, 100);
    },

    clearSchedules() {
      var self = this;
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
            self.setData({ showConflictPanel: false, scheduleResult: null, hasConflicts: false });
            self.loadStatus();
            util.showToast('已清空', 'success');
          }
        }
      });
    },

    toggleConflictPanel() {
      this.setData({ showConflictPanel: !this.data.showConflictPanel });
    },

    goToTimetable() { wx.navigateTo({ url: '/pages/timetable/timetable' }); }
  }
});