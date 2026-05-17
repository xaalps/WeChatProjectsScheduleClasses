Component({
  properties: {
    title: { type: String, value: '' },
    back: { type: Boolean, value: true },
    bgColor: { type: String, value: '#4A6CF7' }
  },
  data: {
    statusBarHeight: 20,
    navBarHeight: 44
  },
  lifetimes: {
    attached: function() {
      var sysInfo = wx.getSystemInfoSync();
      this.setData({
        statusBarHeight: sysInfo.statusBarHeight || 20,
        navBarHeight: 44
      });
    }
  },
  methods: {
    onBack: function() {
      var pages = getCurrentPages();
      if (pages.length > 1) {
        wx.navigateBack();
      } else {
        wx.switchTab({ url: '/pages/index/index' });
      }
    }
  }
});
