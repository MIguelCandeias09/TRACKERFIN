import { DataTypes } from 'sequelize'
import sequelize from '../config/database.js'

const Alert = sequelize.define('Alert', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  sessionId: {
    type: DataTypes.INTEGER,
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  safeZoneId: {
    type: DataTypes.INTEGER,
  },
  type: {
    type: DataTypes.ENUM('zone_exit', 'zone_enter', 'device_disconnect', 'low_battery', 'sos'),
    allowNull: false,
  },
  message: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  location: {
    type: DataTypes.GEOMETRY('POINT', 4326),
  },
  isRead: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  notifiedAt: {
    type: DataTypes.DATE,
  },
}, {
  tableName: 'alerts',
  underscored: true,
})

export default Alert
