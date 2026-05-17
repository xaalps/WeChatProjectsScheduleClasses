/**
 * 数据导入导出模块
 * 支持：教师、班级、教室、课程的 JSON/CSV 导入导出
 */

var db = require('./db.js');

// 导出类型定义
var TYPE_TEACHERS = 'teachers';
var TYPE_CLASSES = 'classes';
var TYPE_ROOMS = 'rooms';
var TYPE_COURSES = 'courses';

/**
 * 导出指定类型数据为 JSON
 */
function exportAsJson(type) {
  var data;
  switch (type) {
    case TYPE_TEACHERS: data = db.getAll('teacher'); break;
    case TYPE_CLASSES:  data = db.getAll('class'); break;
    case TYPE_ROOMS:    data = db.getAll('room'); break;
    case TYPE_COURSES:  data = db.getAll('course'); break;
    default: return null;
  }
  return data || [];
}

/**
 * 导入 JSON 数据（追加或覆盖模式）
 * mode: 'merge' | 'replace'
 */
function importData(type, jsonData, mode) {
  if (!jsonData || !Array.isArray(jsonData)) {
    return { success: false, message: '数据格式错误，需为数组' };
  }
  if (jsonData.length === 0) {
    return { success: false, message: '数据为空' };
  }

  var dbKey;
  switch (type) {
    case TYPE_TEACHERS: dbKey = 'teachers'; break;
    case TYPE_CLASSES:  dbKey = 'classes'; break;
    case TYPE_ROOMS:    dbKey = 'rooms'; break;
    case TYPE_COURSES:  dbKey = 'courses'; break;
    default: return { success: false, message: '未知数据类型' };
  }

  var count = 0;
  if (mode === 'replace') {
    // 清除旧数据
    var existing = db.getAll(dbKey) || [];
    existing.forEach(function(item) {
      db.remove(dbKey, item.id);
    });
    // 逐条写入
    jsonData.forEach(function(item) {
      // 确保有 id
      if (!item.id) item.id = 'import_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
      db.save(dbKey, item);
      count++;
    });
  } else {
    // 合并模式：跳过已存在 id，插入新的
    jsonData.forEach(function(item) {
      if (!item.id) item.id = 'import_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
      var existing = db.get(dbKey, item.id);
      if (!existing) {
        db.save(dbKey, item);
        count++;
      }
    });
  }

  return { success: true, count: count, mode: mode };
}

/**
 * 导出为 CSV 字符串（教师/班级/教室用）
 */
function exportAsCsv(type) {
  var headers = [];
  var rows = [];

  switch (type) {
    case TYPE_TEACHERS:
      headers = ['id', 'name', 'department', 'maxDailyHours', 'maxWeeklyHours', 'forbiddenSlots'];
      var teachers = db.getAll('teachers') || [];
      rows = teachers.map(function(t) {
        var slots = (t.forbiddenSlots || []).map(function(s) {
          return typeof s === 'string' ? s : (s.day + '-' + s.slot);
        }).join(';');
        return [t.id || '', t.name || '', t.department || '', t.maxDailyHours || 8, t.maxWeeklyHours || 20, slots];
      });
      break;
    case TYPE_CLASSES:
      headers = ['id', 'name', 'major', 'grade', 'studentCount', 'forbiddenSlots'];
      var classes = db.getAll('classes') || [];
      rows = classes.map(function(c) {
        var slots = (c.forbiddenSlots || []).map(function(s) {
          return typeof s === 'string' ? s : (s.day + '-' + s.slot);
        }).join(';');
        // name 字段由 major+className 合成
        return [c.id || '', (c.major || '') + (c.className || ''), c.major || '', c.grade || '', c.studentCount || 0, slots];
      });
      break;
    case TYPE_ROOMS:
      headers = ['id', 'name', 'building', 'roomNumber', 'capacity', 'type', 'lockedSlots'];
      var rooms = db.getAll('rooms') || [];
      rows = rooms.map(function(r) {
        var slots = (r.lockedSlots || []).map(function(s) {
          return typeof s === 'string' ? s : (s.day + '-' + s.slot);
        }).join(';');
        return [r.id || '', (r.building || '') + (r.roomNumber || ''), r.building || '', r.roomNumber || '', r.capacity || 40, r.type || '', slots];
      });
      break;
    case TYPE_COURSES:
      headers = ['id', 'name', 'teacherId', 'classIds', 'weeklyHours', 'needConsecutive', 'requireRoomType', 'teachingWeeks'];
      var courses = db.getAll('courses') || [];
      rows = courses.map(function(c) {
        return [
          c.id || '',
          c.name || '',
          c.teacherId || '',
          (c.classIds || []).join(';'),
          c.weeklyHours || 2,
          c.needConsecutive ? '1' : '0',
          c.requireRoomType || '',
          (c.teachingWeeks || []).join(';')
        ];
      });
      break;
    default:
      return null;
  }

  // 构建 CSV
  var csv = headers.join(',') + '\n';
  rows.forEach(function(row) {
    csv += row.map(function(cell) {
      var str = String(cell);
      // 包围含逗号、引号或换行的字段
      if (str.indexOf(',') !== -1 || str.indexOf('"') !== -1 || str.indexOf('\n') !== -1) {
        return '"' + str.replace(/"/g, '""') + '"';
      }
      return str;
    }).join(',') + '\n';
  });
  return csv;
}

/**
 * 导入 CSV 数据
 */
function importFromCsv(type, csvText) {
  var lines = csvText.split('\n').filter(function(l) { return l.trim(); });
  if (lines.length < 2) return { success: false, message: 'CSV 数据不足' };

  var headerLine = lines[0];
  var headers = parseCsvLine(headerLine);
  var data = [];

  for (var i = 1; i < lines.length; i++) {
    var values = parseCsvLine(lines[i]);
    var obj = {};
    headers.forEach(function(h, idx) {
      obj[h.trim()] = values[idx] || '';
    });
    // 自动生成 id
    obj.id = obj.id || ('import_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6));
    data.push(obj);
  }

  // 转换字段
  data.forEach(function(item) {
    // forbbiddenSlots/lockedSlots: "1-1;2-3" → ['1-1', '2-3']
    if (item.forbiddenSlots) {
      item.forbiddenSlots = item.forbiddenSlots.split(';').filter(Boolean);
    }
    if (item.lockedSlots) {
      item.lockedSlots = item.lockedSlots.split(';').filter(Boolean);
    }
    // classIds: "c001;c002" → ['c001', 'c002']
    if (item.classIds) {
      item.classIds = item.classIds.split(';').filter(Boolean);
    }
    // teachingWeeks: "1;3;5" → [1, 3, 5]
    if (item.teachingWeeks) {
      item.teachingWeeks = item.teachingWeeks.split(';').filter(Boolean).map(Number);
    }
    // bools
    if (item.needConsecutive !== undefined) {
      item.needConsecutive = item.needConsecutive === '1' || item.needConsecutive === 'true';
    }
    // numbers
    if (item.maxDailyHours) item.maxDailyHours = Number(item.maxDailyHours);
    if (item.maxWeeklyHours) item.maxWeeklyHours = Number(item.maxWeeklyHours);
    if (item.studentCount) item.studentCount = Number(item.studentCount);
    if (item.capacity) item.capacity = Number(item.capacity);
    if (item.weeklyHours) item.weeklyHours = Number(item.weeklyHours);
    // name 由 major+className 合成或 building+roomNumber 合成
    if (type === TYPE_CLASSES && !item.name) {
      item.name = (item.major || '') + (item.className || '');
    }
    if (type === TYPE_ROOMS && !item.name) {
      item.name = (item.building || '') + (item.roomNumber || '');
    }
  });

  return importData(type, data, 'merge');
}

// 简单 CSV 行解析（处理引号包围的字段）
function parseCsvLine(line) {
  var result = [];
  var current = '';
  var inQuote = false;
  for (var i = 0; i < line.length; i++) {
    var ch = line[i];
    if (ch === '"') {
      if (inQuote && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuote = !inQuote;
      }
    } else if (ch === ',' && !inQuote) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

/**
 * 生成导入模板 CSV
 */
function generateTemplate(type) {
  return exportAsCsv(type); // 用空数据生成表头
}

module.exports = {
  TYPE_TEACHERS: TYPE_TEACHERS,
  TYPE_CLASSES: TYPE_CLASSES,
  TYPE_ROOMS: TYPE_ROOMS,
  TYPE_COURSES: TYPE_COURSES,
  exportAsJson: exportAsJson,
  exportAsCsv: exportAsCsv,
  importData: importData,
  importFromCsv: importFromCsv,
  generateTemplate: generateTemplate
};