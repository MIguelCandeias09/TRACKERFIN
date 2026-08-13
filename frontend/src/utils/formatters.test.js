import { describe, it, expect } from 'vitest'
import { formatDuration, formatInterval, formatSpeed } from './formatters'

/**
 * Estes testes existem por causa de um erro que passa despercebido a olho:
 * havia quatro `formatDuration` com três contratos (ms, segundos, par de
 * datas) e todos produziam strings plausíveis. `1h 30m` está certo em
 * qualquer um deles — só um teste distingue "90 minutos" de "90 segundos".
 */

describe('formatDuration', () => {
  it('mostra segundos abaixo do minuto', () => {
    expect(formatDuration(0)).toBe('0s')
    expect(formatDuration(1_000)).toBe('1s')
    expect(formatDuration(59_999)).toBe('59s')
  })

  it('mostra minutos entre o minuto e a hora', () => {
    expect(formatDuration(60_000)).toBe('1m')
    expect(formatDuration(90_000)).toBe('1m')
    expect(formatDuration(59 * 60_000)).toBe('59m')
  })

  it('mostra horas e minutos a partir da hora', () => {
    expect(formatDuration(3_600_000)).toBe('1h 0m')
    expect(formatDuration(3_600_000 + 14 * 60_000)).toBe('1h 14m')
    expect(formatDuration(25 * 3_600_000)).toBe('25h 0m')
  })

  // A unidade canónica é o milissegundo. Se alguém passar segundos por
  // engano, 5400 (1h30 em segundos) tem de dar 5s e não 1h 30m — é
  // exactamente esta confusão que o teste está aqui para apanhar.
  it('interpreta a entrada como milissegundos, não segundos', () => {
    expect(formatDuration(5_400)).toBe('5s')
  })

  it('devolve — para entradas não calculáveis', () => {
    expect(formatDuration(NaN)).toBe('—')
    expect(formatDuration(-1)).toBe('—')
    expect(formatDuration(undefined)).toBe('—')
    expect(formatDuration(Infinity)).toBe('—')
  })
})

describe('formatInterval', () => {
  it('calcula a duração entre dois instantes', () => {
    expect(formatInterval('2026-08-12T10:00:00Z', '2026-08-12T11:30:00Z')).toBe('1h 30m')
    expect(formatInterval('2026-08-12T10:00:00Z', '2026-08-12T10:45:00Z')).toBe('45m')
  })

  it('aceita Date e números além de strings', () => {
    const start = new Date('2026-08-12T10:00:00Z')
    const end = new Date('2026-08-12T12:00:00Z')
    expect(formatInterval(start, end)).toBe('2h 0m')
    expect(formatInterval(start.getTime(), end.getTime())).toBe('2h 0m')
  })

  // Uma sessão a decorrer não tem endTime — não pode render "NaN" nem 0
  it('devolve — quando falta uma das pontas', () => {
    expect(formatInterval('2026-08-12T10:00:00Z', null)).toBe('—')
    expect(formatInterval(null, '2026-08-12T10:00:00Z')).toBe('—')
    expect(formatInterval(undefined, undefined)).toBe('—')
  })

  it('devolve — para datas inválidas', () => {
    expect(formatInterval('não é uma data', '2026-08-12T10:00:00Z')).toBe('—')
  })

  it('devolve — se o fim for anterior ao início', () => {
    expect(formatInterval('2026-08-12T11:00:00Z', '2026-08-12T10:00:00Z')).toBe('—')
  })
})

describe('formatSpeed', () => {
  it('formata com uma casa decimal', () => {
    expect(formatSpeed(0)).toBe('0.0 km/h')
    expect(formatSpeed(12.34)).toBe('12.3 km/h')
    expect(formatSpeed(12.36)).toBe('12.4 km/h')
  })

  // `toFixed` arredonda sobre o valor binário, não sobre o decimal escrito no
  // código: 12.35 é guardado como 12.3499999..., portanto desce em vez de
  // subir. Não é um bug, é vírgula flutuante — fica registado para o próximo
  // que olhar para um 12.3 no ecrã e o achar errado. Para velocidades de surf
  // a diferença é irrelevante; se um dia for precisa exatidão decimal, é aqui
  // que ela tem de ser tratada.
  it('arredonda sobre o valor binário nos empates (quirk do toFixed)', () => {
    expect(formatSpeed(12.35)).toBe('12.3 km/h')
  })

  // `speed: 0` significa "parado", não "leitura em falta" — a mesma distinção
  // que a Vaga 3 corrigiu no backend. Zero tem de aparecer, não virar "—".
  it('distingue zero de valor em falta', () => {
    expect(formatSpeed(0)).toBe('0.0 km/h')
    expect(formatSpeed(null)).toBe('—')
    expect(formatSpeed(undefined)).toBe('—')
  })
})
