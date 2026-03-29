import { DataTypes } from 'sequelize'
import sequelize from '../config/database.js'

const Fin = sequelize.define('Fin', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  finUid: {
    type: DataTypes.STRING,
    allowNull: false,
    comment: 'Hardware UID burned into the fin device',
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'NULL means the fin is not paired to any user',
  },
  name: {
    type: DataTypes.STRING,
    comment: 'User-given name, e.g. "A minha quilha azul"',
  },
  status: {
    type: DataTypes.ENUM('active', 'inactive', 'maintenance'),
    defaultValue: 'active',
  },
  batteryLevel: {
    type: DataTypes.INTEGER,
    comment: 'Last known battery percentage (0-100)',
  },
  lastSeenAt: {
    type: DataTypes.DATE,
  },
}, {
  tableName: 'fins',
  underscored: true,
  indexes: [
    { unique: true, fields: ['fin_uid'] },
  ],
})

export default Fin
