/**
 * Os quatro chefes. Cada um é uma música com fases: os padrões de ataque são escritos por compasso
 * e disparam em batidas inteiras (ou meias batidas), sempre avisando antes no chão.
 */
import { audio } from './audio'
import type { BossId } from './content'
import { H, W, WALL, type Game } from './game'

const TAU = Math.PI * 2

export type Boss = {
  id: BossId
  x: number
  y: number
  r: number
  hp: number
  max: number
  phase: number
  flash: number
  dead: boolean
  /** para onde ele está indo (flutua entre pontos) */
  tx: number
  ty: number
  onBeat: (b: number, rel: number) => void
  onHalf?: (b: number) => void
  update: (dt: number, b: number) => void
}

const HP: Record<BossId, number> = { locutor: 70, dama: 90, maestro: 110, silencio: 140 }
const COLORS: Record<BossId, string> = { locutor: '#f06ba8', dama: '#c9a2f5', maestro: '#ff7ab8', silencio: '#9b5de0' }

export function makeBoss(id: BossId, g: Game): Boss {
  const boss: Boss = {
    id,
    x: W / 2,
    y: 150,
    r: 54,
    hp: HP[id],
    max: HP[id],
    phase: 0,
    flash: 0,
    dead: false,
    tx: W / 2,
    ty: 150,
    onBeat: () => {},
    update: () => {},
  }
  const color = COLORS[id]
  const p = () => g.player
  const toP = () => Math.atan2(p().y - boss.y, p().x - boss.x)
  const wander = () => {
    boss.tx = 180 + Math.random() * (W - 360)
    boss.ty = 110 + Math.random() * 150
  }
  const radial = (n: number, speed: number, off = 0, c = color, ghost = false) => {
    for (let i = 0; i < n; i++) g.fire(boss.x, boss.y, off + (i / n) * TAU, speed, true, 1, c, 9, ghost)
  }
  const aimed = (n: number, spread: number, speed: number, from = { x: boss.x, y: boss.y }, ghost = false) => {
    const a = Math.atan2(p().y - from.y, p().x - from.x)
    for (let i = 0; i < n; i++) g.fire(from.x, from.y, a + (i - (n - 1) / 2) * spread, speed, true, 1, ghost ? '#ffeaf4' : color, 9, ghost)
  }
  const phaseCheck = (cuts: number[]) => {
    const ratio = boss.hp / boss.max
    let ph = 0
    cuts.forEach((c, i) => ratio < c && (ph = i + 1))
    if (ph !== boss.phase) {
      boss.phase = ph
      g.burst(boss.x, boss.y, color, 30)
      g.shake = Math.max(g.shake, 10)
      return true
    }
    return false
  }
  const baseUpdate = (dt: number) => {
    boss.flash = Math.max(0, boss.flash - dt)
    const k = 1 - Math.exp(-dt * 1.6)
    boss.x += (boss.tx - boss.x) * k
    boss.y += (boss.ty - boss.y) * k
    const pl = p()
    if (Math.hypot(pl.x - boss.x, pl.y - boss.y) < boss.r + 12) g.hurtPlayer()
  }
  boss.update = (dt) => baseUpdate(dt)

  switch (id) {
    // ---------- O Locutor Mudo (96 BPM): estática, microfones mudos e chamadas ----------
    case 'locutor': {
      let spiral = false
      let spin = 0
      boss.onBeat = (b, rel) => {
        if (phaseCheck([0.5])) g.say('Ele aumentou o volume da estática. A gente aumenta o nosso.')
        const bar = Math.floor(rel / 4)
        const pos = ((rel % 4) + 4) % 4
        const fast = boss.phase ? 1.2 : 1
        if (pos === 0) wander()
        spiral = false
        switch (bar % 4) {
          case 0:
            if (pos === 0) radial(12, 150 * fast)
            if (pos === 2) radial(12, 150 * fast, Math.PI / 12)
            break
          case 1:
            if (pos < 3) g.zone(p().x, p().y, 64, 2, color)
            break
          case 2:
            if (pos === 0 && g.enemies.length < 4) {
              g.spawnEnemy('chiado', b + 2, { x: boss.x - 90, y: boss.y + 60 })
              g.spawnEnemy('chiado', b + 2, { x: boss.x + 90, y: boss.y + 60 })
            }
            if (pos === 2) aimed(3, 0.25, 190 * fast)
            break
          case 3:
            if (boss.phase) spiral = true
            else if (pos === 0) radial(16, 140)
            break
        }
        if (boss.phase && pos === 3) aimed(1, 0, 230)
      }
      boss.onHalf = () => {
        if (!spiral) return
        spin += 0.35
        for (let i = 0; i < 2; i++) g.fire(boss.x, boss.y, spin + i * Math.PI, 170, true, 1, color)
      }
      break
    }

    // ---------- A Dama do Reverb (120 BPM): tudo que ela faz volta duas batidas depois ----------
    case 'dama': {
      const echo = (fn: (ghost: boolean) => void, b: number) => {
        fn(false)
        g.at(b + 2, () => !boss.dead && fn(true))
      }
      boss.onBeat = (b, rel) => {
        if (phaseCheck([0.55])) g.say('Agora o eco dela tem eco. Sério.')
        const bar = Math.floor(rel / 4)
        const pos = ((rel % 4) + 4) % 4
        if (pos === 0) {
          boss.tx = W / 2 + Math.sin(bar) * 220
          boss.ty = 140 + Math.cos(bar * 1.7) * 40
        }
        switch (bar % 3) {
          case 0:
            if (pos === 0 || (boss.phase && pos === 2)) {
              const from = { x: boss.x, y: boss.y }
              const gap = Math.atan2(p().y - from.y, p().x - from.x) + (Math.random() - 0.5) * 1.2
              echo((ghost) => g.ring(from.x, from.y, gap + (ghost ? 0.9 : 0), 1.0, 175, ghost ? '#ffeaf4' : color, ghost), b)
            }
            break
          case 1:
            if (pos === 0 || pos === 2) {
              const from = { x: boss.x, y: boss.y }
              echo((ghost) => aimed(5, 0.2, 200, from, ghost), b)
            }
            break
          case 2:
            if (pos === 0 && g.enemies.length < 3) g.spawnEnemy('eco', b + 2)
            if (pos >= 1) g.zone(120 + Math.random() * (W - 240), 120 + Math.random() * (H - 260), 70, 2, color)
            break
        }
      }
      break
    }

    // ---------- O Maestro Riscado (140 BPM): pautas, riscadas e espirais ----------
    case 'maestro': {
      let spiral = false
      let spin = 0
      const ROWS = [110, 195, 280, 365, 450]
      boss.onBeat = (b, rel) => {
        if (phaseCheck([0.5])) g.say('Ele pulou a faixa! Mais rápido agora.')
        const bar = Math.floor(rel / 4)
        const pos = ((rel % 4) + 4) % 4
        spiral = false
        switch (bar % 3) {
          case 0: {
            // pauta: cinco linhas de notas atravessando a sala, uma linha fica livre
            if (pos === 0) {
              const free = Math.floor(Math.random() * ROWS.length)
              const fromLeft = bar % 2 === 0
              ROWS.forEach((y, i) => {
                if (i === free) return
                g.tele(fromLeft ? WALL : W - WALL, y, fromLeft ? W - WALL : WALL, y, 2, color)
                g.at(b + 2, () => {
                  if (boss.dead) return
                  for (let k = 0; k < 4; k++) g.fire((fromLeft ? WALL + 10 : W - WALL - 10) - (fromLeft ? k : -k) * 36, y, fromLeft ? 0 : Math.PI, 300, true, 1, color, 9)
                })
              })
            }
            break
          }
          case 1: {
            // riscada: some, aparece do lado dela e corta
            if (pos === 0) {
              const a = Math.random() * TAU
              boss.tx = Math.max(WALL + 70, Math.min(W - WALL - 70, p().x + Math.cos(a) * 140))
              boss.ty = Math.max(WALL + 70, Math.min(H - WALL - 120, p().y + Math.sin(a) * 140))
              g.zone(boss.tx, boss.ty, 30, 1, '#ffeaf4')
            }
            if (pos === 1) {
              g.burst(boss.x, boss.y, color, 12)
              boss.x = boss.tx
              boss.y = boss.ty
              g.zone(boss.x, boss.y, 130, 2, color)
            }
            if (pos === 3 && boss.phase) radial(10, 180)
            break
          }
          case 2:
            spiral = true
            if (pos === 0) {
              boss.tx = W / 2
              boss.ty = 170
              if (boss.phase && g.enemies.length < 3) g.spawnEnemy('risco', b + 2)
            }
            break
        }
      }
      boss.onHalf = () => {
        if (!spiral) return
        spin += 0.42
        const arms = boss.phase ? 4 : 3
        for (let i = 0; i < arms; i++) g.fire(boss.x, boss.y, spin + (i * TAU) / arms, 160, true, 1, color)
      }
      break
    }

    // ---------- O Silêncio (??? BPM): troca de andamento, apaga a música, usa o que roubou ----------
    case 'silencio': {
      let spinOn = false
      let spin = 0
      const TEMPOS = [80, 120, 160]
      boss.onBeat = (b, rel) => {
        if (phaseCheck([0.66, 0.33])) {
          audio.changeTempo(TEMPOS[boss.phase])
          g.say(boss.phase === 1 ? 'Ele mudou o BPM! Escuta de novo antes de bater.' : 'Cento e sessenta?! Segura firme, tá acabando.')
        }
        const bar = Math.floor(rel / 4)
        const pos = ((rel % 4) + 4) % 4
        // a partir da fase 2, um compasso sim, um não, a música some
        if (pos === 0) {
          const silent = boss.phase >= 1 && bar % 2 === 1
          audio.setSilence(silent)
          g.dark = silent ? 1 : 0
          wander()
        }
        spinOn = false
        switch (bar % 4) {
          case 0:
            if (pos === 0 || pos === 2) radial(14 + boss.phase * 2, 140 + boss.phase * 15, pos * 0.2)
            break
          case 1:
            if (pos === 0) {
              const from = { x: boss.x, y: boss.y }
              const gap = toP()
              g.ring(from.x, from.y, gap, 1.1, 170, color)
              g.at(b + 2, () => !boss.dead && g.ring(from.x, from.y, gap + 1, 1.1, 170, '#ffeaf4', true))
            }
            if (pos === 2) aimed(3, 0.3, 200)
            break
          case 2:
            if (pos === 0) {
              const free = Math.floor(Math.random() * 5)
              ;[110, 195, 280, 365, 450].forEach((y, i) => {
                if (i === free) return
                g.tele(WALL, y, W - WALL, y, 2, color)
                g.at(b + 2, () => !boss.dead && [0, 1, 2].forEach((k) => g.fire(WALL + 10 - k * 36, y, 0, 280, true, 1, color)))
              })
            }
            break
          case 3:
            if (pos === 0 && g.enemies.length < 3) g.spawnEnemy('vazio', b + 2)
            if (boss.phase >= 2) spinOn = true
            else if (pos >= 1) g.zone(p().x, p().y, 60, 2, color)
            break
        }
      }
      boss.onHalf = () => {
        if (!spinOn) return
        spin -= 0.5
        for (let i = 0; i < 3; i++) g.fire(boss.x, boss.y, spin + (i * TAU) / 3, 150, true, 1, color)
      }
      break
    }
  }
  return boss
}
