import { describe, it, expect } from 'vitest'
import { liveStatus, DEFAULT_STALE_AFTER_MS } from './liveStatus'

const NOW = new Date('2026-08-12T12:00:00Z').getTime()
const secondsAgo = (s) => NOW - s * 1000

describe('liveStatus', () => {
  it('diz "em direto" com socket ligado e dados recentes', () => {
    const s = liveStatus({ isConnected: true, lastUpdateAt: secondsAgo(3), now: NOW })
    expect(s.level).toBe('live')
    expect(s.label).toBe('Em direto')
  })

  // O caso que motivou tudo: o mapa congela mas continua a dizer "Em direto",
  // e quem está a vigiar julga estar a ver a posição atual.
  it('deixa de prometer "em direto" quando os dados param', () => {
    const s = liveStatus({ isConnected: true, lastUpdateAt: secondsAgo(120), now: NOW })
    expect(s.level).toBe('stale')
    expect(s.label).toContain('Sem dados há')
    expect(s.label).toContain('2m')
  })

  it('avisa quando o socket cai, mesmo com dados recentes', () => {
    const s = liveStatus({ isConnected: false, lastUpdateAt: secondsAgo(2), now: NOW })
    expect(s.level).toBe('offline')
    expect(s.label).toContain('Ligação perdida')
  })

  it('diz há quanto tempo foi a última posição quando a ligação cai', () => {
    const s = liveStatus({ isConnected: false, lastUpdateAt: secondsAgo(90), now: NOW })
    expect(s.label).toBe('Ligação perdida · última posição há 1m')
  })

  it('não inventa um tempo quando nunca recebeu nada', () => {
    const s = liveStatus({ isConnected: false, lastUpdateAt: null, now: NOW })
    expect(s.label).toBe('Ligação perdida')
    expect(s.elapsedMs).toBeNull()
  })

  it('distingue "à espera" de "em direto" antes do primeiro dado', () => {
    const s = liveStatus({ isConnected: true, lastUpdateAt: null, now: NOW })
    expect(s.level).toBe('waiting')
    expect(s.label).toBe('À espera de dados')
  })

  // A cadência real é um batch a cada ~10s; o limiar tem de tolerar
  // dois batches e queixar-se ao terceiro.
  it('tolera silêncio até ao limiar e queixa-se logo a seguir', () => {
    const justUnder = liveStatus({
      isConnected: true,
      lastUpdateAt: NOW - DEFAULT_STALE_AFTER_MS,
      now: NOW,
    })
    const justOver = liveStatus({
      isConnected: true,
      lastUpdateAt: NOW - DEFAULT_STALE_AFTER_MS - 1,
      now: NOW,
    })
    expect(justUnder.level).toBe('live')
    expect(justOver.level).toBe('stale')
  })

  it('aceita um limiar próprio (o Posto de Vigilância faz polling de 15s)', () => {
    const s = liveStatus({
      isConnected: true,
      lastUpdateAt: secondsAgo(40),
      now: NOW,
      staleAfterMs: 45_000,
    })
    expect(s.level).toBe('live')
  })
})
