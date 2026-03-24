import { DataTypes } from 'sequelize'
import sequelize from '../config/database.js'

const TrackingPoint = sequelize.define('TrackingPoint', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true,
  },
  sessionId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  location: {
    type: DataTypes.GEOMETRY('POINT', 4326),
    allowNull: false,
  },
  speed: {
    type: DataTypes.FLOAT,
    comment: 'Speed in km/h',
  },
  altitude: {
    type: DataTypes.FLOAT,
    comment: 'Altitude in meters',
  },
  recordedAt: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
    comment: 'Timestamp from GPS module',
  },
}, {
  tableName: 'tracking_points',
  underscored: true,
  updatedAt: false,
  indexes: [
    { fields: ['session_id'] },
    { fields: ['recorded_at'] },
  ],
})

export default TrackingPoint
