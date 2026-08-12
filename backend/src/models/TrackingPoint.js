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
    // Identidade do ponto: uma sessão não pode ter dois pontos no mesmo instante
    // de GPS. É o que permite deduplicar a ingestão por identidade (via
    // `bulkCreate({ ignoreDuplicates: true })`) em vez de por cursor temporal.
    // Criado pela migration 20260812000000; declarado aqui para o sync() de
    // desenvolvimento produzir o mesmo schema.
    //
    // Serve também os três acessos quentes por sessão (antecessor cronológico,
    // última posição, ordenação em getSession): confirmado por EXPLAIN contra
    // 600k linhas. Os índices soltos em `session_id` e `recorded_at` que aqui
    // estavam eram, respetivamente, prefixo estrito deste e inútil — nada filtra
    // esta tabela só por tempo global. Largados na migration 20260813000000.
    { fields: ['session_id', 'recorded_at'], unique: true, name: 'tracking_points_session_id_recorded_at_uq' },
    { fields: ['location'], using: 'GIST', name: 'tracking_points_location_gist' },
  ],
})

export default TrackingPoint
