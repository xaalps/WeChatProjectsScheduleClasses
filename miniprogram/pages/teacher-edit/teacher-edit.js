const db = require('../../utils/db.js')
const util = require('../../utils/util.js')

const DAYS = ['周一', '周二', '周三', '周四', '周五']

Page({
  data: {
    isEdit: false,
    title: '添加教师',
    form: {
      name: '',
      department: '',
      maxDailyHours: 8,
      maxWeeklyHours: 20
    },
    days: DAYS,
    slots: [],
    gridData: [],
    forbiddenSlots: []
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
    this.setData({ slots: slotNumbers })
    if (options.id) {
      this.setData({ isEdit: true, title: '编辑教师' })
      this.loadTeacher(options.id)
    } else {
      this.buildGrid([])
    }
  },

  loadTeacher(id) {
    var teachers = db.getAll('teachers') || []
    var teacher = null
    for (var i = 0; i < teachers.length; i++) {
      if (teachers[i].id === id) { teacher = teachers[i]; break }
    }
    if (teacher) {
      var forbiddenSlots = teacher.forbiddenSlots || []
      var configs = db.getAll('config') || []
      var timeSlots = []
      for (var i = 0; i < configs.length; i++) {
        if (configs[i].key === 'timeSlots') { timeSlots = configs[i].value || []; break }
      }
      var slotCount = timeSlots.length > 0 ? timeSlots.length : 8
      var slotNumbers = []
      for (var i = 0; i < slotCount; i++) slotNumbers.push(i + 1)
      this.setData({
        slots: slotNumbers,
        form: {
          name: teacher.name || '',
          department: teacher.department || '',
          maxDailyHours: teacher.maxDailyHours || 8,
          maxWeeklyHours: teacher.maxWeeklyHours || 20
        },
        forbiddenSlots: forbiddenSlots
      })
      var that = this
      setTimeout(function() { that.buildGrid(forbiddenSlots) }, 50)
    }
  },

  buildGrid(forbiddenSlots) {
    var slots = this.data.slots
    var gridData = []
    for (var d = 0; d < 5; d++) {
      var row = { dayIndex: d + 1, dayLabel: this.data.days[d], cells: [] }
      for (var s = 0; s < slots.length; s++) {
        var key = (d + 1) + '-' + (s + 1)
        var isForbidden = false
        for (var f = 0; f < forbiddenSlots.length; f++) {
          if (forbiddenSlots[f] === key) { isForbidden = true; break }
        }
        row.cells.push({ day: d + 1, slot: s + 1, key: key, forbidden: isForbidden })
      }
      gridData.push(row)
    }
    this.setData({ gridData: gridData })
  },

  onInputName(e) {
    this.setData({ 'form.name': e.detail.value })
  },

  onInputDepartment(e) {
    this.setData({ 'form.department': e.detail.value })
  },

  onInputMaxDaily(e) {
    this.setData({ 'form.maxDailyHours': Number(e.detail.value) || 0 })
  },

  onInputMaxWeekly(e) {
    this.setData({ 'form.maxWeeklyHours': Number(e.detail.value) || 0 })
  },

  onToggleSlot(e) {
    var day = e.currentTarget.dataset.day
    var slot = e.currentTarget.dataset.slot
    var key = day + '-' + slot
    var forbiddenSlots = this.data.forbiddenSlots.slice()
    var idx = -1
    for (var i = 0; i < forbiddenSlots.length; i++) {
      if (forbiddenSlots[i] === key) { idx = i; break }
    }
    if (idx > -1) {
      forbiddenSlots.splice(idx, 1)
    } else {
      forbiddenSlots.push(key)
    }
    this.setData({ forbiddenSlots: forbiddenSlots })
    this.buildGrid(forbiddenSlots)
  },

  onSave() {
    var form = this.data.form
    var forbiddenSlots = this.data.forbiddenSlots
    var isEdit = this.data.isEdit
    if (!form.name.trim()) {
      util.showToast('请输入教师姓名', 'error')
      return
    }
    if (!form.department.trim()) {
      util.showToast('请输入所属院系', 'error')
      return
    }
    if (form.maxDailyHours <= 0) {
      util.showToast('请输入有效的单日最大课时', 'error')
      return
    }
    if (form.maxWeeklyHours <= 0) {
      util.showToast('请输入有效的周最大课时', 'error')
      return
    }

    var data = {
      name: form.name.trim(),
      department: form.department.trim(),
      maxDailyHours: form.maxDailyHours,
      maxWeeklyHours: form.maxWeeklyHours,
      forbiddenSlots: forbiddenSlots
    }

    if (isEdit) {
      db.update('teachers', this.options.id, data)
      util.showToast('保存成功')
    } else {
      data.id = db.generateId()
      db.add('teachers', data)
      util.showToast('添加成功')
    }

    setTimeout(function() { wx.navigateBack() }, 500)
  }
})