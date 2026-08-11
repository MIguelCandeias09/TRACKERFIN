import '../setup/testEnv.js'
import jwt from 'jsonwebtoken'
import { User, Fin, Session, SafeZone } from '../../src/models/index.js'

let seq = 0
const uniq = () => `${Date.now()}-${++seq}`

export const createUser = async (overrides = {}) =>
  User.create({
    name: 'Surfista de Teste',
    email: `surfista-${uniq()}@teste.local`,
    password: 'password123',
    ...overrides,
  })

/** Token Bearer aceite pelo middleware `authenticate` (payload { id }). */
export const authToken = (user) =>
  jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '1h' })

export const createFin = async (user, overrides = {}) =>
  Fin.create({
    finUid: `FIN-TEST-${uniq()}`,
    userId: user.id,
    name: 'Quilha de teste',
    ...overrides,
  })

/**
 * Zona de perigo quadrada centrada em (lat, lng), com `halfSide` graus de meia-aresta.
 * O polígono é fechado (primeiro ponto === último), como o PostGIS exige.
 */
export const createDangerZone = async ({ lat, lng, halfSide = 0.002, ...overrides } = {}) => {
  const ring = [
    [lng - halfSide, lat - halfSide],
    [lng + halfSide, lat - halfSide],
    [lng + halfSide, lat + halfSide],
    [lng - halfSide, lat + halfSide],
    [lng - halfSide, lat - halfSide],
  ]
  return SafeZone.create({
    userId: null,
    name: `Zona de perigo ${uniq()}`,
    geometry: {
      type: 'Polygon',
      coordinates: [ring],
      crs: { type: 'name', properties: { name: 'EPSG:4326' } },
    },
    isActive: true,
    alertsEnabled: true,
    ...overrides,
  })
}

export const createActiveSession = async ({ user, fin, zone = null, ...overrides } = {}) =>
  Session.create({
    userId: user.id,
    finId: fin.id,
    safeZoneId: zone ? zone.id : null,
    startTime: new Date(),
    status: 'active',
    ...overrides,
  })

/**
 * Cenário base: utilizador + quilha + (opcionalmente) zona de perigo + sessão ativa.
 */
export const setupScenario = async ({ withZone = false, zoneAt } = {}) => {
  const user = await createUser()
  const fin = await createFin(user)
  const zone = withZone ? await createDangerZone(zoneAt) : null
  const session = await createActiveSession({ user, fin, zone })
  return { user, fin, zone, session, token: authToken(user) }
}
