import { DataTypes } from 'sequelize'
import sequelize from '../config/database.js'

const SafeZone = sequelize.define('SafeZone', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'Creator of this safe zone. NULL = system/global zone (shared by all users)',
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
  },
  geometry: {
    type: DataTypes.GEOMETRY('POLYGON', 4326),
    allowNull: false,
    comment: 'PostGIS polygon defining the safe zone boundary',
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
  alertsEnabled: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
  alertPush: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
  alertEmail: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
  alertSms: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
}, {
  tableName: 'safe_zones',
  underscored: true,
  // Criados pela migration 20260813000000; declarados aqui para o sync() de
  // desenvolvimento produzir o mesmo schema.
  indexes: [
    { fields: ['user_id'], name: 'safe_zones_user_id' },
    { fields: ['geometry'], using: 'GIST', name: 'safe_zones_geometry_gist' },
  ],
})

export default SafeZone
