const db = require('../../utils/db.js')
const util = require('../../utils/util.js')

Page({
  data: {
    classes: [],
    totalCount: 0
  },

  onLoad() {
    this.loadClasses()
  },

  onShow() {
    this.loadClasses()
  },

  onPullDownRefresh() {
    this.loadClasses()
    wx.stopPullDownRefresh()
  },

  loadClasses() {
    const classes = db.getAll('classes') || []
    const courses = db.getAll('courses') || []
    classes.forEach(c => {
      c.courseCount = courses.filter(co => {
        return co.classIds && co.classIds.indexOf(c.id) > -1
      }).length
    })
    this.setData({ classes, totalCount: classes.length })
  },

  onAddClass() {
    wx.navigateTo({ url: '/pages/class-edit/class-edit' })
  },

  onClassTap(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/class-edit/class-edit?id=${id}` })
  },

  onDeleteClass(e) {
    const id = e.currentTarget.dataset.id
    const cls = this.data.classes.find(c => c.id === id)
    wx.showModal({
      title: '确认删除',
      content: `确定要删除班级"${cls.className}"吗？`,
      success: (res) => {
        if (res.confirm) {
          db.remove('classes', id)
          this.loadClasses()
          util.showToast('删除成功')
        }
      }
    })
  }
})