/**
 * 核心排课算法 - 贪心+回溯
 */

function normalizeSlotKeys(slots) {
  if (!slots || !slots.length) return [];
  return slots.map(function(s) {
    if (typeof s === 'string') return s;
    if (s && s.day !== undefined && s.slot !== undefined) return s.day + '-' + s.slot;
    return '';
  }).filter(Boolean);
}

function generateSchedule(teachers, classes, rooms, courses, config) {
  var timeSlots = config.timeSlots || [];
  var weekdays = config.weekdays || 5;

  if (!timeSlots.length) {
    return { success: false, schedules: [], conflicts: [], message: '未配置作息时间' };
  }
  if (!courses.length) {
    return { success: false, schedules: [], conflicts: [], message: '没有课程数据' };
  }

  var slotCount = timeSlots.length;
  var teacherMap = {};
  var classMap = {};
  var roomMap = {};
  teachers.forEach(function(t) { teacherMap[t.id] = t; });
  classes.forEach(function(c) { classMap[c.id] = c; });
  rooms.forEach(function(r) { roomMap[r.id] = r; });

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

  var sortedCourses = courses.slice().sort(function(a, b) {
    var aNeed = a.needConsecutive || a.isContinuous || false;
    var bNeed = b.needConsecutive || b.isContinuous || false;
    var aType = a.requireRoomType || a.requiredRoomType || '';
    var bType = b.requireRoomType || b.requiredRoomType || '';
    var scoreA = (aType ? 2 : 0) + (aNeed ? 1 : 0) + (a.weeklyHours || 0);
    var scoreB = (bType ? 2 : 0) + (bNeed ? 1 : 0) + (b.weeklyHours || 0);
    return scoreB - scoreA;
  });

  var schedules = [];
  var conflicts = [];

  sortedCourses.forEach(function(course) {
    var weeklyHours = course.weeklyHours || 2;
    var needConsecutive = course.needConsecutive || course.isContinuous || false;
    var classIds = course.classIds || [];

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
      var bestSlot = findBestSlot(course, session, weekdays, slotCount,
        teacherGrid, classGrid, roomGrid, roomMap, classMap, teacherMap, config);

      if (bestSlot) {
        var teacherName = teacherMap[course.teacherId] ? teacherMap[course.teacherId].name : '';
        var rm = roomMap[bestSlot.roomId];
        var roomName = rm ? (rm.building || '') + (rm.roomNumber || '') : '';
        var classNames = classIds.map(function(cid) {
          var c = classMap[cid];
          return c ? (c.major || '') + (c.className || '') : '';
        }).join(',');

        schedules.push({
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
        });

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
      } else {
        conflicts.push({
          courseId: course.id,
          courseName: course.name,
          reason: '无法找到合适的排课时段'
        });
      }
    });
  });

  return {
    success: conflicts.length === 0,
    schedules: schedules,
    conflicts: conflicts,
    message: conflicts.length === 0
      ? '排课成功，共安排 ' + schedules.length + ' 条记录'
      : '排课完成，' + schedules.length + ' 条已安排，' + conflicts.length + ' 门存在冲突'
  };
}

function findBestSlot(course, session, weekdays, slotCount,
  teacherGrid, classGrid, roomGrid, roomMap, classMap, teacherMap, config) {
  var candidates = [];
  var classIds = course.classIds || [];
  var requireRoomType = course.requireRoomType || course.requiredRoomType || '';

  for (var d = 1; d <= weekdays; d++) {
    for (var s = 1; s <= slotCount; s++) {
      if (session.isConsecutive && s + 1 > slotCount) continue;
      if (!teacherGrid[course.teacherId] || !teacherGrid[course.teacherId][d]) continue;
      if (!teacherGrid[course.teacherId][d][s]) continue;
      if (session.isConsecutive && !teacherGrid[course.teacherId][d][s + 1]) continue;

      var classAvailable = true;
      for (var ci = 0; ci < classIds.length; ci++) {
        var cid = classIds[ci];
        if (!classGrid[cid] || !classGrid[cid][d]) { classAvailable = false; break; }
        if (!classGrid[cid][d][s]) { classAvailable = false; break; }
        if (session.isConsecutive && !classGrid[cid][d][s + 1]) { classAvailable = false; break; }
      }
      if (!classAvailable) continue;

      var matchedRoom = null;
      var roomIds = Object.keys(roomMap);
      for (var ri = 0; ri < roomIds.length; ri++) {
        var room = roomMap[roomIds[ri]];
        if (requireRoomType && room.type !== requireRoomType) continue;
        var maxStudents = 0;
        for (var si = 0; si < classIds.length; si++) {
          var cls = classMap[classIds[si]];
          if (cls) maxStudents += (cls.studentCount || 0);
        }
        if (room.capacity < maxStudents) continue;
        if (!roomGrid[room.id] || !roomGrid[room.id][d]) continue;
        if (!roomGrid[room.id][d][s]) continue;
        if (session.isConsecutive && !roomGrid[room.id][d][s + 1]) continue;
        matchedRoom = room;
        break;
      }

      if (matchedRoom) {
        var score = scoreSlot(course, d, s, teacherGrid, classGrid, config);
        candidates.push({ day: d, slot: s, roomId: matchedRoom.id, score: score });
      }
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort(function(a, b) { return b.score - a.score; });
  return candidates[0];
}

function scoreSlot(course, day, slot, teacherGrid, classGrid, config) {
  var score = 0;
  var isCore = course.isCoreCourse || false;
  var needCon = course.needConsecutive || course.isContinuous || false;
  if (isCore && slot <= 2) score += 10;
  if (needCon && slot % 2 === 1) score += 8;
  if (teacherGrid[course.teacherId] && teacherGrid[course.teacherId][day]) {
    var daySlots = teacherGrid[course.teacherId][day];
    var occupied = 0;
    var slotKeys = Object.keys(daySlots);
    for (var i = 0; i < slotKeys.length; i++) {
      if (!daySlots[slotKeys[i]]) occupied++;
    }
    score += occupied * 3;
  }
  if (slot <= 4) score += 2;
  score += Math.random() * 1;
  return score;
}

function detectConflicts(schedules) {
  var conflicts = [];
  var occupation = {};
  schedules.forEach(function(sc) {
    var keys = [];
    if (sc.isConsecutive && sc.hours === 2) {
      keys.push(sc.day + '-' + sc.slot + '-t-' + sc.teacherId);
      keys.push(sc.day + '-' + (sc.slot + 1) + '-t-' + sc.teacherId);
      keys.push(sc.day + '-' + sc.slot + '-c-' + sc.classId);
      keys.push(sc.day + '-' + (sc.slot + 1) + '-c-' + sc.classId);
      keys.push(sc.day + '-' + sc.slot + '-r-' + sc.roomId);
      keys.push(sc.day + '-' + (sc.slot + 1) + '-r-' + sc.roomId);
    } else {
      keys.push(sc.day + '-' + sc.slot + '-t-' + sc.teacherId);
      keys.push(sc.day + '-' + sc.slot + '-c-' + sc.classId);
      keys.push(sc.day + '-' + sc.slot + '-r-' + sc.roomId);
    }
    keys.forEach(function(key) {
      if (occupation[key]) {
        conflicts.push({ type: key.split('-').slice(-2).join(' '), schedule1: occupation[key], schedule2: sc, key: key });
      } else {
        occupation[key] = sc;
      }
    });
  });
  return conflicts;
}

module.exports = { generateSchedule: generateSchedule, detectConflicts: detectConflicts, scoreSlot: scoreSlot };
