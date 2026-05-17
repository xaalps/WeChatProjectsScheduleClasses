const db = require('../../utils/db.js')
const util = require('../../utils/util.js')

const ROOM_TYPES = ['普通教室', '多媒体教室', '实验室']
const WEEKS = []
for (let i = 1; i <= 16; i++) { WEEKS.push(i) }

Page({
  data: {
    isEdit: false,
    title: '添加课程',
    roomTypes: ROOM_TYPES,
    roomTypeIndex: 0,
    weeks: WEEKS,
    teachers: [],
    teacherNames: [],
    teacherIndex: 0,
    classes: [],
    form: {
      name: '',
      teacherId: '',
      classIds: [],
      weeklyHours: 4,
      isContinuous: false,
      teachingWeeks: [],
      requiredRoomType: '普通教室'
    }
  },

  onLoad(options) {
    this.options = options || {}
    this.loadRelatedData()
    if (options && options.id) {
      this.setData({ isEdit: true, title: '编辑课程' })
    }
  },

  loadRelatedData() {
    const teachers = db.getAll('teachers') || []
    const classes = db.getAll('classes') || []
    const teacherNames = teachers.map(function(t) { return t.name })
    this.setData({
      teachers: teachers,
      teacherNames: teacherNames,
      classes: classes
    })
    if (this.options.id) this.loadCourse(this.options.id)
  },

  loadCourse(id) {
    const courses = db.getAll('courses') || []
    let course = null
    for (let i = 0; i < courses.length; i++) {
      if (courses[i].id === id) { course = courses[i]; break }
    }
    if (!course) return
    let teacherIndex = 0
    for (let i = 0; i < this.data.teachers.length; i++) {
      if (this.data.teachers[i].id === course.teacherId) { teacherIndex = i; break }
    }
    this.setData({
      teacherIndex: teacherIndex,
      'form.name': course.name || '',
      'form.teacherId': course.teacherId || '',
      'form.classIds': course.classIds || [],
      'form.weeklyHours': course.weeklyHours || 4,
      'form.isContinuous': !!course.isContinuous,
      'form.teachingWeeks': course.teachingWeeks || [],
      'form.requiredRoomType': course.requiredRoomType || '普通教室'
    })
    const rtIdx = ROOM_TYPES.indexOf(this.data.form.requiredRoomType)
    this.setData({ roomTypeIndex: rtIdx > -1 ? rtIdx : 0 })
  },

  onInputName(e) { this.setData({ 'form.name': e.detail.value }) },
  onTeacherChange(e) {
    const idx = Number(e.detail.value)
    this.setData({
      teacherIndex: idx,
      'form.teacherId': this.data.teachers[idx] ? this.data.teachers[idx].id : ''
    })
  },
  onClassTap(e) {
    var id = e.currentTarget.dataset.id
    var arr = this.data.form.classIds.slice()
    var idx = arr.indexOf(id)
    if (idx > -1) { arr.splice(idx, 1) } else { arr.push(id) }
    this.setData({ 'form.classIds': arr })
  },
  onInputWeeklyHours(e) { this.setData({ 'form.weeklyHours': Number(e.detail.value) || 0 }) },
  onContinuousChange(e) { this.setData({ 'form.isContinuous': e.detail.value }) },
  onWeekTap(e) {
    var w = Number(e.currentTarget.dataset.week)
    var arr = this.data.form.teachingWeeks.slice()
    var idx = arr.indexOf(w)
    if (idx > -1) { arr.splice(idx, 1) } else { arr.push(w) }
    this.setData({ 'form.teachingWeeks': arr })
  },
  onRoomTypeChange(e) {
    const idx = Number(e.detail.value)
    this.setData({
      roomTypeIndex: idx,
      'form.requiredRoomType': ROOM_TYPES[idx] || '普通教室'
    })
  },

  onSave() {
    const f = this.data.form
    if (!f.name.trim()) { util.showToast('请输入课程名称', 'error'); return }
    if (!f.teacherId) { util.showToast('请选择授课教师', 'error'); return }
    if (f.classIds.length === 0) { util.showToast('请选择对应班级', 'error'); return }
    if (f.weeklyHours <= 0) { util.showToast('请输入有效的周课时数', 'error'); return }
    if (f.teachingWeeks.length === 0) { util.showToast('请选择授课周次', 'error'); return }
    const data = {
      name: f.name.trim(),
      teacherId: f.teacherId,
      classIds: f.classIds,
      weeklyHours: f.weeklyHours,
      isContinuous: f.isContinuous,
      teachingWeeks: f.teachingWeeks.sort(function(a,b){return a-b}),
      requiredRoomType: f.requiredRoomType
    }
    if (this.data.isEdit) {
      db.update('courses', this.options.id, data)
      util.showToast('保存成功')
    } else {
      data.id = db.generateId()
      db.add('courses', data)
      util.showToast('添加成功')
    }
    setTimeout(function() { wx.navigateBack() }, 500)
  }
})
