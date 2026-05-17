const db = require('../../utils/db.js');
const util = require('../../utils/util.js');

Page({
  data: {
    // 导出类型
    exportTypes: [
      { key: 'teacher', label: '教师课表' },
      { key: 'class', label: '班级课表' },
      { key: 'room', label: '教室课表' },
      { key: 'all', label: '全校总课表' }
    ],
    selectedType: 'all',
    selectedTypeLabel: '全校总课表',
    // 选择器数据
    teachers: [],
    classes: [],
    rooms: [],
    selectedTeacherId: '',
    selectedClassId: '',
    selectedRoomId: '',
    selectedTeacherName: '',
    selectedClassName: '',
    selectedRoomName: '',
    // 周次范围
    weekStart: 1,
    weekEnd: 16,
    // 预览数据
    previewData: [],
    previewHeaders: [],
    // 状态
    isExporting: false
  },

  onLoad() {
    this.loadEntities();
    this.updatePreview();
  },

  loadEntities() {
    const teachers = db.getAll('teachers') || [];
    const classes = db.getAll('classes') || [];
    const rooms = db.getAll('rooms') || [];
    this.setData({
      teachers,
      classes,
      rooms,
      selectedTeacherId: teachers.length > 0 ? teachers[0].id : '',
      selectedClassId: classes.length > 0 ? classes[0].id : '',
      selectedRoomId: rooms.length > 0 ? rooms[0].id : '',
      selectedTeacherName: teachers.length > 0 ? teachers[0].name : '',
      selectedClassName: classes.length > 0 ? classes[0].name : '',
      selectedRoomName: rooms.length > 0 ? rooms[0].name : ''
    });
  },

  // 导出类型变化
  onTypeChange(e) {
    const type = this.data.exportTypes[e.detail.value].key;
    const label = this.data.exportTypes[e.detail.value].label;
    this.setData({ selectedType: type, selectedTypeLabel: label });
    this.updatePreview();
  },

  // 选择器变化
  onTeacherChange(e) {
    const teachers = this.data.teachers;
    const idx = e.detail.value;
    this.setData({ selectedTeacherId: teachers[idx].id, selectedTeacherName: teachers[idx].name });
    this.updatePreview();
  },

  onClassChange(e) {
    const classes = this.data.classes;
    const idx = e.detail.value;
    this.setData({ selectedClassId: classes[idx].id, selectedClassName: classes[idx].name });
    this.updatePreview();
  },

  onRoomChange(e) {
    const rooms = this.data.rooms;
    const idx = e.detail.value;
    this.setData({ selectedRoomId: rooms[idx].id, selectedRoomName: rooms[idx].name });
    this.updatePreview();
  },

  // 周次范围变化
  onWeekStartChange(e) {
    this.setData({ weekStart: e.detail.value });
    this.updatePreview();
  },

  onWeekEndChange(e) {
    this.setData({ weekEnd: e.detail.value });
    this.updatePreview();
  },

  // 更新预览
  updatePreview() {
    const { selectedType, selectedTeacherId, selectedClassId, selectedRoomId, weekStart, weekEnd } = this.data;
    const schedules = db.getAll('schedules') || [];
    const configs = db.getAll('config') || [];
    const timeSlots = (configs.find(c => c.key === 'timeSlots') || {}).value || [];
    const weekdays = (configs.find(c => c.key === 'weekdays') || {}).value || 5;

    // 过滤周次
    let filtered = schedules.filter(sc => {
      const week = sc.week || 1;
      return week >= weekStart && week <= weekEnd;
    });

    // 按类型过滤
    if (selectedType === 'teacher' && selectedTeacherId) {
      filtered = filtered.filter(sc => sc.teacherId === selectedTeacherId);
    } else if (selectedType === 'class' && selectedClassId) {
      filtered = filtered.filter(sc => sc.classId === selectedClassId);
    } else if (selectedType === 'room' && selectedRoomId) {
      filtered = filtered.filter(sc => sc.roomId === selectedRoomId);
    }

    // 生成预览数据
    const previewData = filtered.slice(0, 10).map(sc => ({
      week: sc.week || 1,
      day: util.getDayLabel(sc.day),
      slot: util.getSlotLabel(sc.slot),
      courseName: sc.courseName || '',
      teacherName: sc.teacherName || '',
      className: sc.className || '',
      roomName: sc.roomName || ''
    }));

    this.setData({
      previewData,
      previewHeaders: ['周次', '星期', '节次', '课程', '教师', '班级', '教室']
    });
  },

  // 生成CSV内容
  generateCSV() {
    const { selectedType, selectedTeacherId, selectedClassId, selectedRoomId, weekStart, weekEnd } = this.data;
    const schedules = db.getAll('schedules') || [];
    const configs = db.getAll('config') || [];
    const timeSlots = (configs.find(c => c.key === 'timeSlots') || {}).value || [];

    // 过滤
    let filtered = schedules.filter(sc => {
      const week = sc.week || 1;
      return week >= weekStart && week <= weekEnd;
    });

    if (selectedType === 'teacher' && selectedTeacherId) {
      filtered = filtered.filter(sc => sc.teacherId === selectedTeacherId);
    } else if (selectedType === 'class' && selectedClassId) {
      filtered = filtered.filter(sc => sc.classId === selectedClassId);
    } else if (selectedType === 'room' && selectedRoomId) {
      filtered = filtered.filter(sc => sc.roomId === selectedRoomId);
    }

    // 排序
    filtered.sort((a, b) => {
      if (a.week !== b.week) return (a.week || 1) - (b.week || 1);
      if (a.day !== b.day) return a.day - b.day;
      return a.slot - b.slot;
    });

    // 构建CSV
    const headers = ['周次', '星期', '节次', '课程名称', '授课教师', '班级', '教室'];
    const rows = filtered.map(sc => [
      sc.week || 1,
      util.getDayLabel(sc.day),
      util.getSlotLabel(sc.slot),
      sc.courseName || '',
      sc.teacherName || '',
      sc.className || '',
      sc.roomName || ''
    ]);

    // 转义CSV字段
    const escapeField = (field) => {
      const str = String(field);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return '"' + str.replace(/"/g, '""') + '"';
      }
      return str;
    };

    const csvLines = [
      headers.map(escapeField).join(','),
      ...rows.map(row => row.map(escapeField).join(','))
    ];

    return csvLines.join('\r\n');
  },

  // 导出
  async exportData() {
    const { selectedType } = this.data;
    const schedules = db.getAll('schedules') || [];

    if (schedules.length === 0) {
      util.showToast('暂无课表数据', 'none');
      return;
    }

    this.setData({ isExporting: true });

    try {
      const csvContent = this.generateCSV();
      const typeLabels = {
        teacher: '教师课表',
        class: '班级课表',
        room: '教室课表',
        all: '全校总课表'
      };

      const fileName = `${typeLabels[selectedType]}_${this.data.weekStart}-${this.data.weekEnd}周.csv`;
      const filePath = `${wx.env.USER_DATA_PATH}/${fileName}`;

      // 写入文件
      const fs = wx.getFileSystemManager();
      await new Promise((resolve, reject) => {
        fs.writeFile({
          filePath,
          data: csvContent,
          encoding: 'utf8',
          success: resolve,
          fail: reject
        });
      });

      this.setData({ isExporting: false });

      // 选择操作：打开或分享
      wx.showActionSheet({
        itemList: ['在微信中打开', '发送给朋友'],
        success: (res) => {
          if (res.tapIndex === 0) {
            fs.openDocument({
              filePath,
              fileType: 'csv',
              success: () => {
                util.showToast('文件已打开', 'success');
              }
            });
          } else if (res.tapIndex === 1) {
            wx.showShareMenu({
              withShareTicket: true
            });
            wx.shareFileMessage({
              filePath,
              success: () => {
                util.showToast('已分享', 'success');
              },
              fail: (err) => {
                console.error('分享失败:', err);
                // 降级为打开文件
                fs.openDocument({
                  filePath,
                  fileType: 'csv',
                  success: () => {
                    util.showToast('文件已打开', 'success');
                  }
                });
              }
            });
          }
        }
      });

    } catch (err) {
      console.error('导出失败:', err);
      this.setData({ isExporting: false });
      util.showToast('导出失败，请重试', 'none');
    }
  }
});