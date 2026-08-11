import '../setup/testEnv.js'
import request from 'supertest'
import app from '../../src/server.js'

/** POST /api/m2m/tracking — o endpoint que o recetor LoRa da praia usa. */
export const postBatch = (body) =>
  request(app).post('/api/m2m/tracking').set('x-api-key', process.env.M2M_API_KEY).send(body)

/** PUT /api/sessions/:id/end — fecho de sessão (calcula métricas e ondas). */
export const endSession = (sessionId, token) =>
  request(app).put(`/api/sessions/${sessionId}/end`).set('Authorization', `Bearer ${token}`).send({})

/**
 * Constrói pontos GPS com timestamps espaçados de `stepSec` a partir de `startAt`.
 * `points` é uma lista de [lat, lng] ou [lat, lng, speedKmh].
 */
export const buildPoints = (startAt, stepSec, points) =>
  points.map(([latitude, longitude, speed], i) => ({
    latitude,
    longitude,
    timestamp: new Date(startAt.getTime() + i * stepSec * 1000).toISOString(),
    ...(speed === undefined ? {} : { speed }),
  }))

export { app, request }
