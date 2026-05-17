/**
 * 排课算法 v3 - 增加教室利用率统计 + 两种分配模式
 * 
 * 新增功能：
 * 1. 教室利用率统计（时长 + 百分比）
 * 2. 支持两种教室分配模式：
 *    - 'distributed'（均匀分散）：优先使用利用率低的教室
 *    - 'concentrated'（集中利用）：优先填满少数教室
 * 3. 排课结果包含教室利用率详情
 */

function normalizeSlotKeys(slots) {
  if (!slots || !slots.length) return [];
  return slots.map(function(s) {
    if (typeof s === 'string') return s;
    if (s && s.day !== undefined && s.slot !== undefined) return s.day + '-' + s.slot;
    return '';
  }).filter(Boolean);
}

// ============================================================
// 冲突检测（配置阶段使用，提前发现问题）
// ============================================================

/**
 * 检测资源之间的冲突，返回冲突报告
 * @param {Array} teachers
 * @param {Array} classes
 * @param {Array} rooms
 * @param {Object} config { timeSlots, weekdays }
 */
function detectConflicts(teachers, classes, rooms, config) {
  var reports = [];
  var weekdays = config.weekdays || 5;
  var slotCount = (config.timeSlots || []).length || 8;

  // 1. 检测容量不足：某班级总人数 > 所有适合教室的总容量
  classes.forEach(function(cls) {
    var studentCount = cls.studentCount || 0;
    var requireRoomType = cls.requireRoomType || '';
    var suitableRooms = rooms.filter(function(r) {
      if (requireRoomType && r.type !== requireRoomType) return false;
      return r.capacity >= studentCount;
    });
    var totalCapacity = suitableRooms.reduce(function(s, r) { return s + r.capacity; },0);
    if (suitableRooms.length === 0) {
      reports.push({
        type: 'error',
        category: 'room',
        entity: cls.name || cls.major + cls.className,
        entityId: cls.id,
        message: '班级"' + (cls.major || '') + (cls.className || '') + '"无合适教室（需容纳' + studentCount + '人）'
      });
    } else if (totalCapacity < studentCount) {
      reports.push({
        type: 'warning',
        category: 'room',
        entity: cls.name || cls.major + cls.className,
        entityId: cls.id,
        message: '班级"' + (cls.major || '') + (cls.className || '') + '"可选教室总容量(' + totalCapacity + ')不足学生数(' + studentCount + ')'
      });
    }
  });

  // 2. 检测教师工作时间冲突：总可用时段过少
  teachers.forEach(function(teacher) {
    var totalSlots = weekdays * slotCount;
    var forbidden = normalizeSlotKeys(teacher.forbiddenSlots || []).length;
    var available = totalSlots - forbidden;
    var maxWeekly = teacher.maxWeeklyHours || 20;
    if (available < maxWeekly) {
      reports.push({
        type: 'warning',
        category: 'teacher',
        entity: teacher.name,
        entityId: teacher.id,
        message: '教师"' + teacher.name + '"可用时段(' + available + ')少于周课时上限(' + maxWeekly + ')，可能无法排满'
      });
    }
  });

  // 3. 检测教室锁定时段占比过高
  rooms.forEach(function(room) {
    var totalSlots = weekdays * slotCount;
    var locked = normalizeSlotKeys(room.lockedSlots || []).length;
    var lockedPct = Math.round(locked / totalSlots * 100);
    if (lockedPct >= 80) {
      reports.push({
        type: 'warning',
        category: 'room',
        entity: (room.building || '') + room.roomNumber,
        entityId: room.id,
        message: '教室"' + (room.building || '') + room.roomNumber + '"锁定时段占比' + lockedPct + '%，可用性低'
      });
    }
  });

  return {
    hasErrors: reports.filter(function(r) { return r.type === 'error'; }).length > 0,
    hasWarnings: reports.filter(function(r) { return r.type === 'warning'; }).length > 0,
    reports: reports
  };
}

// ============================================================
// 预验证（排课前检查硬约束是否满足）
// ============================================================

function preValidate(teachers, classes, rooms, courses, config) {
  var errors = [];
  var weekdays = config.weekdays || 5;
  var slotCount = (config.timeSlots || []).length || 8;

  // 检查课程是否都有有效教师/班级
  courses.forEach(function(course) {
    if (!course.teacherId) {
      errors.push({ courseId: course.id, courseName: course.name, reason: '课程未分配教师' });
      return;
    }
    var teacher = teachers.find(function(t) { return t.id === course.teacherId; });
    if (!teacher) {
      errors.push({ courseId: course.id, courseName: course.name, reason: '教师不存在' });
    }
    var classIds = course.classIds || [];
    if (classIds.length === 0) {
      errors.push({ courseId: course.id, courseName: course.name, reason: '课程未分配班级' });
    }
    classIds.forEach(function(cid) {
      var cls = classes.find(function(c) { return c.id === cid; });
      if (!cls) {
        errors.push({ courseId: course.id, courseName: course.name, reason: '班级ID"' + cid + '"不存在' });
      }
    });
  });

  // 检查总课时是否超过资源可用容量
  var totalTeacherHours = {};
  var totalClassHours = {};
  var totalRoomHours = {};

  courses.forEach(function(course) {
    var wh = course.weeklyHours || 2;
    var tid = course.teacherId;
    totalTeacherHours[tid] = (totalTeacherHours[tid] || 0) + wh;
    (course.classIds || []).forEach(function(cid) {
      totalClassHours[cid] = (totalClassHours[cid] || 0) + wh;
    });
    var rtype = course.requireRoomType || course.requiredRoomType || '';
    totalRoomHours[rtype] = (totalRoomHours[rtype] || 0) + wh;
  });

  teachers.forEach(function(t) {
    var maxW = t.maxWeeklyHours || 20;
    if ((totalTeacherHours[t.id] || 0) > maxW) {
      errors.push({
        courseName: '教师"' + t.name + '"总课时需求' + totalTeacherHours[t.id] + '超过上限' + maxW
      });
    }
  });

  // 检查教室数量是否足够
  var maxParallel = 0;
  courses.forEach(function(course) {
    var par = course.classIds ? course.classIds.length : 1;
    if (par > maxParallel) maxParallel = par;
  });
  if (rooms.length < maxParallel) {
    errors.push({ courseName: '教室数量(' + rooms.length + ')少于最大并行班级数(' + maxParallel + ')' });
  }

  return {
    canProceed: errors.length === 0,
    errors: errors
  };
}

// ============================================================
// 核心排课算法
// ============================================================

function generateSchedule(teachers, classes, rooms, courses, config) {
  var roomAllocationMode = (config.roomAllocationMode || 'distributed'); // 'distributed' | 'concentrated'
  var timeSlots = config.timeSlots || [];
  var weekdays = config.weekdays || 5;
  var slotCount = timeSlots.length || 8;

  if (!timeSlots.length) {
    return { success: false, schedules: [], conflicts: [], message: '未配置作息时间' };
  }
  if (!courses.length) {
    return { success: false, schedules: [], conflicts: [], message: '没有课程数据' };
  }

  // 预验证
  var validation = preValidate(teachers, classes, rooms, courses, config);
  if (!validation.canProceed) {
    return {
      success: false,
      schedules: [],
      conflicts: validation.errors.map(function(e) {
        return { courseId: e.courseId || '', courseName: e.courseName || '', reason: e.reason || e.courseName };
      }),
      message: '预检验失败：' + validation.errors[0].reason,
      preCheckFailed: true
    };
  }

  // 构建映射表
  var teacherMap = {};
  var classMap = {};
  var roomMap = {};
  teachers.forEach(function(t) { teacherMap[t.id] = t; });
  classes.forEach(function(c) { classMap[c.id] = c; });
  rooms.forEach(function(r) { roomMap[r.id] = r; });

  // 构建可用性网格
  var teacherGrid = {};
  var classGrid = {};
  var roomGrid = {};

  teachers.forEach(function(t) {
    var forbiddenKeys = normalizeSlotKeys(t.forbiddenSlots);
    teacherGrid[t.id] = {};
    for (var d = 1; d <= weekdays; d++) {
      teacherGrid[t.id][d] = {};
      for (var s = 1; s <= slotCount; s++) {
        teacherGrid[t.id][d][s] = forbiddenKeys.indexOf(d + '-' + s) === -1;
      }
    }
  });

  classes.forEach(function(c) {
    var forbiddenKeys = normalizeSlotKeys(c.forbiddenSlots);
    classGrid[c.id] = {};
    for (var d = 1; d <= weekdays; d++) {
      classGrid[c.id][d] = {};
      for (var s = 1; s <= slotCount; s++) {
        classGrid[c.id][d][s] = forbiddenKeys.indexOf(d + '-' + s) === -1;
      }
    }
  });

  rooms.forEach(function(r) {
    var lockedKeys = normalizeSlotKeys(r.lockedSlots);
    roomGrid[r.id] = {};
    for (var d = 1; d <= weekdays; d++) {
      roomGrid[r.id][d] = {};
      for (var s = 1; s <= slotCount; s++) {
        roomGrid[r.id][d][s] = lockedKeys.indexOf(d + '-' + s) === -1;
      }
    }
  });

  // 统计教师每天已排课时数
  var teacherDailyHours = {};
  teachers.forEach(function(t) {
    teacherDailyHours[t.id] = {};
    for (var d = 1; d <= weekdays; d++) teacherDailyHours[t.id][d] = 0;
  });

  // 统计班级每天已排课时数
  var classDailyHours = {};
  classes.forEach(function(c) {
    classDailyHours[c.id] = {};
    for (var d = 1; d <= weekdays; d++) classDailyHours[c.id][d] = 0;
  });

  // 统计教室利用率
  var roomUsage = {}; // { roomId: totalHours }
  rooms.forEach(function(r) {
    roomUsage[r.id] = 0;
  });

  // 按优先级排序课程
  var sortedCourses = courses.slice().sort(function(a, b) {
    var aScore = _coursePriorityScore(a);
    var bScore = _coursePriorityScore(b);
    return bScore - aScore;
  });

  var schedules = [];
  var conflicts = [];

  sortedCourses.forEach(function(course) {
    var weeklyHours = course.weeklyHours || 2;
    var needConsecutive = course.needConsecutive || course.isContinuous || false;
    var classIds = course.classIds || [];
    var requireRoomType = course.requireRoomType || course.requiredRoomType || '';
    var isCore = course.isCoreCourse || false;

    // 分解周课时为节次
    var sessions = [];
    if (needConsecutive && weeklyHours >= 2) {
      for (var i = 0; i < weeklyHours; i += 2) {
        sessions.push({ hours: 2, isConsecutive: true });
      }
      if (weeklyHours % 2 !== 0) {
        sessions.push({ hours: 1, isConsecutive: false });
      }
    } else {
      for (var i = 0; i < weeklyHours; i++) {
        sessions.push({ hours: 1, isConsecutive: false });
      }
    }

    sessions.forEach(function(session) {
      var bestSlot = _findBestSlotV3(
        course, session, weekdays, slotCount,
        teacherGrid, classGrid, roomGrid, roomMap, classMap, teacherMap,
        teacherDailyHours, classDailyHours, roomUsage,
        roomAllocationMode, config
      );

      if (bestSlot) {
        var teacherName = teacherMap[course.teacherId] ? teacherMap[course.teacherId].name : '';
        var rm = roomMap[bestSlot.roomId];
        var roomName = rm ? (rm.building || '') + (rm.roomNumber || '') : '';
        var classNames = classIds.map(function(cid) {
          var c = classMap[cid];
          return c ? (c.major || '') + (c.className || '') : '';
        }).join(',');

        var scheduleItem = {
          id: 'sc_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
          courseId: course.id,
          courseName: course.name,
          teacherId: course.teacherId,
          teacherName: teacherName,
          classId: classIds[0] || '',
          className: classNames,
          roomId: bestSlot.roomId,
          roomName: roomName,
          day: bestSlot.day,
          slot: bestSlot.slot,
          hours: session.hours,
          isConsecutive: session.isConsecutive,
          week: 1
        };

        schedules.push(scheduleItem);

        // 更新网格和统计
        var slotsToMark = [bestSlot.slot];
        if (session.isConsecutive && session.hours === 2) slotsToMark.push(bestSlot.slot + 1);
        slotsToMark.forEach(function(s) {
          if (teacherGrid[course.teacherId] && teacherGrid[course.teacherId][bestSlot.day]) {
            teacherGrid[course.teacherId][bestSlot.day][s] = false;
          }
          classIds.forEach(function(cid) {
            if (classGrid[cid] && classGrid[cid][bestSlot.day]) classGrid[cid][bestSlot.day][s] = false;
          });
          if (roomGrid[bestSlot.roomId] && roomGrid[bestSlot.roomId][bestSlot.day]) {
            roomGrid[bestSlot.roomId][bestSlot.day][s] = false;
          }
        });

        // 更新每日负载统计
        teacherDailyHours[course.teacherId][bestSlot.day] += session.hours;
        classIds.forEach(function(cid) {
          classDailyHours[cid][bestSlot.day] += session.hours;
        });

        // 更新教室利用率统计
        roomUsage[bestSlot.roomId] = (roomUsage[bestSlot.roomId] || 0) + session.hours;
      } else {
        var conflictReason = _explainConflict(course, session, teacherGrid, classGrid, roomGrid, roomMap, classMap, weekdays, slotCount);
        conflicts.push({
          courseId: course.id,
          courseName: course.name,
          reason: conflictReason
        });
      }
    });
  });

  // 计算教室利用率统计
  var roomUtilizationStats = _calculateRoomUtilization(rooms, roomUsage, weekdays, slotCount);

  return {
    success: conflicts.length === 0,
    schedules: schedules,
    conflicts: conflicts,
    roomAllocationMode: roomAllocationMode,
    roomUtilization: roomUtilizationStats,
    message: conflicts.length === 0
      ? '排课成功，共安排 ' + schedules.length + ' 条记录（教室分配模式：' + (roomAllocationMode === 'distributed' ? '均匀分散' : '集中利用') + '）'
      : '排课完成，' + schedules.length + ' 条已安排，' + conflicts.length + ' 门存在冲突（见冲突详情）'
  };
}

// ============================================================
// 教室利用率统计计算
// ============================================================

function _calculateRoomUtilization(rooms, roomUsage, weekdays, slotCount) {
  var totalSlots = weekdays * slotCount;
  var stats = [];

  rooms.forEach(function(room) {
    var usedHours = roomUsage[room.id] || 0;
    var maxPossibleHours = totalSlots - normalizeSlotKeys(room.lockedSlots || []).length;
    var utilizationRate = maxPossibleHours > 0 ? Math.round(usedHours / maxPossibleHours * 100) : 0;

    stats.push({
      roomId: room.id,
      roomName: (room.building || '') + (room.roomNumber || ''),
      roomType: room.type || '普通',
      capacity: room.capacity || 0,
      usedHours: usedHours,
      maxPossibleHours: maxPossibleHours,
      utilizationRate: utilizationRate,
      lockedSlotsCount: normalizeSlotKeys(room.lockedSlots || []).length
    });
  });

  // 按利用率排序
  stats.sort(function(a, b) { return b.utilizationRate - a.utilizationRate; });

  // 计算总体统计
  var totalUsed = stats.reduce(function(s, r) { return s + r.usedHours; }, 0);
  var totalAvailable = stats.reduce(function(s, r) { return s + r.maxPossibleHours; }, 0);
  var overallRate = totalAvailable > 0 ? Math.round(totalUsed / totalAvailable * 100) : 0;

  return {
    rooms: stats,
    summary: {
      totalRooms: rooms.length,
      usedRooms: stats.filter(function(r) { return r.usedHours > 0; }).length,
      totalUsedHours: totalUsed,
      totalAvailableHours: totalAvailable,
      overallUtilizationRate: overallRate
    }
  };
}

// ============================================================
// 课程优先级评分
// ============================================================

function _coursePriorityScore(course) {
  var score = 0;
  if (course.requireRoomType || course.requiredRoomType) score += 5;
  if (course.needConsecutive || course.isContinuous) score += 4;
  score += Math.min((course.weeklyHours || 2), 6);
  if (course.isCoreCourse) score += 3;
  score += Math.min((course.classIds || []).length, 3);
  return score;
}

// ============================================================
// 智能找槽位 V3（支持教室分配模式）
// ============================================================

function _findBestSlotV3(course, session, weekdays, slotCount,
  teacherGrid, classGrid, roomGrid, roomMap, classMap, teacherMap,
  teacherDailyHours, classDailyHours, roomUsage,
  roomAllocationMode, config) {

  var candidates = [];
  var classIds = course.classIds || [];
  var requireRoomType = course.requireRoomType || course.requiredRoomType || '';
  var isCore = course.isCoreCourse || false;
  var needConsecutive = course.needConsecutive || course.isContinuous || false;
  var teacherId = course.teacherId;

  for (var d = 1; d <= weekdays; d++) {
    for (var s = 1; s <= slotCount; s++) {
      if (session.isConsecutive && session.hours === 2 && s + 1 > slotCount) continue;

      if (!teacherGrid[teacherId] || !teacherGrid[teacherId][d] || !teacherGrid[teacherId][d][s]) continue;
      if (session.isConsecutive && !teacherGrid[teacherId][d][s + 1]) continue;

      var classOk = true;
      for (var ci = 0; ci < classIds.length; ci++) {
        var cid = classIds[ci];
        if (!classGrid[cid] || !classGrid[cid][d] || !classGrid[cid][d][s]) { classOk = false; break; }
        if (session.isConsecutive && !classGrid[cid][d][s + 1]) { classOk = false; break; }
      }
      if (!classOk) continue;

      // 找合适教室（考虑分配模式）
      var matchedRooms = [];
      var roomIds = Object.keys(roomMap);
      var maxStudents = 0;
      for (var si = 0; si < classIds.length; si++) {
        var cls = classMap[classIds[si]];
        if (cls) maxStudents += (cls.studentCount || 0);
      }

      for (var ri = 0; ri < roomIds.length; ri++) {
        var room = roomMap[roomIds[ri]];
        if (requireRoomType && room.type !== requireRoomType) continue;
        if (room.capacity < maxStudents) continue;
        if (!roomGrid[room.id] || !roomGrid[room.id][d] || !roomGrid[room.id][d][s]) continue;
        if (session.isConsecutive && !roomGrid[room.id][d][s + 1]) continue;
        matchedRooms.push(room);
      }

      if (matchedRooms.length === 0) continue;

      // 根据分配模式选择教室
      matchedRooms.forEach(function(room) {
        var score = _computeSlotScoreV3(
          course, session, d, s, teacherId, classIds,
          teacherDailyHours, classDailyHours,
          room.id, roomUsage, roomAllocationMode,
          isCore, needConsecutive, slotCount
        );
        candidates.push({ day: d, slot: s, roomId: room.id, score: score });
      });
    }
  }

  if (candidates.length === 0) return null;

  candidates.sort(function(a, b) { return b.score - a.score; });

  // 如果最优分数很低，尝试次优
  var best = candidates[0];
  if (best.score < -5 && candidates.length > 1) {
    return candidates[1];
  }
  return best;
}

// ============================================================
// 综合评分函数 V3（增加教室分配模式评分）
// ============================================================

function _computeSlotScoreV3(course, session, day, slot, teacherId, classIds,
  teacherDailyHours, classDailyHours,
  roomId, roomUsage, roomAllocationMode,
  isCore, needConsecutive, slotCount) {

  var score = 0;

  // 1. 核心课优先上午
  if (isCore && slot <= 2) score += 15;
  else if (isCore && slot <= Math.ceil(slotCount / 2)) score += 5;

  // 2. 连堂优先奇数节
  if (needConsecutive && session.isConsecutive && slot % 2 === 1) score += 12;
  if (needConsecutive && session.isConsecutive && slot + 1 <= slotCount) score += 3;

  // 3. 负载均衡 - 教师当日课时少者优先
  var teacherTodayHours = teacherDailyHours[teacherId] ? teacherDailyHours[teacherId][day] || 0 : 0;
  var teacherMaxDaily = 8;
  score += Math.max(0, (teacherMaxDaily - teacherTodayHours) * 2);

  // 4. 班级当日课时少者优先
  var classMaxToday = 6;
  classIds.forEach(function(cid) {
    var ch = classDailyHours[cid] ? classDailyHours[cid][day] || 0 : 0;
    score += Math.max(0, (classMaxToday - ch) * 1.5);
  });

  // 5. 教室分配模式评分
  var roomUsedHours = roomUsage[roomId] || 0;
  if (roomAllocationMode === 'distributed') {
    // 均匀分散：优先使用利用率低的教室
    score -= roomUsedHours * 2; // 已用时间越多，分数越低
  } else if (roomAllocationMode === 'concentrated') {
    // 集中利用：优先使用已利用率高的教室（填满它）
    score += roomUsedHours * 3; // 已用时间越多，分数越高
  }

  // 6. 下午/晚上时段权重略低
  if (slot > Math.ceil(slotCount / 2)) score -= 3;

  // 7. 教师已有课时少的时段优先
  var totalTeacherSlots = slotCount * 5;
  var usedTeacherSlots = 0;
  for (var d = 1; d <= 5; d++) {
    if (teacherDailyHours[teacherId] && teacherDailyHours[teacherId][d]) {
      usedTeacherSlots += teacherDailyHours[teacherId][d];
    }
  }
  var teacherFreePct = 1 - (usedTeacherSlots / totalTeacherSlots);
  score += teacherFreePct * 5;

  return score;
}

// ============================================================
// 冲突原因解释
// ============================================================

function _explainConflict(course, session, teacherGrid, classGrid, roomGrid, roomMap, classMap, weekdays, slotCount) {
  var classIds = course.classIds || [];
  var requireRoomType = course.requireRoomType || course.requiredRoomType || '';
  var teacherId = course.teacherId;

  var teacherAvail = false;
  for (var d = 1; d <= weekdays && !teacherAvail; d++) {
    for (var s = 1; s <= slotCount && !teacherAvail; s++) {
      if (session.isConsecutive && s + 1 > slotCount) continue;
      if (teacherGrid[teacherId] && teacherGrid[teacherId][d] && teacherGrid[teacherId][d][s]) {
        if (!session.isConsecutive || teacherGrid[teacherId][d][s + 1]) {
          teacherAvail = true;
        }
      }
    }
  }
  if (!teacherAvail) return '教师所有可用时段均已被占用';

  var classAvail = false;
  for (var ci = 0; ci < classIds.length && !classAvail; ci++) {
    var cid = classIds[ci];
    outer: for (var d2 = 1; d2 <= weekdays && !classAvail; d2++) {
      for (var s2 = 1; s2 <= slotCount && !classAvail; s2++) {
        if (session.isConsecutive && s2 + 1 > slotCount) continue;
        if (classGrid[cid] && classGrid[cid][d2] && classGrid[cid][d2][s2]) {
          if (!session.isConsecutive || classGrid[cid][d2][s2 + 1]) {
            classAvail = true;
          }
        }
      }
    }
  }
  if (!classAvail) {
    var cn = classIds.map(function(cid) {
      var c = classMap[cid];
      return c ? (c.major || '') + (c.className || '') : cid;
    }).join('、');
    return '班级[' + cn + ']所有时段均已被占用';
  }

  var roomAvail = false;
  var roomIds = Object.keys(roomMap);
  for (var ri = 0; ri < roomIds.length && !roomAvail; ri++) {
    var room = roomMap[roomIds[ri]];
    if (requireRoomType && room.type !== requireRoomType) continue;
    outer2: for (var d3 = 1; d3 <= weekdays && !roomAvail; d3++) {
      for (var s3 = 1; s3 <= slotCount && !roomAvail; s3++) {
        if (session.isConsecutive && s3 + 1 > slotCount) continue;
        if (roomGrid[room.id] && roomGrid[room.id][d3] && roomGrid[room.id][d3][s3]) {
          if (!session.isConsecutive || roomGrid[room.id][d3][s3 + 1]) {
            roomAvail = true;
          }
        }
      }
    }
  }
  if (!roomAvail) {
    if (requireRoomType) return '需要"' + requireRoomType + '"类型的教室所有时段均被锁定';
    return '所有教室的可用时段均已被占用';
  }

  return '时段资源竞争激烈，建议减少课程周课时或调整禁排时间';
}

// ============================================================
// 工具函数
// ============================================================

function normalizeSlots(slots) {
  return normalizeSlotKeys(slots);
}

module.exports = {
  generateSchedule: generateSchedule,
  detectConflicts: detectConflicts,
  preValidate: preValidate,
  normalizeSlots: normalizeSlotKeys,
  /** 教室分配模式常量 */
  ROOM_MODE_DISTRIBUTED: 'distributed',
  ROOM_MODE_CONCENTRATED: 'concentrated'
};
