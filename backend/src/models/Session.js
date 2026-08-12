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
  // Criados pela migration 20260813000000; declarados aqui para o sync() de
  // desenvolvimento produzir o mesmo schema.
  indexes: [
    // Caminho quente da ingestão: uma vez por batch de cada quilha. Cobre
    // também a FK `fin_id` como prefixo esquerdo.
    { fields: ['fin_id', 'status'], name: 'sessions_fin_id_status' },
    { fields: ['user_id'], name: 'sessions_user_id' },
    { fields: ['safe_zone_id'], name: 'sessions_safe_zone_id' },
    { fields: ['start_location'], using: 'GIST', name: 'sessions_start_location_gist' },
    // Uma quilha não pode ter duas sessões ATIVAS ao mesmo tempo. Parcial: as
    // sessões terminadas não são restringidas, e são a esmagadora maioria.
    // É esta constraint que fecha a corrida do check-then-create em
    // startSession — ver sessionController.js.
    {
      fields: ['fin_id'],
      unique: true,
      where: { status: 'active' },
      name: 'sessions_fin_id_ativa_uq',
    },
  ],
})

export default Session
