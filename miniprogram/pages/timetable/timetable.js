const db = require('../../utils/db.js');
const util = require('../../utils/util.js');

Page({
  data: {
    // 当前tab: teacher | class | room
    activeTab: 'teacher',
    // 选择器
    teachers: [],
    classes: [],
    rooms: [],
    selectedTeacherId: '',
    selectedClassId: '',
    selectedRoomId: '',
    selectedTeacherName: '',
    selectedClassName: '',
    selectedRoomName: '',
    // 周次选择
    currentWeek: 1,
    maxWeeks: 16,
    // 课表数据
    scheduleGrid: [],
    // 长按编辑
    editingCell: null
  },

  onLoad() {
    this.loadEntities();
    this.loadSchedule();
  },

  onShow() {
    this.loadSchedule();
  },

  loadEntities() {
    const teachers = db.getAll('teachers') || [];
    const classes = db.getAll('classes') || [];
    const rooms = db.getAll('rooms') || [];
    
    // Add display name for picker range-key="name"
    const classesWithNames = classes.map(function(c) {
      return Object.assign({}, c, { name: c.major + c.className });
    });
    const roomsWithNames = rooms.map(function(r) {
      return Object.assign({}, r, { name: r.building + r.roomNumber });
    });
    
    const teacherName = teachers.length > 0 ? teachers[0].name : '';
    const className = classes.length > 0 ? (classes[0].major + classes[0].className) : '';
    const roomName = rooms.length > 0 ? (rooms[0].building + rooms[0].roomNumber) : '';
    
    this.setData({
      teachers,
      classes: classesWithNames,
      rooms: roomsWithNames,
      selectedTeacherId: teachers.length > 0 ? teachers[0].id : '',
      selectedClassId: classes.length > 0 ? classes[0].id : '',
      selectedRoomId: rooms.length > 0 ? rooms[0].id : '',
      selectedTeacherName: teacherName,
      selectedClassName: className,
      selectedRoomName: roomName
    });
  },

  loadSchedule() {
    const configs = db.getAll('config') || [];
    const timeSlots = (configs.find(c => c.key === 'timeSlots') || {}).value || [];
    const enabledWeeks = (configs.find(c => c.key === 'enabledWeeks') || {}).value || [];
    const weekdays = (configs.find(c => c.key === 'weekdays') || {}).value || 5;

    this.setData({ maxWeeks: enabledWeeks.filter(w => w.enabled).length || 16 });

    const { activeTab, selectedTeacherId, selectedClassId, selectedRoomId, currentWeek } = this.data;

    let schedules = [];
    if (activeTab === 'teacher' && selectedTeacherId) {
      schedules = db.getScheduleByTeacher(selectedTeacherId) || [];
    } else if (activeTab === 'class' && selectedClassId) {
      schedules = db.getScheduleByClass(selectedClassId) || [];
    } else if (activeTab === 'room' && selectedRoomId) {
      schedules = db.getScheduleByRoom(selectedRoomId) || [];
    }

    // 按week过滤
    schedules = schedules.filter(sc => !sc.week || sc.week === currentWeek);

    // 构建网格 [slot][day]
    const grid = [];
    for (let s = 0; s < timeSlots.length; s++) {
      const row = [];
      for (let d = 1; d <= weekdays; d++) {
        const match = schedules.find(sc => sc.day === d && sc.slot === s + 1);
        row.push(match || null);
      }
      grid.push(row);
    }
    this.setData({ scheduleGrid: grid });
  },

  // 切换tab
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab });
    this.loadSchedule();
  },

  // 选择变化
  onTeacherChange(e) {
    const teachers = this.data.teachers;
    const idx = e.detail.value;
    this.setData({ selectedTeacherId: teachers[idx].id, selectedTeacherName: teachers[idx].name });
    this.loadSchedule();
  },

  onClassChange(e) {
    const classes = this.data.classes;
    const idx = e.detail.value;
    const className = classes[idx].major + classes[idx].className;
    this.setData({ selectedClassId: classes[idx].id, selectedClassName: className });
    this.loadSchedule();
  },

  onRoomChange(e) {
    const rooms = this.data.rooms;
    const idx = e.detail.value;
    const roomName = rooms[idx].building + rooms[idx].roomNumber;
    this.setData({ selectedRoomId: rooms[idx].id, selectedRoomName: roomName });
    this.loadSchedule();
  },

  // 周次切换
  prevWeek() {
    if (this.data.currentWeek > 1) {
      this.setData({ currentWeek: this.data.currentWeek - 1 });
      this.loadSchedule();
    }
  },

  nextWeek() {
    if (this.data.currentWeek < this.data.maxWeeks) {
      this.setData({ currentWeek: this.data.currentWeek + 1 });
      this.loadSchedule();
    }
  },

  // 长按操作
  onCellLongPress(e) {
    const slot = e.currentTarget.dataset.slot;
    const day = e.currentTarget.dataset.day;
    const schedule = this.data.scheduleGrid[slot][day];
    
    if (!schedule) {
      util.showToast('该时段无课程', 'none');
      return;
    }

    this.setData({ editingCell: { slot, day, schedule } });

    wx.showActionSheet({
      itemList: ['换时间', '换教室'],
      success: (res) => {
        if (res.tapIndex === 0) {
          this.showTimePicker(schedule);
        } else if (res.tapIndex === 1) {
          this.showRoomPicker(schedule);
        }
      },
      complete: () => {
        this.setData({ editingCell: null });
      }
    });
  },

  showTimePicker(schedule) {
    var configs = db.getAll('config') || [];
    var weekdays = 5;
    var timeSlots = [];
    for (var i = 0; i < configs.length; i++) {
      if (configs[i].key === 'weekdays') weekdays = configs[i].value || 5;
      if (configs[i].key === 'timeSlots') timeSlots = configs[i].value || [];
    }
    var days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'].slice(0, weekdays);
    var slotNames = timeSlots.map(function(s) { return s.name; });
    var dayLabels = days.map(function(d) { return '换到' + d; });
    wx.showActionSheet({
      itemList: dayLabels,
      success: function(res) {
        var newDay = res.tapIndex + 1;
        var slotOptions = ['保持原节次'].concat(slotNames);
        wx.showActionSheet({
          itemList: slotOptions,
          success: function(res2) {
            var keepSlot = res2.tapIndex === 0;
            var newSlot = keepSlot ? schedule.slot : res2.tapIndex;
            // Check conflict
            var allSchedules = db.getAll('schedules') || [];
            var conflict = null;
            for (var i = 0; i < allSchedules.length; i++) {
              var sc = allSchedules[i];
              if (sc.id === schedule.id) continue;
              if (sc.day === newDay && sc.slot === newSlot) {
                if (sc.teacherId === schedule.teacherId || sc.roomId === schedule.roomId) {
                  conflict = sc; break;
                }
              }
            }
            if (conflict) {
              util.showToast('该时段已被占用', 'none'); return;
            }
            db.update('schedules', schedule.id, { day: newDay, slot: newSlot });
            this.loadSchedule();
            util.showToast('时间已调整', 'success');
          }.bind(this)
        });
      }.bind(this)
    });
  },

  showRoomPicker(schedule) {
    const rooms = db.getAll('rooms') || [];
    const roomNames = rooms.map(r => r.number || r.location || '未知');

    wx.showActionSheet({
      itemList: roomNames,
      success: (res) => {
        const newRoom = rooms[res.tapIndex];
        // 检查冲突
        const allSchedules = db.getAll('schedules') || [];
        const conflict = allSchedules.find(sc =>
          sc.id !== schedule.id &&
          sc.day === schedule.day &&
          sc.slot === schedule.slot &&
          sc.roomId === newRoom.id
        );
        if (conflict) {
          util.showToast('该教室已被占用', 'none');
          return;
        }
        // 更新
        schedule.roomId = newRoom.id;
        schedule.roomName = newRoom.name;
        db.update('schedules', schedule.id, schedule);
        this.loadSchedule();
        util.showToast('教室已更换', 'success');
      }
    });
  }
});
