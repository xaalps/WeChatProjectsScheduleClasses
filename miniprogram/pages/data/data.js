const db = require('../../utils/db.js');
const util = require('../../utils/util.js');
const importer = require('../../utils/import.js');
const visitor = require('../../utils/visitor.js');

Component({
  properties: {},

  data: {
    hasPermission: false,
    nickname: '',
    stats: {
      totalCount: 0,
      scheduleTimes: [],
      nickname: '',
      firstVisit: '',
      lastVisit: ''
    },
    importTypes: [],
    exportTypes: []
  },

  lifetimes: {
    attached() {
      this.loadVisitorStats();
      this.loadCounts();
    }
  },

  pageLifetimes: {
    show() {
      this.loadVisitorStats();
      this.loadCounts();
    }
  },

  methods: {
    loadVisitorStats() {
      var summary = visitor.getSummary();
      this.setData({
        hasPermission: summary.permissionGranted,
        nickname: summary.nickname || '',
        stats: summary
      });
    },

    loadCounts() {
      var importTypes = [
        { key: 'teachers', label: '教师', count: (db.getAll('teachers') || []).length },
        { key: 'classes', label: '班级', count: (db.getAll('classes') || []).length },
        { key: 'rooms', label: '教室', count: (db.getAll('rooms') || []).length },
        { key: 'courses', label: '课程', count: (db.getAll('courses') || []).length }
      ];
      var exportTypes = importTypes;
      this.setData({ importTypes: importTypes, exportTypes: exportTypes });
    },

    onNicknameInput(e) {
      this.setData({ nickname: e.detail.value });
    },

    onAccept() {
      var nickname = this.data.nickname.trim();
      visitor.grantPermission(nickname || '访客');
      this.loadVisitorStats();
      util.showToast('感谢您的支持', 'success');
    },

    onDecline() {
      // 只设置匿名访客，不记录数据
      visitor.grantPermission('匿名访客');
      this.loadVisitorStats();
      util.showToast('已跳过，数据不会记录', 'none');
    },

    goToConfig() {
      wx.navigateTo({ url: '/pages/config/config' });
    },

    // --- 导入模板 ---
    onImportTemplate(e) {
      var type = e.currentTarget.dataset.type;
      var template = importer.generateTemplate(type);
      if (!template) {
        util.showToast('暂不支持此类型', 'none');
        return;
      }
      var labels = { teachers: '教师', classes: '班级', rooms: '教室', courses: '课程' };
      var fileName = labels[type] + '_模板.csv';
      this._downloadFile(template, fileName, 'csv');
    },

    // --- 导入数据 ---
    onImportData(e) {
      var self = this;
      var type = e.currentTarget.dataset.type;
      var labels = { teachers: '教师', classes: '班级', rooms: '教室', courses: '课程' };
      wx.chooseMessageFile({
        count: 1,
        type: 'file',
        extension: ['csv', 'json'],
        success: function(res) {
          var file = res.tempFiles[0];
          var fs = wx.getFileSystemManager();
          fs.readFile({
            filePath: file.path,
            encoding: 'utf8',
            success: function(readRes) {
              var content = readRes.data;
              var result;
              if (file.name.endsWith('.json')) {
                try {
                  var jsonData = JSON.parse(content);
                  result = importer.importData(type, jsonData, 'merge');
                } catch(e) {
                  util.showToast('JSON 格式错误', 'none');
                  return;
                }
              } else {
                result = importer.importFromCsv(type, content);
              }
              if (result.success) {
                util.showToast('成功导入 ' + result.count + ' 条', 'success');
                self.loadCounts();
              } else {
                util.showToast(result.message, 'none');
              }
            },
            fail: function() {
              util.showToast('读取文件失败', 'none');
            }
          });
        }
      });
    },

    // --- 导出 JSON ---
    onExportJson(e) {
      var type = e.currentTarget.dataset.type;
      var data = importer.exportAsJson(type);
      if (!data || data.length === 0) {
        util.showToast('暂无数据', 'none');
        return;
      }
      var labels = { teachers: '教师', classes: '班级', rooms: '教室', courses: '课程' };
      var fileName = labels[type] + '_数据_' + this._fmtDate() + '.json';
      var jsonStr = JSON.stringify(data, null, 2);
      this._downloadFile(jsonStr, fileName, 'json');
    },

    // --- 导出 CSV ---
    onExportCsv(e) {
      var type = e.currentTarget.dataset.type;
      var csv = importer.exportAsCsv(type);
      if (!csv) {
        util.showToast('暂不支持此类型', 'none');
        return;
      }
      var labels = { teachers: '教师', classes: '班级', rooms: '教室', courses: '课程' };
      var fileName = labels[type] + '_数据_' + this._fmtDate() + '.csv';
      this._downloadFile(csv, fileName, 'csv');
    },

    _fmtDate() {
      var d = new Date();
      return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('');
    },

    _downloadFile(content, fileName, fileType) {
      var self = this;
      var fs = wx.getFileSystemManager();
      var filePath = wx.env.USER_DATA_PATH + '/' + fileName;
      fs.writeFile({
        filePath: filePath,
        data: content,
        encoding: 'utf8',
        success: function() {
          fs.openDocument({
            filePath: filePath,
            fileType: fileType === 'csv' ? 'csv' : 'json',
            success: function() {
              util.showToast('已生成 ' + fileName, 'success');
            }
          });
        },
        fail: function(err) {
          console.error('文件写入失败', err);
          util.showToast('生成文件失败', 'none');
        }
      });
    }
  }
});