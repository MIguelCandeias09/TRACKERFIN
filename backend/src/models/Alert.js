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
  // Criados pela migration 20260813000000; declarados aqui para o sync() de
  // desenvolvimento produzir o mesmo schema.
  indexes: [
    // Cooldown do alerta de bateria: corre uma vez por batch com bateria fraca.
    // Cobre também a FK `session_id` como prefixo esquerdo.
    { fields: ['session_id', 'type', 'created_at'], name: 'alerts_session_id_type_created_at' },
    { fields: ['created_at'], name: 'alerts_created_at' },
    { fields: ['user_id'], name: 'alerts_user_id' },
    { fields: ['safe_zone_id'], name: 'alerts_safe_zone_id' },
    { fields: ['location'], using: 'GIST', name: 'alerts_location_gist' },
  ],
})

export default Alert
