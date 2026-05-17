const db = require('../../utils/db.js')
const util = require('../../utils/util.js')

const ROOM_TYPE_TAG = {
  '普通教室': 'tag-blue',
  '多媒体教室': 'tag-green',
  '实验室': 'tag-orange'
}

Page({
  data: {
    courses: [],
    totalCount: 0
  },

  onLoad() {
    this.loadCourses()
  },

  onShow() {
    this.loadCourses()
  },

  onPullDownRefresh() {
    this.loadCourses()
    wx.stopPullDownRefresh()
  },

  loadCourses() {
    const courses = db.getAll('courses') || []
    const teachers = db.getAll('teachers') || []
    const classes = db.getAll('classes') || []

    courses.forEach(c => {
      const teacher = teachers.find(t => t.id === c.teacherId)
      c.teacherName = teacher ? teacher.name : '未指定'
      c.classCount = (c.classIds || []).length
      c.roomTypeTag = ROOM_TYPE_TAG[c.requiredRoomType] || 'tag-blue'
    })

    this.setData({ courses, totalCount: courses.length })
  },

  onAddCourse() {
    wx.navigateTo({ url: '/pages/course-edit/course-edit' })
  },

  onCourseTap(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/course-edit/course-edit?id=${id}` })
  },

  onDeleteCourse(e) {
    const id = e.currentTarget.dataset.id
    const course = this.data.courses.find(c => c.id === id)
    wx.showModal({
      title: '确认删除',
      content: `确定要删除课程"${course.name}"吗？`,
      success: (res) => {
        if (res.confirm) {
          db.remove('courses', id)
          this.loadCourses()
          util.showToast('删除成功')
        }
      }
    })
  }
})