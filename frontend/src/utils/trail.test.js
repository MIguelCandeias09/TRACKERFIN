import { describe, it, expect } from 'vitest'
import { appendTrailPoint, decimateTrail, MAX_TRAIL_POINTS } from './trail'

describe('decimateTrail', () => {
  it('larga um ponto em cada dois', () => {
    const trail = [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4]]
    expect(decimateTrail(trail)).toEqual([[0, 0], [2, 2], [4, 4]])
  })

  // As pontas são o que não pode escorregar: o início da sessão e a posição
  // mais recente. Perder a última seria mostrar o surfista onde ele já não está.
  it('preserva sempre o primeiro e o último ponto', () => {
    const trail = [[0, 0], [1, 1], [2, 2], [3, 3]]
    const out = decimateTrail(trail)
    expect(out[0]).toEqual([0, 0])
    expect(out[out.length - 1]).toEqual([3, 3])
  })

  it('não mexe em trilhos demasiado curtos para decimar', () => {
    expect(decimateTrail([])).toEqual([])
    expect(decimateTrail([[0, 0]])).toEqual([[0, 0]])
    expect(decimateTrail([[0, 0], [1, 1]])).toEqual([[0, 0], [1, 1]])
  })

  it('reduz o comprimento para cerca de metade', () => {
    const trail = Array.from({ length: 1000 }, (_, i) => [i, i])
    expect(decimateTrail(trail).length).toBeLessThanOrEqual(501)
    expect(decimateTrail(trail).length).toBeGreaterThanOrEqual(500)
  })
})

describe('appendTrailPoint', () => {
  it('acrescenta pontos abaixo do teto', () => {
    expect(appendTrailPoint([], [1, 2])).toEqual([[1, 2]])
    expect(appendTrailPoint([[1, 2]], [3, 4])).toEqual([[1, 2], [3, 4]])
  })

  // Um GPS parado repete a mesma coordenada. Devolver a mesma referência
  // evita re-render e evita encher o trilho de pontos idênticos.
  it('ignora um ponto igual ao último, mantendo a referência', () => {
    const trail = [[1, 2]]
    expect(appendTrailPoint(trail, [1, 2])).toBe(trail)
  })

  it('rejeita coordenadas malformadas sem rebentar', () => {
    const trail = [[1, 2]]
    expect(appendTrailPoint(trail, null)).toBe(trail)
    expect(appendTrailPoint(trail, [1])).toBe(trail)
    expect(appendTrailPoint(trail, [NaN, 2])).toBe(trail)
    expect(appendTrailPoint(trail, [1, undefined])).toBe(trail)
  })

  it('nunca ultrapassa o teto', () => {
    let trail = []
    for (let i = 0; i < 5000; i++) {
      trail = appendTrailPoint(trail, [i, i])
      expect(trail.length).toBeLessThanOrEqual(MAX_TRAIL_POINTS)
    }
  })

  // A regressão que isto tranca: com `slice(-1000)` o início da sessão
  // desaparecia passados ~17 minutos a 1 Hz. Decimar mantém a extensão toda.
  it('mantém o início da sessão depois de decimar', () => {
    let trail = []
    for (let i = 0; i < 5000; i++) trail = appendTrailPoint(trail, [i, i])

    expect(trail[0]).toEqual([0, 0])
    expect(trail[trail.length - 1]).toEqual([4999, 4999])
  })

  it('mantém os pontos por ordem cronológica', () => {
    let trail = []
    for (let i = 0; i < 3000; i++) trail = appendTrailPoint(trail, [i, i])

    for (let i = 1; i < trail.length; i++) {
      expect(trail[i][0]).toBeGreaterThan(trail[i - 1][0])
    }
  })

  it('respeita um teto passado explicitamente', () => {
    let trail = []
    for (let i = 0; i < 100; i++) trail = appendTrailPoint(trail, [i, i], 10)
    expect(trail.length).toBeLessThanOrEqual(10)
  })
})
