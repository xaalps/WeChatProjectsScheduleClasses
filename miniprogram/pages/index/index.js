const db = require('../../utils/db.js')
const util = require('../../utils/util.js')
const dev = require('../../utils/dev.js')

Component({
  data: {
    stats: {
      teachers: 0,
      classes: 0,
      rooms: 0,
      courses: 0
    },
    scheduleStatus: {
      hasSchedule: false,
      total: 0,
      arranged: 0,
      lastTime: ''
    }
  },

  lifetimes: {
    attached() {
      this.loadStats()
      this.loadScheduleStatus()
    }
  },

  pageLifetimes: {
    show() {
      this.loadStats()
      this.loadScheduleStatus()
    }
  },

  methods: {
    loadStats() {
      const teachers = db.getAll('teachers') || []
      const classes = db.getAll('classes') || []
      const rooms = db.getAll('rooms') || []
      const courses = db.getAll('courses') || []
      this.setData({
        stats: {
          teachers: teachers.length,
          classes: classes.length,
          rooms: rooms.length,
          courses: courses.length
        }
      })
    },

    loadScheduleStatus() {
      const schedules = db.getAll('schedules') || []
      const config = db.getAll('config') || []
      const scheduleConfig = config.find(function(c) { return c.key === 'schedule' })
      const hasSchedule = schedules.length > 0
      let lastTime = ''
      if (scheduleConfig && scheduleConfig.lastGenerated) {
        lastTime = scheduleConfig.lastGenerated
      }
      this.setData({
        scheduleStatus: {
          hasSchedule: hasSchedule,
          total: schedules.length,
          arranged: schedules.length,
          lastTime: lastTime
        }
      })
    },

    goToSchedule() {
      wx.navigateTo({ url: '/pages/schedule/schedule' })
    },

    goToTimetable() {
      wx.navigateTo({ url: '/pages/timetable/timetable' })
    },

    goToConfig() {
      wx.navigateTo({ url: '/pages/config/config' })
    },

    goToExport() {
      wx.navigateTo({ url: '/pages/export/export' })
    },

    goToData() {
      wx.navigateTo({ url: '/pages/data/data' })
    },

    goToTeachers() {
      wx.navigateTo({ url: '/pages/teacher/teacher' })
    },

    goToClasses() {
      wx.navigateTo({ url: '/pages/class/class' })
    },

    goToRooms() {
      wx.navigateTo({ url: '/pages/room/room' })
    },

    goToCourses() {
      wx.navigateTo({ url: '/pages/course/course' })
    },

    onGenerateTestData() {
      const self = this
      wx.showLoading({ title: '生成中...' })
      try {
        const result = dev.generateAndSchedule()
        wx.hideLoading()
        if (result.schedule && result.schedule.success) {
          const count = result.schedule.schedule ? result.schedule.schedule.length : 0
          wx.showModal({
            title: '排课完成',
            content: '已生成 ' + count + ' 条排课记录\n教师:' + result.data.teachers + ' | 班级:' + result.data.classes + ' | 教室:' + result.data.rooms + ' | 课程:' + result.data.courses,
            confirmText: '查看课表',
            success: function(res) {
              if (res.confirm) {
                wx.navigateTo({ url: '/pages/timetable/timetable' })
              }
            }
          })
          self.loadStats()
          self.loadScheduleStatus()
        } else {
          const msg = (result.schedule && result.schedule.message) || '请检查数据是否完整'
          wx.showModal({ title: '排课失败', content: msg })
        }
      } catch(e) {
        wx.hideLoading()
        wx.showModal({ title: '错误', content: '生成失败: ' + e.message })
        console.error('[DEV] Error:', e)
      }
    }
  }
})
