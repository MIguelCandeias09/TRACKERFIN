import User from './User.js'
import Fin from './Fin.js'
import Session from './Session.js'
import TrackingPoint from './TrackingPoint.js'
import SafeZone from './SafeZone.js'
import Alert from './Alert.js'

// === Associations ===

// User <-> Fin (one user can have many fins)
User.hasMany(Fin, { foreignKey: 'userId', as: 'fins' })
Fin.belongsTo(User, { foreignKey: 'userId', as: 'user' })

// User <-> Session
User.hasMany(Session, { foreignKey: 'userId', as: 'sessions' })
Session.belongsTo(User, { foreignKey: 'userId', as: 'user' })

// Fin <-> Session (one fin can have many sessions over time)
Fin.hasMany(Session, { foreignKey: 'finId', as: 'sessions' })
Session.belongsTo(Fin, { foreignKey: 'finId', as: 'fin' })

// Session <-> SafeZone (session can be monitored within a safe zone)
SafeZone.hasMany(Session, { foreignKey: 'safeZoneId', as: 'sessions' })
Session.belongsTo(SafeZone, { foreignKey: 'safeZoneId', as: 'safeZone' })

// Session <-> TrackingPoint (each session has many GPS points)
Session.hasMany(TrackingPoint, { foreignKey: 'sessionId', as: 'trackingPoints' })
TrackingPoint.belongsTo(Session, { foreignKey: 'sessionId', as: 'session' })

// User <-> SafeZone (user creates safe zones)
User.hasMany(SafeZone, { foreignKey: 'userId', as: 'safeZones' })
SafeZone.belongsTo(User, { foreignKey: 'userId', as: 'user' })

// User <-> Alert
User.hasMany(Alert, { foreignKey: 'userId', as: 'alerts' })
Alert.belongsTo(User, { foreignKey: 'userId', as: 'user' })

// Session <-> Alert
Session.hasMany(Alert, { foreignKey: 'sessionId', as: 'alerts' })
Alert.belongsTo(Session, { foreignKey: 'sessionId', as: 'session' })

// SafeZone <-> Alert
SafeZone.hasMany(Alert, { foreignKey: 'safeZoneId', as: 'alerts' })
Alert.belongsTo(SafeZone, { foreignKey: 'safeZoneId', as: 'safeZone' })

export { User, Fin, Session, TrackingPoint, SafeZone, Alert }
