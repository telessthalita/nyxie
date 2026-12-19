/**
 * Motor da descida. Sem React: estado, regras e física, num quadrado lógico de 960 x 600.
 * O render (render.ts) só lê daqui, e a interface (App.tsx) conversa por eventos.
 *
 * Regra de ouro: quem manda no tempo é o relógio de áudio (audio.beat()). Inimigos e chefes
 * agem em batidas inteiras, o golpe da Nyxie é julgado pela distância até a batida mais próxima.
 */
import { audio } from './audio'
import {
  baseMods,
  ENEMY_STATS,
  GAME_WORLDS,
  RELICS,
  TUTORIAL,
  ROOMS,
  SKIN_MODS,
  UPGRADES,
  WORLD_LINES,
  waveBudget,
  type BossId,
  type EnemyKind,
  type Mods,
  type Relic,
} from './content'
import { makeBoss, type Boss } from './bosses'

export const W = 960
export const H = 600
export const WALL = 34
const TAU = Math.PI * 2

export type Vec = { x: number; y: number }
export type Player = {
  x: number
  y: number
  face: number
  moving: boolean
  hp: number
  maxHp: number
  inv: number
  dashT: number
  dashDir: Vec
  dashCd: number
  atkCd: number
  swing: { angle: number; t: number; beat: boolean; range: number } | null
  charging: boolean
  chargeBeats: number
  walk: number
  hurtT: number
}
export type Enemy = {
  id: number
  kind: EnemyKind
  x: number
  y: number
  vx: number
  vy: number
  r: number
  hp: number
  max: number
  /** batida em que deixa de ser só um aviso no chão */
  spawnAt: number
  active: boolean
  wind: number // 0 nada; senão, batida em que a ação acontece
  aim: Vec
  dashT: number
  flash: number
  stun: number
  seed: number
  dead: boolean
}
export type Bullet = { x: number; y: number; vx: number; vy: number; r: number; enemy: boolean; dmg: number; color: string; life: number; ghost?: boolean }
export type Ring = { x: number; y: number; r: number; speed: number; width: number; gap: number; gapSize: number; color: string; ghost?: boolean }
export type Zone = { x: number; y: number; r: number; at: number; from: number; enemy: boolean; dmg: number; color: string }
export type Tele = { x1: number; y1: number; x2: number; y2: number; at: number; from: number; color: string }
export type Pickup = { x: number; y: number; vx: number; vy: number; kind: 'nota' | 'coracao'; t: number }
export type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; kind: 'dot' | 'heart' | 'ring' | 'text' | 'ghost'; text?: string }
export type Obstacle = { x: number; y: number; w: number; h: number; round: boolean }
export type Judge = { text: string; tone: 'perfect' | 'good' | 'miss'; t: number }

export type RunStats = { kills: number; notas: number; perfect: number; off: number; best: number; rooms: number; world: number; bosses: BossId[] }
export type GameEvent =
  | { type: 'world'; index: number }
  | { type: 'say'; text: string }
  | { type: 'relic'; options: Relic[]; reward: boolean }
  | { type: 'bossIntro'; id: BossId }
  | { type: 'bossDown'; id: BossId }
  | { type: 'death'; stats: RunStats }
  | { type: 'ending'; stats: RunStats }

export type Loadout = { skin: string; upgrades: Record<string, number>; assist: boolean; shake: boolean; tutorial: boolean }

const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y)
const angDiff = (a: number, b: number) => Math.abs(((a - b + Math.PI * 3) % TAU) - Math.PI)
const rand = (a: number, b: number) => a + Math.random() * (b - a)

/** Obstáculos possíveis numa sala de luta (sempre longe da entrada e da porta). */
const LAYOUTS: Omit<Obstacle, 'round'>[][] = [
  [],
  [
    { x: 250, y: 220, w: 70, h: 70 },
    { x: 640, y: 220, w: 70, h: 70 },
    { x: 250, y: 380, w: 70, h: 70 },
    { x: 640, y: 380, w: 70, h: 70 },
  ],
  [
    { x: 445, y: 270, w: 70, h: 70 },
    { x: 180, y: 160, w: 60, h: 60 },
    { x: 720, y: 400, w: 60, h: 60 },
  ],
  [
    { x: 300, y: 300, w: 120, h: 44 },
    { x: 540, y: 250, w: 120, h: 44 },
  ],
  [
    { x: 160, y: 300, w: 60, h: 60 },
    { x: 740, y: 300, w: 60, h: 60 },
    { x: 450, y: 180, w: 60, h: 60 },
  ],
]

export class Game {
  // ---------- estado público (o render lê) ----------
  player!: Player
  enemies: Enemy[] = []
  bullets: Bullet[] = []
  rings: Ring[] = []
  zones: Zone[] = []
  teles: Tele[] = []
  pickups: Pickup[] = []
  particles: Particle[] = []
  obstacles: Obstacle[] = []
  boss: Boss | null = null
  judge: Judge | null = null
  beatFlash = 0
  shake = 0
  dark = 0 // 0 a 1: o Silêncio apagando a sala
  doorOpen = false
  world = 0
  room = 0
  combo = 0
  meter = 0
  notas = 0
  relics: string[] = []
  mods: Mods = baseMods()
  stats: RunStats = { kills: 0, notas: 0, perfect: 0, off: 0, best: 0, rooms: 0, world: 0, bosses: [] }
  mode: 'play' | 'frozen' | 'over' = 'frozen'
  loadout: Loadout
  time = 0
  /** dica do Bones na tela (texto + quando some) */
  hint: { text: string; until: number } | null = null

  // ---------- interno ----------
  private onEvent: (e: GameEvent) => void
  private schedule: { beat: number; fn: () => void }[] = []
  private lastBeat = -1
  private lastHalf = -1
  private nextId = 1
  private grace = 0
  private lastAtkBeat = -99
  private lastDashBeat = -99
  private waveLeft = 0
  private pendingWave = false
  private onResume: (() => void) | null = null
  private tutorialStep = 0
  private revive = 0
  input: Vec = { x: 0, y: 0 }

  constructor(loadout: Loadout, onEvent: (e: GameEvent) => void) {
    this.loadout = loadout
    this.onEvent = onEvent
  }

  get worldDef() {
    return GAME_WORLDS[this.world]
  }
  get roomKind() {
    return ROOMS[this.room]
  }
  /** Batida relativa ao começo da música atual (para saber o tempo dentro do compasso). */
  rel(b: number) {
    return b - audio.startBeat
  }
  beat() {
    return audio.beat()
  }

  // ---------- descida ----------

  startRun() {
    const m = baseMods()
    SKIN_MODS[this.loadout.skin]?.(m)
    for (const u of UPGRADES) {
      const l = this.loadout.upgrades[u.id] ?? 0
      if (l) u.apply(m, l)
    }
    this.mods = m
    this.relics = []
    this.revive = m.revive
    this.notas = 0
    this.combo = 0
    this.meter = 0
    this.stats = { kills: 0, notas: 0, perfect: 0, off: 0, best: 0, rooms: 0, world: 0, bosses: [] }
    this.player = {
      x: W / 2,
      y: H - 90,
      face: -Math.PI / 2,
      moving: false,
      hp: 5 + m.maxHp,
      maxHp: 5 + m.maxHp,
      inv: 0,
      dashT: 0,
      dashDir: { x: 0, y: -1 },
      dashCd: 0,
      atkCd: 0,
      swing: null,
      charging: false,
      chargeBeats: 0,
      walk: 0,
      hurtT: 0,
    }
    this.tutorialStep = this.loadout.tutorial ? 0 : 99
    void this.enterWorld(0)
  }

  private async enterWorld(i: number) {
    this.world = i
    this.stats.world = i
    this.room = 0
    this.mode = 'frozen'
    audio.setBoss(false)
    audio.setSilence(false)
    this.dark = 0
    await audio.play((['w1', 'w2', 'w3', 'w4'] as const)[i], GAME_WORLDS[i].bpm)
    this.buildRoom()
    this.onResume = () => {
      this.say(WORLD_LINES[this.worldDef.boss].enter)
      this.startRoom()
    }
    this.onEvent({ type: 'world', index: i })
  }

  /** A interface chama depois de fechar um cartão (mundo, chefe, relíquia). */
  resume() {
    if (this.mode === 'over') return
    this.mode = 'play'
    this.lastBeat = Math.floor(this.beat())
    this.lastHalf = Math.floor(this.beat() * 2)
    const fn = this.onResume
    this.onResume = null
    fn?.()
  }

  private buildRoom() {
    this.enemies = []
    this.bullets = []
    this.rings = []
    this.zones = []
    this.teles = []
    this.pickups = []
    this.schedule = []
    this.boss = null
    this.doorOpen = false
    this.player.x = W / 2
    this.player.y = H - 80
    this.player.face = -Math.PI / 2
    const kind = this.roomKind
    const layout = kind === 'luta' ? LAYOUTS[Math.floor(Math.random() * LAYOUTS.length)] : kind === 'reliquia' ? [] : []
    const round = this.worldDef.obstacle === 'pilar'
    this.obstacles = layout.map((o) => ({ ...o, round }))
  }

  private startRoom() {
    const kind = this.roomKind
    if (kind === 'luta') {
      this.waveLeft = this.world === 3 ? 3 : 2
      this.queueWave(2)
      if (this.tutorialStep < 99) this.tutorial()
    } else if (kind === 'reliquia') {
      this.say('Um baú de relíquias. Escolhe uma peça pros fones.')
      this.at(this.beat() + 1, () => this.offerRelics(false))
    } else {
      this.mode = 'frozen'
      this.onResume = () => {
        this.boss = makeBoss(this.worldDef.boss, this)
        audio.setBoss(true)
        const lines = WORLD_LINES[this.worldDef.boss].boss
        this.say(lines[1])
      }
      this.onEvent({ type: 'bossIntro', id: this.worldDef.boss })
    }
  }

  private tutorial() {
    const lines = [0, 1, 2, 3, 4]
    let k = 0
    const next = () => {
      if (k >= lines.length || this.mode === 'over') return
      this.say(TUTORIAL[lines[k++]], 7)
      this.at(this.beat() + 14, next)
    }
    next()
    this.tutorialStep = 99
  }

  private queueWave(inBeats: number) {
    this.pendingWave = true
    this.at(Math.ceil(this.beat()) + inBeats, () => {
      this.pendingWave = false
      this.spawnWave()
    })
  }

  private spawnWave() {
    const w = this.worldDef
    const total = this.world === 3 ? 3 : 2
    const wave = total - this.waveLeft
    this.waveLeft--
    let budget = waveBudget(this.world, this.room, wave)
    const at = Math.ceil(this.beat()) + 2
    let guard = 0
    while (budget > 0.9 && guard++ < 30) {
      const pool = w.enemies.filter((k) => ENEMY_STATS[k].cost <= budget + 0.01)
      if (!pool.length) break
      // o primeiro inimigo da lista é o "da casa": aparece mais
      const kind = Math.random() < 0.45 ? (pool.includes(w.enemies[0]) ? w.enemies[0] : pool[0]) : pool[Math.floor(Math.random() * pool.length)]
      budget -= ENEMY_STATS[kind].cost
      this.spawnEnemy(kind, at)
    }
    audio.sfx('spawn')
  }

  spawnEnemy(kind: EnemyKind, at: number, pos?: Vec) {
    const s = ENEMY_STATS[kind]
    let p = pos
    for (let i = 0; !p && i < 40; i++) {
      const c = { x: rand(WALL + 60, W - WALL - 60), y: rand(WALL + 60, H - WALL - 140) }
      if (dist(c, this.player) > 240 && !this.blocked(c, s.r + 10)) p = c
    }
    p ??= { x: rand(120, W - 120), y: 120 }
    const hp = Math.round(s.hp * (1 + this.world * 0.3))
    const e: Enemy = {
      id: this.nextId++,
      kind,
      x: p.x,
      y: p.y,
      vx: 0,
      vy: 0,
      r: s.r,
      hp,
      max: hp,
      spawnAt: at,
      active: false,
      wind: 0,
      aim: { x: 0, y: 0 },
      dashT: 0,
      flash: 0,
      stun: 0,
      seed: Math.random() * 100,
      dead: false,
    }
    this.enemies.push(e)
    return e
  }

  private offerRelics(reward: boolean) {
    const pool = RELICS.filter((r) => !this.relics.includes(r.id))
    const options: Relic[] = []
    while (options.length < 3 && pool.length) options.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
    this.mode = 'frozen'
    this.onEvent({ type: 'relic', options, reward })
  }

  takeRelic(id: string | null) {
    const r = RELICS.find((x) => x.id === id)
    if (r) {
      this.relics.push(r.id)
      const before = this.mods.maxHp
      r.apply(this.mods)
      const gained = this.mods.maxHp - before
      this.player.maxHp += gained
      this.revive += r.id === 'fita-reserva' ? 1 : 0
      if (r.heal) this.player.hp = Math.min(this.player.maxHp, this.player.hp + r.heal)
    }
    this.onResume = () => this.openDoor()
    this.resume()
  }

  private openDoor() {
    if (this.doorOpen) return
    this.doorOpen = true
    this.stats.rooms++
    audio.sfx('door')
    if (this.roomKind === 'luta') this.say(['Sala limpa. A porta lá em cima abriu.', 'Próxima! Sobe.', 'Isso! Porta aberta.'][Math.floor(Math.random() * 3)], 3)
  }

  private nextRoom() {
    if (this.room >= ROOMS.length - 1) {
      void this.enterWorld(this.world + 1)
      return
    }
    this.room++
    this.buildRoom()
    this.startRoom()
  }

  /** Depois do cartão "chefe derrotado". */
  afterBoss() {
    const id = this.worldDef.boss
    if (this.world === GAME_WORLDS.length - 1) {
      this.mode = 'over'
      this.collectAll()
      this.onEvent({ type: 'ending', stats: this.finalStats() })
      return
    }
    // vencer um chefe devolve 2 corações antes do próximo mundo
    const p = this.player
    p.hp = Math.min(p.maxHp, p.hp + 2)
    void id
    this.offerRelics(true)
  }

  // ---------- falas ----------

  say(text: string, beats = 6) {
    this.hint = { text, until: this.time + beats * audio.spb() }
    this.onEvent({ type: 'say', text })
  }

  // ---------- agenda por batida ----------

  at(beat: number, fn: () => void) {
    this.schedule.push({ beat, fn })
  }

  // ---------- julgamento ----------

  judgeNow() {
    const b = this.beat()
    const nearest = Math.round(b)
    const err = (b - nearest) * audio.spb(b)
    const win = 0.085 + this.mods.window + (this.loadout.assist ? 0.05 : 0)
    return { onBeat: Math.abs(err) <= win, nearest, err }
  }

  private popup(text: string, tone: Judge['tone']) {
    this.judge = { text, tone, t: this.time }
  }

  private comboUp() {
    this.combo++
    this.grace = this.mods.comboGrace
    this.stats.perfect++
    this.stats.best = Math.max(this.stats.best, this.combo)
    audio.setTier(this.combo >= 32 ? 3 : this.combo >= 16 ? 2 : this.combo >= 8 ? 1 : 0)
    if (this.mods.autoShock && this.combo % 8 === 0) this.shockwave(150, 2 * this.mods.dmg, false)
  }
  private comboBreak(hard = false) {
    this.stats.off++
    if (!hard && this.grace > 0) {
      this.grace--
      return
    }
    this.combo = 0
    audio.setTier(0)
  }

  // ---------- ações da Nyxie ----------

  attack() {
    const p = this.player
    if (this.mode !== 'play' || p.atkCd > 0 || p.charging) return
    p.atkCd = 0.15
    const j = this.judgeNow()
    const onBeat = j.onBeat && this.lastAtkBeat !== j.nearest
    if (onBeat) this.lastAtkBeat = j.nearest

    // mira automática: o alvo mais perto, senão para onde ela está virada
    let angle = p.face
    let best = 230
    const targets: Vec[] = this.enemies.filter((e) => e.active && !e.dead)
    if (this.boss && !this.boss.dead) targets.push(this.boss)
    for (const t of targets) {
      const d = dist(t, p)
      if (d < best) {
        best = d
        angle = Math.atan2(t.y - p.y, t.x - p.x)
      }
    }
    p.face = angle
    const range = (onBeat ? 84 : 72) * this.mods.range
    p.swing = { angle, t: 0.2, beat: onBeat, range }
    const dmg = (onBeat ? 2 * this.mods.crit + this.mods.beatDmg : 1) * this.mods.dmg
    let hits = 0
    for (const e of this.enemies) {
      if (!e.active || e.dead) continue
      const d = dist(e, p)
      if (d <= range + e.r && (d < e.r + 16 || angDiff(Math.atan2(e.y - p.y, e.x - p.x), angle) <= 1.25)) {
        this.hurtEnemy(e, dmg, onBeat, angle)
        hits++
      }
    }
    const boss = this.boss
    if (boss && !boss.dead) {
      const d = dist(boss, p)
      if (d <= range + boss.r && (d < boss.r + 16 || angDiff(Math.atan2(boss.y - p.y, boss.x - p.x), angle) <= 1.25)) {
        this.hurtBoss(dmg, onBeat)
        hits++
      }
    }
    if (onBeat) {
      // golpe no tempo também é defesa: corta as balas na frente
      for (const b of this.bullets)
        if (b.enemy && dist(b, p) <= range + 10 && angDiff(Math.atan2(b.y - p.y, b.x - p.x), angle) <= 1.3) {
          b.life = 0
          this.burst(b.x, b.y, b.color, 4)
        }
      if (this.mods.shot) for (let i = 0; i < this.mods.shot; i++) this.fire(p.x, p.y, angle + (i - (this.mods.shot - 1) / 2) * 0.2, 560, false, this.mods.dmg, '#ffd9eb', 7)
      this.comboUp()
      this.meter = Math.min(100, this.meter + (hits ? 8 + 3 * (hits - 1) : 1) * this.mods.meter)
      this.popup(hits ? '¡PERFEITO!' : 'NO TEMPO', 'perfect')
      audio.sfx('hit', Math.min(9, Math.floor(this.combo / 4)))
      this.beatFlash = 1
    } else {
      this.comboBreak()
      this.popup(j.err < 0 ? 'CEDO' : 'TARDE', 'miss')
      audio.sfx('weak')
    }
  }

  dash() {
    const p = this.player
    if (this.mode !== 'play' || p.dashCd > 0) return
    const j = this.judgeNow()
    const onBeat = j.onBeat && this.lastDashBeat !== j.nearest
    if (onBeat) this.lastDashBeat = j.nearest
    const len = Math.hypot(this.input.x, this.input.y)
    p.dashDir = len > 0.1 ? { x: this.input.x / len, y: this.input.y / len } : { x: Math.cos(p.face), y: Math.sin(p.face) }
    p.dashT = onBeat ? 0.17 : 0.12
    p.dashCd = 0.3
    audio.sfx('dash')
    if (onBeat) {
      p.inv = Math.max(p.inv, 0.34 * this.mods.iframe)
      this.comboUp()
      this.popup('ESQUIVA!', 'good')
      this.particles.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.35, max: 0.35, color: '', size: 1, kind: 'ghost' })
      if (this.mods.reverbDash) {
        const at = Math.ceil(this.beat() + 0.5)
        this.zones.push({ x: p.x, y: p.y, r: 80, at, from: this.beat(), enemy: false, dmg: 3 * this.mods.dmg, color: '#c9a2f5' })
      }
    } else {
      this.comboBreak()
    }
  }

  /** Drop do Baixo: segura 4 tempos, solta na batida. */
  chargeStart() {
    if (this.mode !== 'play') return
    if (this.meter < 100) {
      this.popup('BARRA VAZIA', 'miss')
      return
    }
    this.player.charging = true
    this.player.chargeBeats = 0
  }
  chargeRelease() {
    const p = this.player
    if (!p.charging) return
    p.charging = false
    const j = this.judgeNow()
    if (p.chargeBeats < 4) {
      this.popup(`SEGURA 4 TEMPOS (${p.chargeBeats}/4)`, 'miss')
      return
    }
    this.meter = 0
    if (j.onBeat) {
      this.shockwave(280, 8 * this.mods.dmg, true)
      this.popup('DROP DO BAIXO!', 'perfect')
      this.comboUp()
    } else {
      this.shockwave(180, 4 * this.mods.dmg, true)
      this.popup('DROP (FORA DO TEMPO)', 'good')
    }
  }

  private shockwave(radius: number, dmg: number, big: boolean) {
    const p = this.player
    if (big) {
      audio.sfx('drop')
      this.shake = Math.max(this.shake, 14)
      for (const b of this.bullets) if (b.enemy) b.life = 0
      this.rings = []
      for (const z of this.zones) if (z.enemy) z.at = -1
    }
    this.particles.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.5, max: 0.5, color: '#f06ba8', size: radius, kind: 'ring' })
    for (const e of this.enemies)
      if (e.active && !e.dead && dist(e, p) <= radius + e.r) {
        this.hurtEnemy(e, dmg, true, Math.atan2(e.y - p.y, e.x - p.x))
        e.stun = 2
      }
    if (this.boss && !this.boss.dead && dist(this.boss, p) <= radius + this.boss.r) this.hurtBoss(dmg, true)
  }

  fire(x: number, y: number, angle: number, speed: number, enemy: boolean, dmg: number, color: string, r = 8, ghost = false) {
    const s = enemy ? speed * this.mods.slow : speed
    this.bullets.push({ x, y, vx: Math.cos(angle) * s, vy: Math.sin(angle) * s, r, enemy, dmg, color, life: 6, ghost })
    if (enemy) audio.sfx('enemy')
  }
  ring(x: number, y: number, gap: number, gapSize: number, speed: number, color: string, ghost = false) {
    this.rings.push({ x, y, r: 10, speed: speed * this.mods.slow, width: 16, gap, gapSize, color, ghost })
  }
  zone(x: number, y: number, r: number, inBeats: number, color: string) {
    const b = this.beat()
    this.zones.push({ x, y, r, at: Math.round(b) + inBeats, from: b, enemy: true, dmg: 1, color })
  }
  tele(x1: number, y1: number, x2: number, y2: number, inBeats: number, color: string) {
    const b = this.beat()
    this.teles.push({ x1, y1, x2, y2, at: Math.round(b) + inBeats, from: b, color })
  }

  // ---------- dano ----------

  private hurtEnemy(e: Enemy, dmg: number, onBeat: boolean, angle: number) {
    e.hp -= dmg
    e.flash = 0.12
    e.vx += Math.cos(angle) * 260
    e.vy += Math.sin(angle) * 260
    this.text(e.x, e.y - e.r - 6, `${Math.round(dmg * 10) / 10}`, onBeat ? '#ffd9eb' : '#c9a9c0')
    if (e.hp <= 0) this.killEnemy(e, onBeat)
  }

  private killEnemy(e: Enemy, onBeat: boolean) {
    e.dead = true
    this.stats.kills++
    this.meter = Math.min(100, this.meter + 4 * this.mods.meter)
    audio.sfx('kill')
    this.burst(e.x, e.y, this.worldDef.accent, 14)
    const n = Math.max(1, Math.round((ENEMY_STATS[e.kind].notes + Math.random()) * this.mods.notes))
    for (let i = 0; i < n; i++) this.drop(e.x, e.y, 'nota')
    if (onBeat && Math.random() < 0.07 + this.mods.heartDrop) this.drop(e.x, e.y, 'coracao')
  }

  hurtBoss(dmg: number, onBeat: boolean) {
    const b = this.boss
    if (!b || b.dead) return
    b.hp -= dmg
    b.flash = 0.12
    audio.sfx('boss')
    this.text(b.x + rand(-30, 30), b.y - b.r, `${Math.round(dmg * 10) / 10}`, onBeat ? '#ffd9eb' : '#c9a9c0')
    if (b.hp <= 0) this.killBoss()
  }

  private killBoss() {
    const b = this.boss!
    b.dead = true
    this.shake = 20
    audio.sfx('drop')
    audio.setBoss(false)
    audio.setSilence(false)
    this.dark = 0
    this.bullets = []
    this.rings = []
    this.zones = []
    this.teles = []
    for (const e of this.enemies) if (!e.dead) this.killEnemy(e, false)
    for (let i = 0; i < 24; i++) this.drop(b.x + rand(-40, 40), b.y + rand(-40, 40), 'nota')
    this.drop(b.x, b.y, 'coracao')
    this.burst(b.x, b.y, '#f06ba8', 50)
    this.stats.bosses.push(b.id)
    // dá um respiro para as notas caírem antes do cartão
    window.setTimeout(() => {
      if (this.mode === 'over') return
      this.collectAll()
      this.mode = 'frozen'
      this.onEvent({ type: 'bossDown', id: b.id })
    }, 1600)
  }

  hurtPlayer() {
    const p = this.player
    if (p.inv > 0 || this.mode !== 'play') return
    if (Math.random() < this.mods.dodge) {
      p.inv = 0.4
      this.popup('SUMIU NO ESCURO', 'good')
      return
    }
    p.hp--
    p.inv = 1.1
    p.hurtT = 0.35
    p.charging = false
    this.comboBreak(true)
    this.shake = Math.max(this.shake, 10)
    audio.sfx('hurt')
    this.burst(p.x, p.y, '#ff4f7b', 10)
    if (p.hp > 0) return
    if (this.revive > 0) {
      this.revive--
      p.hp = 2
      p.inv = 2
      this.say('Fita reserva! Rebobinei um pouquinho. De nada.')
      this.shockwave(200, 0, true)
      return
    }
    this.die()
  }

  private die() {
    this.mode = 'over'
    audio.setTier(0)
    audio.setBoss(false)
    audio.setSilence(false)
    this.collectAll()
    window.setTimeout(() => this.onEvent({ type: 'death', stats: this.finalStats() }), 1400)
  }

  private collectAll() {
    for (const k of this.pickups) if (k.kind === 'nota') this.notas++
    this.pickups = []
  }
  private finalStats(): RunStats {
    return { ...this.stats, notas: this.notas, world: this.world }
  }

  private drop(x: number, y: number, kind: Pickup['kind']) {
    const a = rand(0, TAU)
    const s = rand(60, 200)
    this.pickups.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, kind, t: 0 })
  }
  burst(x: number, y: number, color: string, n: number) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU)
      const s = rand(40, 260)
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.3, 0.7), max: 0.7, color, size: rand(2, 5), kind: Math.random() < 0.3 ? 'heart' : 'dot' })
    }
  }
  private text(x: number, y: number, text: string, color: string) {
    this.particles.push({ x, y, vx: rand(-20, 20), vy: -70, life: 0.7, max: 0.7, color, size: 18, kind: 'text', text })
  }

  // ---------- colisão ----------

  blocked(p: Vec, r: number) {
    return this.obstacles.some((o) => this.overlap(o, p, r))
  }
  private overlap(o: Obstacle, p: Vec, r: number) {
    if (o.round) return Math.hypot(p.x - (o.x + o.w / 2), p.y - (o.y + o.h / 2)) < r + o.w / 2
    const cx = Math.max(o.x, Math.min(p.x, o.x + o.w))
    const cy = Math.max(o.y, Math.min(p.y, o.y + o.h))
    return Math.hypot(p.x - cx, p.y - cy) < r
  }
  /** Empurra um círculo para fora das paredes e obstáculos. */
  private collide(p: Vec, r: number, door = false) {
    const top = door && this.doorOpen && Math.abs(p.x - W / 2) < 46 ? -40 : WALL + r
    p.x = Math.max(WALL + r, Math.min(W - WALL - r, p.x))
    p.y = Math.max(top, Math.min(H - WALL - r, p.y))
    for (const o of this.obstacles) {
      if (o.round) {
        const cx = o.x + o.w / 2
        const cy = o.y + o.h / 2
        const d = Math.hypot(p.x - cx, p.y - cy)
        const min = r + o.w / 2
        if (d < min && d > 0) {
          p.x = cx + ((p.x - cx) / d) * min
          p.y = cy + ((p.y - cy) / d) * min
        }
      } else {
        const cx = Math.max(o.x, Math.min(p.x, o.x + o.w))
        const cy = Math.max(o.y, Math.min(p.y, o.y + o.h))
        const dx = p.x - cx
        const dy = p.y - cy
        const d = Math.hypot(dx, dy)
        if (d < r) {
          if (d > 0) {
            p.x = cx + (dx / d) * r
            p.y = cy + (dy / d) * r
          } else p.y = o.y - r
        }
      }
    }
  }

  // ---------- quadro ----------

  update(dt: number) {
    this.time += dt
    this.shake = Math.max(0, this.shake - dt * 40)
    this.beatFlash = Math.max(0, this.beatFlash - dt * 4)
    this.updateParticles(dt)
    if (this.mode !== 'play') return

    // batidas que passaram desde o último quadro
    const b = this.beat()
    const bi = Math.floor(b)
    if (this.lastBeat < bi - 4) this.lastBeat = bi - 1
    while (this.lastBeat < bi) this.onBeat(++this.lastBeat)
    const hi = Math.floor(b * 2)
    if (this.lastHalf < hi - 8) this.lastHalf = hi - 1
    while (this.lastHalf < hi) {
      this.lastHalf++
      this.boss?.onHalf?.(this.lastHalf / 2)
    }
    const due = this.schedule.filter((s) => s.beat <= b)
    if (due.length) {
      this.schedule = this.schedule.filter((s) => s.beat > b)
      due.forEach((s) => s.fn())
    }

    this.updatePlayer(dt)
    this.updateEnemies(dt, b)
    this.boss?.update(dt, b)
    this.updateShots(dt, b)
    this.updatePickups(dt)

    // fim da sala
    if (this.roomKind === 'luta' && !this.doorOpen && !this.pendingWave && this.enemies.every((e) => e.dead)) {
      if (this.waveLeft > 0) this.queueWave(2)
      else this.openDoor()
    }
    this.enemies = this.enemies.filter((e) => !e.dead)
    const p = this.player
    if (this.doorOpen && p.y < WALL - 6 && Math.abs(p.x - W / 2) < 46) this.nextRoom()
  }

  private onBeat(b: number) {
    const p = this.player
    if (p.charging) {
      p.chargeBeats++
      audio.sfx('charge', Math.min(4, p.chargeBeats))
      if (p.chargeBeats === 4) this.popup('SOLTA NA BATIDA!', 'good')
    }
    const rel = this.rel(b)
    for (const e of this.enemies) this.enemyBeat(e, b, ((rel % 4) + 4) % 4)
    this.boss?.onBeat(b, rel)
  }

  private updatePlayer(dt: number) {
    const p = this.player
    p.inv = Math.max(0, p.inv - dt)
    p.atkCd = Math.max(0, p.atkCd - dt)
    p.dashCd = Math.max(0, p.dashCd - dt)
    p.hurtT = Math.max(0, p.hurtT - dt)
    if (p.swing) {
      p.swing.t -= dt
      if (p.swing.t <= 0) p.swing = null
    }
    const len = Math.hypot(this.input.x, this.input.y)
    const ix = len > 1 ? this.input.x / len : this.input.x
    const iy = len > 1 ? this.input.y / len : this.input.y
    let vx: number
    let vy: number
    if (p.dashT > 0) {
      p.dashT -= dt
      const s = p.inv > 0 ? 640 : 480
      vx = p.dashDir.x * s
      vy = p.dashDir.y * s
      if (Math.random() < 0.6) this.particles.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.2, max: 0.2, color: '', size: 1, kind: 'ghost' })
    } else {
      const s = p.charging ? 120 : 235
      vx = ix * s
      vy = iy * s
    }
    p.moving = Math.hypot(vx, vy) > 5
    if (p.moving && !p.swing) p.face = Math.atan2(vy, vx)
    if (p.moving) p.walk += dt * 10
    p.x += vx * dt
    p.y += vy * dt
    this.collide(p, 14, true)
  }

  private enemyBeat(e: Enemy, b: number, pos: number) {
    if (!e.active) {
      if (b >= e.spawnAt) e.active = true
      return
    }
    if (e.stun > 0) {
      e.stun--
      e.wind = 0
      return
    }
    const p = this.player
    const toP = Math.atan2(p.y - e.y, p.x - e.x)
    const color = this.worldDef.accent
    switch (e.kind) {
      case 'chiado':
        // pula na Nyxie a cada 2 tempos, avisando 1 tempo antes
        if (pos % 2 === 1) {
          e.wind = b + 1
          e.aim = { x: Math.cos(toP), y: Math.sin(toP) }
        } else if (e.wind && b >= e.wind) {
          e.wind = 0
          e.dashT = 0.2
          const leap = (this.world === 0 ? 290 : 330) * this.mods.slow
          e.vx = e.aim.x * leap
          e.vy = e.aim.y * leap
        }
        break
      case 'eco':
        if (pos === 3) e.wind = b + 1
        else if (pos === 0 && e.wind) {
          e.wind = 0
          const spread = this.world >= 1 ? [-0.22, 0, 0.22] : [0]
          for (const s of spread) this.fire(e.x, e.y, toP + s, 165, true, 1, color)
        }
        break
      case 'antena':
        if (pos === 3) e.wind = b + 1
        else if (pos === 0 && e.wind) {
          e.wind = 0
          const n = 8 + this.world * 2
          const off = (Math.floor(this.rel(b) / 4) % 2) * (Math.PI / n)
          for (let i = 0; i < n; i++) this.fire(e.x, e.y, off + (i / n) * TAU, 135, true, 1, color)
        }
        break
      case 'risco':
        if (pos === 1) {
          e.wind = b + 1
          e.aim = { x: Math.cos(toP), y: Math.sin(toP) }
          this.tele(e.x, e.y, e.x + e.aim.x * 300, e.y + e.aim.y * 300, 1, color)
        } else if (pos === 2 && e.wind) {
          e.wind = 0
          e.dashT = 0.4
          e.vx = e.aim.x * 560 * this.mods.slow
          e.vy = e.aim.y * 560 * this.mods.slow
        }
        break
      case 'vazio':
        if (pos % 2 === 1) {
          // escolhe onde vai aparecer e avisa no chão
          const a = rand(0, TAU)
          e.aim = { x: p.x + Math.cos(a) * 130, y: p.y + Math.sin(a) * 130 }
          e.aim.x = Math.max(WALL + 30, Math.min(W - WALL - 30, e.aim.x))
          e.aim.y = Math.max(WALL + 30, Math.min(H - WALL - 30, e.aim.y))
          e.wind = b + 1
        } else if (e.wind) {
          e.wind = 0
          this.burst(e.x, e.y, '#9b5de0', 6)
          e.x = e.aim.x
          e.y = e.aim.y
          for (let i = 0; i < 4; i++) this.fire(e.x, e.y, Math.PI / 4 + (i * Math.PI) / 2, 150, true, 1, '#9b5de0')
        }
        break
    }
  }

  private updateEnemies(dt: number, _b: number) {
    const p = this.player
    for (const e of this.enemies) {
      e.flash = Math.max(0, e.flash - dt)
      if (!e.active || e.dead) continue
      const toP = Math.atan2(p.y - e.y, p.x - e.x)
      const d = dist(e, p)
      let sx = 0
      let sy = 0
      const slow = this.mods.slow
      if (e.dashT > 0) e.dashT -= dt
      else if (e.stun <= 0) {
        if (e.kind === 'chiado') {
          sx = Math.cos(toP) * 55 * slow
          sy = Math.sin(toP) * 55 * slow
        } else if (e.kind === 'eco') {
          const want = d > 280 ? 1 : d < 200 ? -1 : 0
          const side = Math.sin(this.time * 1.3 + e.seed) * 50
          sx = (Math.cos(toP) * want * 70 - Math.sin(toP) * side) * slow
          sy = (Math.sin(toP) * want * 70 + Math.cos(toP) * side) * slow
        } else if (e.kind === 'risco') {
          sx = Math.cos(this.time + e.seed) * 30
          sy = Math.sin(this.time * 0.8 + e.seed) * 30
        }
      }
      // atrito: empurrões e pulos perdem força
      const fr = e.dashT > 0 ? 1 : Math.exp(-dt * 7)
      e.vx *= fr
      e.vy *= fr
      e.x += (e.vx + sx) * dt
      e.y += (e.vy + sy) * dt
      this.collide(e, e.r)
      // só machuca no pulo ou na investida (que sempre avisam); encostar só empurra
      if (d < e.r + 14) {
        if (e.dashT > 0) this.hurtPlayer()
        else if (d > 0) {
          const push = e.r + 14 - d
          p.x += ((p.x - e.x) / d) * push
          p.y += ((p.y - e.y) / d) * push
        }
      }
    }
    // separa inimigos encostados
    for (let i = 0; i < this.enemies.length; i++)
      for (let j = i + 1; j < this.enemies.length; j++) {
        const a = this.enemies[i]
        const c = this.enemies[j]
        const d = dist(a, c)
        const min = a.r + c.r
        if (d < min && d > 0) {
          const push = (min - d) / 2
          a.x -= ((c.x - a.x) / d) * push
          a.y -= ((c.y - a.y) / d) * push
          c.x += ((c.x - a.x) / d) * push
          c.y += ((c.y - a.y) / d) * push
        }
      }
  }

  private updateShots(dt: number, b: number) {
    const p = this.player
    for (const s of this.bullets) {
      s.x += s.vx * dt
      s.y += s.vy * dt
      s.life -= dt
      if (s.x < WALL - 20 || s.x > W - WALL + 20 || s.y < WALL - 20 || s.y > H - WALL + 20) s.life = 0
      if (s.life <= 0) continue
      if (this.obstacles.length && this.blocked(s, s.r * 0.6)) {
        s.life = 0
        continue
      }
      if (s.enemy) {
        if (dist(s, p) < s.r + 10 && p.inv <= 0) {
          s.life = 0
          this.hurtPlayer()
        }
      } else {
        for (const e of this.enemies)
          if (e.active && !e.dead && dist(s, e) < s.r + e.r) {
            s.life = 0
            this.hurtEnemy(e, s.dmg, false, Math.atan2(s.vy, s.vx))
            break
          }
        if (s.life > 0 && this.boss && !this.boss.dead && dist(s, this.boss) < s.r + this.boss.r) {
          s.life = 0
          this.hurtBoss(s.dmg, false)
        }
      }
    }
    this.bullets = this.bullets.filter((s) => s.life > 0)

    for (const r of this.rings) {
      r.r += r.speed * dt
      const d = dist(r, p)
      if (Math.abs(d - r.r) < r.width / 2 + 8 && p.inv <= 0) {
        const a = Math.atan2(p.y - r.y, p.x - r.x)
        if (angDiff(a, r.gap) > r.gapSize / 2) this.hurtPlayer()
      }
    }
    this.rings = this.rings.filter((r) => r.r < 1200)

    for (const z of this.zones) {
      if (z.at < 0 || b < z.at) continue
      z.at = -1
      this.particles.push({ x: z.x, y: z.y, vx: 0, vy: 0, life: 0.35, max: 0.35, color: z.color, size: z.r, kind: 'ring' })
      if (z.enemy) {
        if (dist(z, p) < z.r + 8) this.hurtPlayer()
      } else {
        for (const e of this.enemies) if (e.active && !e.dead && dist(z, e) < z.r + e.r) this.hurtEnemy(e, z.dmg, true, Math.atan2(e.y - z.y, e.x - z.x))
        if (this.boss && !this.boss.dead && dist(z, this.boss) < z.r + this.boss.r) this.hurtBoss(z.dmg, true)
      }
    }
    this.zones = this.zones.filter((z) => z.at >= 0)
    this.teles = this.teles.filter((t) => b < t.at + 0.25)
  }

  private updatePickups(dt: number) {
    const p = this.player
    const magnet = 80 * this.mods.magnet
    for (const k of this.pickups) {
      k.t += dt
      const d = dist(k, p)
      if (k.t > 0.35 && d < magnet) {
        const a = Math.atan2(p.y - k.y, p.x - k.x)
        k.vx += Math.cos(a) * 1600 * dt
        k.vy += Math.sin(a) * 1600 * dt
      } else {
        k.vx *= Math.exp(-dt * 4)
        k.vy *= Math.exp(-dt * 4)
      }
      k.x += k.vx * dt
      k.y += k.vy * dt
      this.collide(k, 6)
      if (k.t > 0.35 && d < 22) {
        k.t = -1
        if (k.kind === 'nota') {
          this.notas++
          audio.sfx('note')
        } else if (p.hp < p.maxHp) {
          p.hp++
          audio.sfx('heart')
          this.text(p.x, p.y - 50, '+1 ♥', '#f06ba8')
        } else {
          this.notas += 3
          audio.sfx('note')
        }
      }
    }
    this.pickups = this.pickups.filter((k) => k.t >= 0)
  }

  private updateParticles(dt: number) {
    for (const q of this.particles) {
      q.life -= dt
      q.x += q.vx * dt
      q.y += q.vy * dt
      q.vx *= Math.exp(-dt * 3)
      q.vy *= Math.exp(-dt * 3)
    }
    this.particles = this.particles.filter((q) => q.life > 0)
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400)
  }
}

