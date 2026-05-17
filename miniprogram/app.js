// app.js
var db = require('./utils/db.js');

App({
  globalData: {
    config: null
  },

  onLaunch: function() {
    this.initConfig();
  },

  initConfig: function() {
    var configs = db.getAll('config') || [];
    var timeConfig = null;
    var weekConfig = null;
    var weekdayConfig = null;
    for (var i = 0; i < configs.length; i++) {
      if (configs[i].key === 'timeSlots') timeConfig = configs[i];
      if (configs[i].key === 'enabledWeeks') weekConfig = configs[i];
      if (configs[i].key === 'weekdays') weekdayConfig = configs[i];
    }

    var timeSlots = (timeConfig && timeConfig.value) || [];
    var enabledWeeks = (weekConfig && weekConfig.value) || [];
    var weekdays = (weekdayConfig && weekdayConfig.value) || 5;

    // If no time slots configured, create defaults
    if (!timeSlots.length) {
      timeSlots = [
        { id: 1, name: '第1-2节', startTime: '08:00', endTime: '09:40' },
        { id: 2, name: '第3-4节', startTime: '10:00', endTime: '11:40' },
        { id: 3, name: '第5-6节', startTime: '14:00', endTime: '15:40' },
        { id: 4, name: '第7-8节', startTime: '16:00', endTime: '17:40' },
        { id: 5, name: '第9-10节', startTime: '19:00', endTime: '20:40' }
      ];
      configs.push({ key: 'timeSlots', value: timeSlots });
    }

    if (!enabledWeeks.length) {
      for (var i = 0; i < 16; i++) {
        enabledWeeks.push({ week: i + 1, enabled: true });
      }
      configs.push({ key: 'enabledWeeks', value: enabledWeeks });
    }

    if (!weekdayConfig) {
      configs.push({ key: 'weekdays', value: 5 });
    }

    // Save back if we added defaults
    if (!timeConfig || !weekConfig || !weekdayConfig) {
      wx.setStorageSync('scheduler_config', configs);
    }

    this.globalData.config = {
      timeSlots: timeSlots,
      enabledWeeks: enabledWeeks,
      weekdays: weekdays
    };
  }
});
