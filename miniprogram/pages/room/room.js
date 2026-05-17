const db = require('../../utils/db.js')
const util = require('../../utils/util.js')

const ROOM_TYPE_MAP = {
  '普通教室': 'tag-blue',
  '多媒体教室': 'tag-green',
  '实验室': 'tag-orange'
}

Page({
  data: {
    rooms: [],
    totalCount: 0
  },

  onLoad() {
    this.loadRooms()
  },

  onShow() {
    this.loadRooms()
  },

  onPullDownRefresh() {
    this.loadRooms()
    wx.stopPullDownRefresh()
  },

  loadRooms() {
    const rooms = db.getAll('rooms') || []
    rooms.forEach(r => {
      r.tagClass = ROOM_TYPE_MAP[r.type] || 'tag-blue'
    })
    this.setData({ rooms, totalCount: rooms.length })
  },

  onAddRoom() {
    wx.navigateTo({ url: '/pages/room-edit/room-edit' })
  },

  onRoomTap(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/room-edit/room-edit?id=${id}` })
  },

  onDeleteRoom(e) {
    const id = e.currentTarget.dataset.id
    const room = this.data.rooms.find(r => r.id === id)
    wx.showModal({
      title: '确认删除',
      content: `确定要删除教室"${room.number}"吗？`,
      success: (res) => {
        if (res.confirm) {
          db.remove('rooms', id)
          this.loadRooms()
          util.showToast('删除成功')
        }
      }
    })
  }
})