import User from './User.js'
import Fin from './Fin.js'
import Session from './Session.js'
import TrackingPoint from './TrackingPoint.js'
import SafeZone from './SafeZone.js'
import Alert from './Alert.js'

/**
 * === Associations ===
 *
 * O `onDelete` está declarado explicitamente em todas elas. Não é decoração: em
 * desenvolvimento o `sequelize.sync({ alter })` corre a cada arranque e recria
 * as chaves estrangeiras a partir DESTAS declarações. Sem elas aqui, o sync
 * reverteria em silêncio o que a migration 20260813000100 decidiu, e a base de
 * dados de desenvolvimento deixaria de descrever a mesma coisa que produção.
 *
 * As ações abaixo são as mesmas da migration. Se uma mudar, a outra tem de
 * mudar no mesmo commit.
 */

// User <-> Fin — a quilha é hardware: sobrevive ao dono e fica por emparelhar.
User.hasMany(Fin, { foreignKey: 'userId', as: 'fins', onDelete: 'SET NULL', onUpdate: 'CASCADE' })
Fin.belongsTo(User, { foreignKey: 'userId', as: 'user' })

// User <-> Session — RESTRICT: apagar uma pessoa não pode apagar em silêncio o
// histórico de sessões dela (e, em cascata, os pontos de GPS e os alertas).
User.hasMany(Session, { foreignKey: 'userId', as: 'sessions', onDelete: 'RESTRICT', onUpdate: 'CASCADE' })
Session.belongsTo(User, { foreignKey: 'userId', as: 'user' })

// Fin <-> Session — RESTRICT pela mesma razão: retirar uma quilha de circulação
// não pode apagar o histórico de quem a usou.
Fin.hasMany(Session, { foreignKey: 'finId', as: 'sessions', onDelete: 'RESTRICT', onUpdate: 'CASCADE' })
Session.belongsTo(Fin, { foreignKey: 'finId', as: 'fin' })

// Session <-> SafeZone — a sessão sobrevive à zona que a monitorizava.
SafeZone.hasMany(Session, { foreignKey: 'safeZoneId', as: 'sessions', onDelete: 'SET NULL', onUpdate: 'CASCADE' })
Session.belongsTo(SafeZone, { foreignKey: 'safeZoneId', as: 'safeZone' })

// Session <-> TrackingPoint — CASCADE: um ponto de GPS não existe fora da sessão
// a que pertence. É isto que dispensa o `deleteSession` de apagar filhos à mão.
Session.hasMany(TrackingPoint, { foreignKey: 'sessionId', as: 'trackingPoints', onDelete: 'CASCADE', onUpdate: 'CASCADE' })
TrackingPoint.belongsTo(Session, { foreignKey: 'sessionId', as: 'session' })

// User <-> SafeZone — zona sem dono é zona global (userId NULL), estado legítimo.
User.hasMany(SafeZone, { foreignKey: 'userId', as: 'safeZones', onDelete: 'SET NULL', onUpdate: 'CASCADE' })
SafeZone.belongsTo(User, { foreignKey: 'userId', as: 'user' })

// User <-> Alert — RESTRICT: o alerta é registo de um incidente de segurança.
User.hasMany(Alert, { foreignKey: 'userId', as: 'alerts', onDelete: 'RESTRICT', onUpdate: 'CASCADE' })
Alert.belongsTo(User, { foreignKey: 'userId', as: 'user' })

// Session <-> Alert — CASCADE, como os pontos: o alerta pertence à sessão.
Session.hasMany(Alert, { foreignKey: 'sessionId', as: 'alerts', onDelete: 'CASCADE', onUpdate: 'CASCADE' })
Alert.belongsTo(Session, { foreignKey: 'sessionId', as: 'session' })

// SafeZone <-> Alert — SET NULL: apagar a zona não pode apagar o registo de quem
// lá entrou. O alerta perde a referência, não o facto. Ver zoneController.deleteZone,
// que é um caminho que a aplicação executa hoje.
SafeZone.hasMany(Alert, { foreignKey: 'safeZoneId', as: 'alerts', onDelete: 'SET NULL', onUpdate: 'CASCADE' })
Alert.belongsTo(SafeZone, { foreignKey: 'safeZoneId', as: 'safeZone' })

export { User, Fin, Session, TrackingPoint, SafeZone, Alert }
