const db = require('./db.js')
var schedule = require('./schedule.js')

// Helper: convert forbiddenSlots/lockedSlots to string array
function normalizeSlots(slots) {
  if (!slots || !slots.length) return []
  return slots.map(function(s) {
    if (typeof s === 'string') return s
    return s.day + '-' + s.slot
  })
}

function generateTestData() {
  console.log('[DEV] Generating test data...')

  try {
    wx.removeStorageSync('scheduler_teachers')
    wx.removeStorageSync('scheduler_classes')
    wx.removeStorageSync('scheduler_rooms')
    wx.removeStorageSync('scheduler_courses')
    wx.removeStorageSync('scheduler_schedules')
    wx.removeStorageSync('scheduler_config')
  } catch(e) {}

  // Teachers (12)
  var teachers = [
    { id: 't001', name: '张教授', department: '计算机系', maxDailyHours: 8, maxWeeklyHours: 20, forbiddenSlots: ['1-1'] },
    { id: 't002', name: '李副教授', department: '计算机系', maxDailyHours: 6, maxWeeklyHours: 16, forbiddenSlots: [] },
    { id: 't003', name: '王讲师', department: '数学系', maxDailyHours: 8, maxWeeklyHours: 20, forbiddenSlots: ['3-5', '3-6'] },
    { id: 't004', name: '赵教授', department: '物理系', maxDailyHours: 8, maxWeeklyHours: 20, forbiddenSlots: [] },
    { id: 't005', name: '刘副教授', department: '化学系', maxDailyHours: 6, maxWeeklyHours: 16, forbiddenSlots: ['5-1'] },
    { id: 't006', name: '陈讲师', department: '英语系', maxDailyHours: 8, maxWeeklyHours: 20, forbiddenSlots: [] },
    { id: 't007', name: '杨教授', department: '计算机系', maxDailyHours: 8, maxWeeklyHours: 20, forbiddenSlots: ['2-1', '2-2'] },
    { id: 't008', name: '黄副教授', department: '数学系', maxDailyHours: 6, maxWeeklyHours: 16, forbiddenSlots: [] },
    { id: 't009', name: '周讲师', department: '物理系', maxDailyHours: 8, maxWeeklyHours: 20, forbiddenSlots: ['4-5'] },
    { id: 't010', name: '吴教授', department: '化学系', maxDailyHours: 8, maxWeeklyHours: 20, forbiddenSlots: [] },
    { id: 't011', name: '郑副教授', department: '英语系', maxDailyHours: 6, maxWeeklyHours: 16, forbiddenSlots: ['1-5'] },
    { id: 't012', name: '孙讲师', department: '计算机系', maxDailyHours: 8, maxWeeklyHours: 20, forbiddenSlots: [] }
  ]
  teachers.forEach(function(t) {
    t.forbiddenSlots = normalizeSlots(t.forbiddenSlots)
    db.add('teachers', t)
  })

  // Classes (10)
  var classes = [
    { id: 'c001', grade: 2023, major: '计算机科学', className: '1班', studentCount: 30, forbiddenSlots: [] },
    { id: 'c002', grade: 2023, major: '计算机科学', className: '2班', studentCount: 28, forbiddenSlots: [] },
    { id: 'c003', grade: 2023, major: '软件工程', className: '1班', studentCount: 32, forbiddenSlots: ['1-1'] },
    { id: 'c004', grade: 2023, major: '软件工程', className: '2班', studentCount: 30, forbiddenSlots: [] },
    { id: 'c005', grade: 2022, major: '计算机科学', className: '1班', studentCount: 29, forbiddenSlots: [] },
    { id: 'c006', grade: 2022, major: '数学与应用数学', className: '1班', studentCount: 25, forbiddenSlots: ['5-5'] },
    { id: 'c007', grade: 2022, major: '物理学', className: '1班', studentCount: 27, forbiddenSlots: [] },
    { id: 'c008', grade: 2024, major: '计算机科学', className: '1班', studentCount: 31, forbiddenSlots: [] },
    { id: 'c009', grade: 2024, major: '软件工程', className: '1班', studentCount: 33, forbiddenSlots: ['3-1'] },
    { id: 'c010', grade: 2024, major: '英语', className: '1班', studentCount: 26, forbiddenSlots: [] }
  ]
  classes.forEach(function(c) {
    c.forbiddenSlots = normalizeSlots(c.forbiddenSlots)
    db.add('classes', c)
  })

  // Rooms (12) - capacity increased to match actual class sizes
  var rooms = [
    { id: 'r001', building: '主楼', roomNumber: '101', capacity: 100, type: '普通教室', lockedSlots: [], suitCourseTypes: ['普通教室'] },
    { id: 'r002', building: '主楼', roomNumber: '102', capacity: 100, type: '普通教室', lockedSlots: [], suitCourseTypes: ['普通教室'] },
    { id: 'r003', building: '主楼', roomNumber: '201', capacity: 120, type: '多媒体教室', lockedSlots: [], suitCourseTypes: ['多媒体教室'] },
    { id: 'r004', building: '主楼', roomNumber: '202', capacity: 120, type: '多媒体教室', lockedSlots: ['2-3'], suitCourseTypes: ['多媒体教室'] },
    { id: 'r005', building: '实验楼', roomNumber: '301', capacity: 60, type: '实验室', lockedSlots: [], suitCourseTypes: ['实验室'] },
    { id: 'r006', building: '实验楼', roomNumber: '302', capacity: 60, type: '实验室', lockedSlots: [], suitCourseTypes: ['实验室'] },
    { id: 'r007', building: '主楼', roomNumber: '103', capacity: 100, type: '普通教室', lockedSlots: [], suitCourseTypes: ['普通教室'] },
    { id: 'r008', building: '主楼', roomNumber: '104', capacity: 100, type: '普通教室', lockedSlots: ['4-1'], suitCourseTypes: ['普通教室'] },
    { id: 'r009', building: '主楼', roomNumber: '203', capacity: 150, type: '多媒体教室', lockedSlots: [], suitCourseTypes: ['多媒体教室'] },
    { id: 'r010', building: '实验楼', roomNumber: '303', capacity: 60, type: '实验室', lockedSlots: [], suitCourseTypes: ['实验室'] },
    { id: 'r011', building: '主楼', roomNumber: '105', capacity: 100, type: '普通教室', lockedSlots: [], suitCourseTypes: ['普通教室'] },
    { id: 'r012', building: '综合楼', roomNumber: '401', capacity: 200, type: '多媒体教室', lockedSlots: [], suitCourseTypes: ['多媒体教室'] }
  ]
  rooms.forEach(function(r) {
    r.lockedSlots = normalizeSlots(r.lockedSlots)
    if (!r.suitCourseTypes) r.suitCourseTypes = [r.type]
    db.add('rooms', r)
  })

  // Courses (18) - fields match algorithm: needConsecutive, requireRoomType
  var courses = [
    { id: 'cou001', name: '数据结构', teacherId: 't001', classIds: ['c001'], weeklyHours: 4, needConsecutive: true, requireRoomType: '普通教室' },
    { id: 'cou002', name: '算法设计', teacherId: 't001', classIds: ['c001'], weeklyHours: 3, needConsecutive: false, requireRoomType: '普通教室' },
    { id: 'cou003', name: '操作系统', teacherId: 't002', classIds: ['c001', 'c002'], weeklyHours: 4, needConsecutive: true, requireRoomType: '普通教室' },
    { id: 'cou004', name: '计算机网络', teacherId: 't007', classIds: ['c001'], weeklyHours: 3, needConsecutive: false, requireRoomType: '多媒体教室' },
    { id: 'cou005', name: '高等数学', teacherId: 't003', classIds: ['c001', 'c002', 'c008'], weeklyHours: 4, needConsecutive: true, requireRoomType: '普通教室' },
    { id: 'cou006', name: '线性代数', teacherId: 't008', classIds: ['c001', 'c002', 'c008'], weeklyHours: 4, needConsecutive: true, requireRoomType: '普通教室' },
    { id: 'cou007', name: '大学物理', teacherId: 't004', classIds: ['c001', 'c007'], weeklyHours: 4, needConsecutive: true, requireRoomType: '普通教室' },
    { id: 'cou008', name: '物理实验', teacherId: 't009', classIds: ['c001', 'c007'], weeklyHours: 2, needConsecutive: false, requireRoomType: '实验室' },
    { id: 'cou009', name: '有机化学', teacherId: 't005', classIds: ['c003'], weeklyHours: 4, needConsecutive: true, requireRoomType: '普通教室' },
    { id: 'cou010', name: '化学实验', teacherId: 't010', classIds: ['c003'], weeklyHours: 2, needConsecutive: false, requireRoomType: '实验室' },
    { id: 'cou011', name: '大学英语', teacherId: 't006', classIds: ['c001', 'c002', 'c008'], weeklyHours: 4, needConsecutive: false, requireRoomType: '多媒体教室' },
    { id: 'cou012', name: '英语口语', teacherId: 't011', classIds: ['c001', 'c002'], weeklyHours: 2, needConsecutive: false, requireRoomType: '多媒体教室' },
    { id: 'cou013', name: '软件工程', teacherId: 't002', classIds: ['c003', 'c004'], weeklyHours: 4, needConsecutive: true, requireRoomType: '普通教室' },
    { id: 'cou014', name: '数据库原理', teacherId: 't012', classIds: ['c002', 'c003'], weeklyHours: 4, needConsecutive: true, requireRoomType: '普通教室' },
    { id: 'cou015', name: 'Python编程', teacherId: 't007', classIds: ['c008', 'c009'], weeklyHours: 3, needConsecutive: false, requireRoomType: '多媒体教室' },
    { id: 'cou016', name: '概率论', teacherId: 't003', classIds: ['c004', 'c009'], weeklyHours: 4, needConsecutive: true, requireRoomType: '普通教室' },
    { id: 'cou017', name: '离散数学', teacherId: 't008', classIds: ['c002'], weeklyHours: 3, needConsecutive: false, requireRoomType: '普通教室' },
    { id: 'cou018', name: '计算机组成', teacherId: 't012', classIds: ['c001', 'c002'], weeklyHours: 4, needConsecutive: true, requireRoomType: '普通教室' }
  ]
  courses.forEach(function(c) {
    c.teachingWeeks = []
    for (var i = 1; i <= 16; i++) c.teachingWeeks.push(i)
    db.add('courses', c)
  })

  // Save default config to db
  var defaultConfig = [
    { key: 'timeSlots', value: [
      { name: '第1节', startTime: '08:00', endTime: '08:45' },
      { name: '第2节', startTime: '08:55', endTime: '09:40' },
      { name: '第3节', startTime: '10:00', endTime: '10:45' },
      { name: '第4节', startTime: '10:55', endTime: '11:40' },
      { name: '第5节', startTime: '14:00', endTime: '14:45' },
      { name: '第6节', startTime: '14:55', endTime: '15:40' },
      { name: '第7节', startTime: '16:00', endTime: '16:45' },
      { name: '第8节', startTime: '16:55', endTime: '17:40' }
    ]},
    { key: 'weekdays', value: 5 },
    { key: 'enabledWeeks', value: [] }
  ]
  for (var w = 1; w <= 16; w++) {
    defaultConfig[2].value.push({ week: w, enabled: true })
  }
  wx.setStorageSync('scheduler_config', defaultConfig)

  var result = { teachers: teachers.length, classes: classes.length, rooms: rooms.length, courses: courses.length }
  console.log('[DEV] Test data generated:', JSON.stringify(result))
  return result
}

function runSchedule() {
  console.log('[DEV] Running schedule...')
  var teachers = db.getAll('teachers') || []
  var classes = db.getAll('classes') || []
  var rooms = db.getAll('rooms') || []
  var courses = db.getAll('courses') || []

  var configs = db.getAll('config') || []
  var timeSlots = []
  var weekdays = 5
  for (var i = 0; i < configs.length; i++) {
    if (configs[i].key === 'timeSlots') timeSlots = configs[i].value || []
    if (configs[i].key === 'weekdays') weekdays = configs[i].value || 5
  }

  var config = { timeSlots: timeSlots, weekdays: weekdays }
  if (!timeSlots.length) {
    console.log('[DEV] No timeSlots config, using default 8 slots')
    config.timeSlots = [
      { name: '第1节' }, { name: '第2节' }, { name: '第3节' }, { name: '第4节' },
      { name: '第5节' }, { name: '第6节' }, { name: '第7节' }, { name: '第8节' }
    ]
    config.weekdays = 5
  }

  var result = schedule.generateSchedule(teachers, classes, rooms, courses, config)
  console.log('[DEV] Result:', result.schedules ? result.schedules.length : 0, 'scheduled,', result.conflicts ? result.conflicts.length : 0, 'conflicts')

  if (result && result.schedules && result.schedules.length > 0) {
    db.clearSchedules()
    result.schedules.forEach(function(sc) { db.add('schedules', sc) })
    console.log('[DEV] Saved ' + result.schedules.length + ' schedule entries to db')
  } else {
    console.log('[DEV] WARNING: No schedules generated!')
  }

  return result
}

function generateAndSchedule() {
  var data = generateTestData()
  var scheduleResult = runSchedule()
  return { data: data, schedule: scheduleResult }
}

function clearData() {
  wx.removeStorageSync('scheduler_teachers')
  wx.removeStorageSync('scheduler_classes')
  wx.removeStorageSync('scheduler_rooms')
  wx.removeStorageSync('scheduler_courses')
  wx.removeStorageSync('scheduler_schedules')
  wx.removeStorageSync('scheduler_config')
  console.log('[DEV] All data cleared')
}

module.exports = {
  generateTestData: generateTestData,
  runSchedule: runSchedule,
  generateAndSchedule: generateAndSchedule,
  clearData: clearData
}
