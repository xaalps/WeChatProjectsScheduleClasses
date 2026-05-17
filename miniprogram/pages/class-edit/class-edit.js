const db = require('../../utils/db.js')
const util = require('../../utils/util.js')

const DAYS = ['周一', '周二', '周三', '周四', '周五']
const GRADES = ['2021', '2022', '2023', '2024', '2025', '2026']

Page({
  data: {
    isEdit: false,
    title: '添加班级',
    grades: GRADES,
    gradeIndex: 0,
    slotNumbers: [1, 2, 3, 4, 5, 6, 7, 8],
    form: {
      grade: '2021',
      major: '',
      className: '',
      studentCount: 40
    },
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
    this.setData({ slotNumbers: slotNumbers })
    if (options.id) {
      this.setData({ isEdit: true, title: '编辑班级' })
      this.loadClass(options.id)
    } else {
      this.buildGrid([])
    }
  },

  loadClass(id) {
    var classes = db.getAll('classes') || []
    var cls = null
    for (var i = 0; i < classes.length; i++) {
      if (classes[i].id === id) { cls = classes[i]; break }
    }
    if (cls) {
      var forbiddenSlots = cls.forbiddenSlots || []
      var configs = db.getAll('config') || []
      var timeSlots = []
      for (var i = 0; i < configs.length; i++) {
        if (configs[i].key === 'timeSlots') { timeSlots = configs[i].value || []; break }
      }
      var slotCount = timeSlots.length > 0 ? timeSlots.length : 8
      var slotNumbers = []
      for (var i = 0; i < slotCount; i++) slotNumbers.push(i + 1)
      var gradeIndex = GRADES.indexOf(cls.grade)
      this.setData({
        slotNumbers: slotNumbers,
        gradeIndex: gradeIndex > -1 ? gradeIndex : 0,
        form: {
          grade: cls.grade || '2021',
          major: cls.major || '',
          className: cls.className || '',
          studentCount: cls.studentCount || 40
        },
        forbiddenSlots: forbiddenSlots
      })
      var that = this
      setTimeout(function() { that.buildGrid(forbiddenSlots) }, 50)
    }
  },

  buildGrid(forbiddenSlots) {
    var slotCount = this.data.slotNumbers.length
    var gridData = []
    for (var d = 0; d < 5; d++) {
      var row = { dayIndex: d + 1, dayLabel: DAYS[d], cells: [] }
      for (var s = 0; s < slotCount; s++) {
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

  onGradeChange(e) {
    var gradeIndex = Number(e.detail.value)
    this.setData({
      gradeIndex: gradeIndex,
      'form.grade': GRADES[gradeIndex]
    })
  },

  onInputMajor(e) {
    this.setData({ 'form.major': e.detail.value })
  },

  onInputClassName(e) {
    this.setData({ 'form.className': e.detail.value })
  },

  onInputStudentCount(e) {
    this.setData({ 'form.studentCount': Number(e.detail.value) || 0 })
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
    if (!form.major.trim()) {
      util.showToast('请输入专业', 'error')
      return
    }
    if (!form.className.trim()) {
      util.showToast('请输入班级名称', 'error')
      return
    }
    if (form.studentCount <= 0) {
      util.showToast('请输入有效的人数', 'error')
      return
    }

    var data = {
      grade: form.grade,
      major: form.major.trim(),
      className: form.className.trim(),
      studentCount: form.studentCount,
      forbiddenSlots: forbiddenSlots
    }

    if (isEdit) {
      db.update('classes', this.options.id, data)
      util.showToast('保存成功')
    } else {
      data.id = db.generateId()
      db.add('classes', data)
      util.showToast('添加成功')
    }

    setTimeout(function() { wx.navigateBack() }, 500)
  }
})