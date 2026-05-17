const db = require('../../utils/db.js')
const util = require('../../utils/util.js')

const DAYS = ['周一', '周二', '周三', '周四', '周五']
const ROOM_TYPES = ['普通教室', '多媒体教室', '实验室']
const COURSE_TYPES = ['普通', '多媒体', '实验室']

Page({
  data: {
    isEdit: false,
    title: '添加教室',
    roomTypes: ROOM_TYPES,
    typeIndex: 0,
    courseTypes: COURSE_TYPES,
    slotNumbers: [1, 2, 3, 4, 5, 6, 7, 8],
    form: {
      number: '',
      location: '',
      capacity: 60,
      type: '普通教室',
      suitCourseTypes: ['普通']
    },
    gridData: [],
    lockedSlots: []
  },

  onLoad(options) {
    this.options = options
    var configs = db.getAll('config') || []
    var timeSlots = []
    for (var i = 0; i < configs.length; i++) {
      if (configs[i].key === 'timeSlots') { timeSlots = configs[i].value || []; break }
    }
    var slotCount = timeSlots.length > 0 ? timeSlots.length : 8
    var slotNumbers = []
    for (var i = 0; i < slotCount; i++) slotNumbers.push(i + 1)
    this.setData({ slotNumbers: slotNumbers })
    if (options.id) {
      this.setData({ isEdit: true, title: '编辑教室' })
      this.loadRoom(options.id)
    } else {
      this.buildGrid([])
    }
  },

  loadRoom(id) {
    var rooms = db.getAll('rooms') || []
    var room = null
    for (var i = 0; i < rooms.length; i++) {
      if (rooms[i].id === id) { room = rooms[i]; break }
    }
    if (room) {
      var lockedSlots = room.lockedSlots || []
      var configs = db.getAll('config') || []
      var timeSlots = []
      for (var i = 0; i < configs.length; i++) {
        if (configs[i].key === 'timeSlots') { timeSlots = configs[i].value || []; break }
      }
      var slotCount = timeSlots.length > 0 ? timeSlots.length : 8
      var slotNumbers = []
      for (var i = 0; i < slotCount; i++) slotNumbers.push(i + 1)
      var typeIndex = ROOM_TYPES.indexOf(room.type)
      this.setData({
        slotNumbers: slotNumbers,
        typeIndex: typeIndex > -1 ? typeIndex : 0,
        form: {
          number: room.number || '',
          location: room.location || '',
          capacity: room.capacity || 60,
          type: room.type || '普通教室',
          suitCourseTypes: room.suitCourseTypes || ['普通']
        },
        lockedSlots: lockedSlots
      })
      var that = this
      setTimeout(function() { that.buildGrid(lockedSlots) }, 50)
    }
  },

  buildGrid(lockedSlots) {
    var slotCount = this.data.slotNumbers.length
    var gridData = []
    for (var d = 0; d < 5; d++) {
      var row = { dayIndex: d + 1, dayLabel: DAYS[d], cells: [] }
      for (var s = 0; s < slotCount; s++) {
        var key = (d + 1) + '-' + (s + 1)
        var isLocked = false
        for (var f = 0; f < lockedSlots.length; f++) {
          if (lockedSlots[f] === key) { isLocked = true; break }
        }
        row.cells.push({ day: d + 1, slot: s + 1, key: key, locked: isLocked })
      }
      gridData.push(row)
    }
    this.setData({ gridData: gridData })
  },

  onInputNumber(e) { this.setData({ 'form.number': e.detail.value }) },
  onInputLocation(e) { this.setData({ 'form.location': e.detail.value }) },
  onInputCapacity(e) { this.setData({ 'form.capacity': Number(e.detail.value) || 0 }) },

  onTypeChange(e) {
    var typeIndex = Number(e.detail.value)
    this.setData({ typeIndex: typeIndex, 'form.type': ROOM_TYPES[typeIndex] })
  },

  onToggleCourseType(e) {
    var type = e.currentTarget.dataset.type
    if (!type) return
    var arr = (this.data.form.suitCourseTypes || []).slice()
    var idx = arr.indexOf(type)
    if (idx > -1) { arr.splice(idx, 1) } else { arr.push(type) }
    this.setData({ 'form.suitCourseTypes': arr })
  },

  onToggleSlot(e) {
    var day = e.currentTarget.dataset.day
    var slot = e.currentTarget.dataset.slot
    var key = day + '-' + slot
    var lockedSlots = this.data.lockedSlots.slice()
    var idx = -1
    for (var i = 0; i < lockedSlots.length; i++) {
      if (lockedSlots[i] === key) { idx = i; break }
    }
    if (idx > -1) { lockedSlots.splice(idx, 1) } else { lockedSlots.push(key) }
    this.setData({ lockedSlots: lockedSlots })
    this.buildGrid(lockedSlots)
  },

  onSave() {
    var form = this.data.form
    if (!form.number.trim()) { util.showToast('请输入教室编号', 'error'); return }
    if (!form.location.trim()) { util.showToast('请输入位置', 'error'); return }
    if (form.capacity <= 0) { util.showToast('请输入有效的容纳人数', 'error'); return }
    var data = {
      number: form.number.trim(),
      location: form.location.trim(),
      capacity: form.capacity,
      type: form.type,
      suitCourseTypes: this.data.form.suitCourseTypes,
      lockedSlots: this.data.lockedSlots
    }
    if (this.data.isEdit) {
      db.update('rooms', this.options.id, data)
      util.showToast('保存成功')
    } else {
      data.id = db.generateId()
      db.add('rooms', data)
      util.showToast('添加成功')
    }
    setTimeout(function() { wx.navigateBack() }, 500)
  }
})