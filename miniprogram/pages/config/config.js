const db = require('../../utils/db.js');
const util = require('../../utils/util.js');
const visitor = require('../../utils/visitor.js');

Component({
  data: {
    // 作息节次
    slots: [
      { id: 1, name: '第1-2节', startTime: '08:00', endTime: '09:40' },
      { id: 2, name: '第3-4节', startTime: '10:00', endTime: '11:40' },
      { id: 3, name: '第5-6节', startTime: '14:00', endTime: '15:40' },
      { id: 4, name: '第7-8节', startTime: '16:00', endTime: '17:40' }
    ],
    editingSlot: null,
    // 学期周次
    semesterWeeks: 16,
    weekOptions: [12, 14, 15, 16, 17, 18, 20],
    weeks: [],
    // 每周上课天数
    weekdays: 5,
    weekdayOptions: [5, 6, 7],
    // 已修改标志
    isModified: false
  },

  lifetimes: {
    attached() {
      this.loadConfig();
    }
  },

  pageLifetimes: {
    show() {
      this.loadConfig();
    }
  },

  methods: {
    loadConfig() {
      var configs = db.getAll('config') || [];
      var timeConfig = null, weekConfig = null, weekdayConfig = null;
      for (var i = 0; i < configs.length; i++) {
        if (configs[i].key === 'timeSlots') timeConfig = configs[i];
        if (configs[i].key === 'enabledWeeks') weekConfig = configs[i];
        if (configs[i].key === 'weekdays') weekdayConfig = configs[i];
      }

      var semesterWeeks = 16;
      var weeks = this._buildWeekGrid(16);

      if (weekConfig && weekConfig.value !== undefined) {
        semesterWeeks = weekConfig.value.totalWeeks || 16;
        weeks = weekConfig.value.weeks || this._buildWeekGrid(semesterWeeks);
      } else if (weekConfig && Array.isArray(weekConfig.value)) {
        weeks = weekConfig.value;
        semesterWeeks = weeks.length;
      }

      this.setData({
        slots: (timeConfig && timeConfig.value) ? timeConfig.value : this.data.slots,
        weeks: weeks,
        semesterWeeks: semesterWeeks,
        weekdays: (weekdayConfig && weekdayConfig.value !== undefined) ? weekdayConfig.value : 5
      });
    },

    _buildWeekGrid(total) {
      var weeks = [];
      for (var i = 1; i <= total; i++) {
        weeks.push({ week: i, enabled: true });
      }
      return weeks;
    },

    onSemesterWeeksChange(e) {
      var options = this.data.weekOptions;
      var newVal = options[e.detail.value];
      var weeks = this._buildWeekGrid(newVal);
      this.setData({
        semesterWeeks: newVal,
        weeks: weeks,
        isModified: true
      });
    },

    // 作息节次操作
    addSlot() {
      var slots = this.data.slots;
      var newId = slots.length > 0 ? slots[slots.length - 1].id + 1 : 1;
      var newSlot = {
        id: newId,
        name: '第' + (newId * 2 - 1) + '-' + (newId * 2) + '节',
        startTime: '18:00',
        endTime: '19:40'
      };
      this.setData({
        slots: slots.concat([newSlot]),
        isModified: true
      });
    },

    deleteSlot(e) {
      var index = e.currentTarget.dataset.index;
      var slots = this.data.slots;
      if (slots.length <= 1) {
        util.showToast('至少保留一个节次', 'none');
        return;
      }
      slots.splice(index, 1);
      this.setData({ slots: slots, isModified: true });
    },

    editSlot(e) {
      this.setData({ editingSlot: e.currentTarget.dataset.index });
    },

    onSlotStartTimeChange(e) {
      var idx = this.data.editingSlot;
      var slots = this.data.slots;
      slots[idx].startTime = e.detail.value;
      this.setData({ slots: slots });
    },

    onSlotEndTimeChange(e) {
      var idx = this.data.editingSlot;
      var slots = this.data.slots;
      slots[idx].endTime = e.detail.value;
      this.setData({ slots: slots });
    },

    finishEditSlot() {
      this.setData({ editingSlot: null, isModified: true });
    },

    // 周次操作
    toggleWeek(e) {
      var idx = e.currentTarget.dataset.index;
      var weeks = this.data.weeks;
      weeks[idx].enabled = !weeks[idx].enabled;
      this.setData({ weeks: weeks, isModified: true });
    },

    // 每周上课天数
    onWeekdayChange(e) {
      var value = this.data.weekdayOptions[e.detail.value];
      this.setData({ weekdays: value, isModified: true });
    },

    // 保存配置
    saveConfig() {
      var self = this;
      var configs = db.getAll('config') || [];

      var saveOrUpdate = function(key, value) {
        var idx = -1;
        for (var i = 0; i < configs.length; i++) {
          if (configs[i].key === key) { idx = i; break; }
        }
        var entry = { key: key, value: value, updatedAt: new Date().toISOString() };
        if (idx >= 0) configs[idx] = entry; else configs.push(entry);
      };

      saveOrUpdate('timeSlots', this.data.slots);
      saveOrUpdate('enabledWeeks', {
        totalWeeks: this.data.semesterWeeks,
        weeks: this.data.weeks
      });
      saveOrUpdate('weekdays', this.data.weekdays);

      wx.setStorageSync('scheduler_config', configs);
      this.setData({ isModified: false });
      util.showToast('配置已保存', 'success');
    }
  }
});