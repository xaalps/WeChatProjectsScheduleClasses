const db = require('../../utils/db.js');
const util = require('../../utils/util.js');

Page({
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
    weeks: Array.from({ length: 16 }, (_, i) => ({
      week: i + 1,
      enabled: true
    })),
    // 每周上课天数
    weekdays: 5,
    weekdayOptions: [5, 6, 7],
    // 已修改标志
    isModified: false
  },

  onLoad() {
    this.loadConfig();
  },

  loadConfig() {
    const configs = db.getAll('config') || [];
    const timeConfig = configs.find(c => c.key === 'timeSlots');
    const weekConfig = configs.find(c => c.key === 'enabledWeeks');
    const weekdayConfig = configs.find(c => c.key === 'weekdays');

    if (timeConfig && timeConfig.value) {
      this.setData({ slots: timeConfig.value });
    }

    if (weekConfig && weekConfig.value) {
      this.setData({ weeks: weekConfig.value });
    } else {
      // 默认全开
      const weeks = Array.from({ length: 16 }, (_, i) => ({
        week: i + 1,
        enabled: true
      }));
      this.setData({ weeks });
    }

    if (weekdayConfig && weekdayConfig.value !== undefined) {
      this.setData({ weekdays: weekdayConfig.value });
    }
  },

  // 作息节次操作
  addSlot() {
    const slots = this.data.slots;
    const newId = slots.length > 0 ? slots[slots.length - 1].id + 1 : 1;
    const newSlot = {
      id: newId,
      name: `第${newId * 2 - 1}-${newId * 2}节`,
      startTime: '18:00',
      endTime: '19:40'
    };
    this.setData({
      slots: [...slots, newSlot],
      isModified: true
    });
  },

  deleteSlot(e) {
    const index = e.currentTarget.dataset.index;
    const slots = this.data.slots;
    if (slots.length <= 1) {
      util.showToast('至少保留一个节次', 'none');
      return;
    }
    slots.splice(index, 1);
    this.setData({ slots, isModified: true });
  },

  editSlot(e) {
    const index = e.currentTarget.dataset.index;
    this.setData({ editingSlot: index });
  },

  onSlotStartTimeChange(e) {
    const index = this.data.editingSlot;
    const slots = this.data.slots;
    slots[index].startTime = e.detail.value;
    this.setData({ slots });
  },

  onSlotEndTimeChange(e) {
    const index = this.data.editingSlot;
    const slots = this.data.slots;
    slots[index].endTime = e.detail.value;
    this.setData({ slots });
  },

  finishEditSlot() {
    this.setData({ editingSlot: null, isModified: true });
  },

  // 周次操作
  toggleWeek(e) {
    const index = e.currentTarget.dataset.index;
    const weeks = this.data.weeks;
    weeks[index].enabled = !weeks[index].enabled;
    this.setData({ weeks, isModified: true });
  },

  // 每周上课天数
  onWeekdayChange(e) {
    const value = this.data.weekdayOptions[e.detail.value];
    this.setData({ weekdays: value, isModified: true });
  },

  // 保存配置
  saveConfig() {
    // 更新/创建作息节次配置
    const configs = db.getAll('config') || [];
    let timeConfigIdx = configs.findIndex(c => c.key === 'timeSlots');
    const timeConfig = {
      key: 'timeSlots',
      value: this.data.slots,
      updatedAt: new Date().toISOString()
    };
    if (timeConfigIdx >= 0) {
      configs[timeConfigIdx] = timeConfig;
    } else {
      configs.push(timeConfig);
    }

    let weekConfigIdx = configs.findIndex(c => c.key === 'enabledWeeks');
    const weekConfig = {
      key: 'enabledWeeks',
      value: this.data.weeks,
      updatedAt: new Date().toISOString()
    };
    if (weekConfigIdx >= 0) {
      configs[weekConfigIdx] = weekConfig;
    } else {
      configs.push(weekConfig);
    }

    let weekdayConfigIdx = configs.findIndex(c => c.key === 'weekdays');
    const weekdayConfig = {
      key: 'weekdays',
      value: this.data.weekdays,
      updatedAt: new Date().toISOString()
    };
    if (weekdayConfigIdx >= 0) {
      configs[weekdayConfigIdx] = weekdayConfig;
    } else {
      configs.push(weekdayConfig);
    }

    // 保存到本地存储 (通过 db.js 统一 key)
    wx.setStorageSync('scheduler_config', configs);

    this.setData({ isModified: false });
    util.showToast('配置已保存', 'success');
  }
});