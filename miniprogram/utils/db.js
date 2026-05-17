/**
 * 数据存储层 — 封装本地存储 CRUD
 */
const STORAGE_PREFIX = 'scheduler_';

const COLLECTIONS = ['teachers', 'classes', 'rooms', 'courses', 'schedules', 'config'];

/**
 * 生成唯一 ID（时间戳 + 4 位随机数）
 */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/**
 * 获取集合的完整 storage key
 */
function _key(collection) {
  return STORAGE_PREFIX + collection;
}

/**
 * 读取整个集合
 */
function getAll(collection) {
  try {
    return wx.getStorageSync(_key(collection)) || [];
  } catch (e) {
    console.error('[db] getAll error:', collection, e);
    return [];
  }
}

/**
 * 按单个 id 查找
 */
function getById(collection, id) {
  const list = getAll(collection);
  return list.find(item => item.id === id) || null;
}

/**
 * 新增一条记录
 */
function add(collection, item) {
  const list = getAll(collection);
  if (!item.id) {
    item.id = generateId();
  }
  list.push(item);
  wx.setStorageSync(_key(collection), list);
  return item;
}

/**
 * 按 id 更新记录（浅合并）
 */
function update(collection, id, data) {
  const list = getAll(collection);
  const index = list.findIndex(item => item.id === id);
  if (index === -1) {
    console.warn('[db] update: not found', collection, id);
    return null;
  }
  list[index] = { ...list[index], ...data, id };
  wx.setStorageSync(_key(collection), list);
  return list[index];
}

/**
 * 按 id 删除记录
 */
function remove(collection, id) {
  let list = getAll(collection);
  list = list.filter(item => item.id !== id);
  wx.setStorageSync(_key(collection), list);
  return true;
}

// ────────────── 排课结果专用 ──────────────

function getScheduleByTeacher(teacherId) {
  return getAll('schedules').filter(s => s.teacherId === teacherId);
}

function getScheduleByClass(classId) {
  return getAll('schedules').filter(s => s.classId === classId);
}

function getScheduleByRoom(roomId) {
  return getAll('schedules').filter(s => s.roomId === roomId);
}

function clearSchedules() {
  wx.setStorageSync(_key('schedules'), []);
}

// ────────────── config 读写 ──────────────

function getConfig() {
  try {
    return wx.getStorageSync(_key('config')) || {};
  } catch (e) {
    return {};
  }
}

function saveConfig(config) {
  wx.setStorageSync(_key('config'), config);
  return config;
}

function getConfigValue(key) {
  var configs = getAll('config') || [];
  for (var i = 0; i < configs.length; i++) {
    if (configs[i].key === key) return configs[i].value;
  }
  return null;
}

module.exports = {
  generateId,
  getAll,
  getById,
  add,
  update,
  remove,
  getScheduleByTeacher,
  getScheduleByClass,
  getScheduleByRoom,
  clearSchedules,
  getConfig,
  saveConfig,
  getConfigValue,
  COLLECTIONS
};
