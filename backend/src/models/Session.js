import { DataTypes } from 'sequelize'
import sequelize from '../config/database.js'

const Session = sequelize.define('Session', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  finId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  safeZoneId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  startTime: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
  endTime: {
    type: DataTypes.DATE,
  },
  status: {
    type: DataTypes.ENUM('active', 'completed', 'paused'),
    defaultValue: 'active',
  },
  startLocation: {
    type: DataTypes.GEOMETRY('POINT', 4326),
    comment: 'PostGIS point where session started',
  },
  totalDistance: {
    type: DataTypes.FLOAT,
    defaultValue: 0,
    comment: 'Total distance in meters',
  },
  maxSpeed: {
    type: DataTypes.FLOAT,
    defaultValue: 0,
    comment: 'Max speed in km/h',
  },
  avgSpeed: {
    type: DataTypes.FLOAT,
    defaultValue: 0,
    comment: 'Average speed in km/h',
  },
  wavesCaught: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  notes: {
    type: DataTypes.TEXT,
  },
  weatherTemp: {
    type: DataTypes.FLOAT,
    comment: 'Temperature in °C at session end',
  },
  weatherWindSpeed: {
    type: DataTypes.FLOAT,
    comment: 'Wind speed in km/h at session end',
  },
  weatherWindDir: {
    type: DataTypes.FLOAT,
    comment: 'Wind direction in degrees at session end',
  },
  weatherWaveHeight: {
    type: DataTypes.FLOAT,
    comment: 'Wave height in metres at session end',
  },
  weatherSwellHeight: {
    type: DataTypes.FLOAT,
    comment: 'Swell height in metres at session end',
  },
}, {
  tableName: 'sessions',
  underscored: true,
})

export default Session
