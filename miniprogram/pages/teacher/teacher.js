const db = require('../../utils/db.js')
const util = require('../../utils/util.js')

Page({
  data: {
    teachers: [],
    totalCount: 0
  },

  onLoad() {
    this.loadTeachers()
  },

  onShow() {
    this.loadTeachers()
  },

  onPullDownRefresh() {
    this.loadTeachers()
    wx.stopPullDownRefresh()
  },

  loadTeachers() {
    const teachers = db.getAll('teachers') || []
    const courses = db.getAll('courses') || []
    teachers.forEach(t => {
      t.courseCount = courses.filter(c => c.teacherId === t.id).length
    })
    this.setData({ teachers, totalCount: teachers.length })
  },

  onAddTeacher() {
    wx.navigateTo({ url: '/pages/teacher-edit/teacher-edit' })
  },

  onTeacherTap(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/teacher-edit/teacher-edit?id=${id}` })
  },

  onDeleteTeacher(e) {
    const id = e.currentTarget.dataset.id
    const teacher = this.data.teachers.find(t => t.id === id)
    wx.showModal({
      title: '确认删除',
      content: `确定要删除教师"${teacher.name}"吗？`,
      success: (res) => {
        if (res.confirm) {
          db.remove('teachers', id)
          this.loadTeachers()
          util.showToast('删除成功')
        }
      }
    })
  }
})