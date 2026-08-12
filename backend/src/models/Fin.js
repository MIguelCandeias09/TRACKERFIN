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
    // FK sem índice: o Postgres não os cria sozinho, e sem ele um DELETE em
    // `users` faz seq scan desta tabela para validar a chave.
    { fields: ['user_id'], name: 'fins_user_id' },
  ],
})

export default Fin
