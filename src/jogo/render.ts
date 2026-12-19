/**
 * Desenha um quadro do jogo no canvas. Só lê o estado do Game, nunca muda nada.
 * Coordenadas lógicas 960 x 600; quem chama já escalou e centralizou.
 */
import { audio } from './audio'
import { bossImg, enemyImg, nyxieImg, ready } from './art'
import { H, W, WALL, type Game } from './game'

const TAU = Math.PI * 2
const PIXEL = "'Pixelify Sans', monospace"
const DISPLAY = "'Bagel Fat One', 'Arial Black', sans-serif"

function heartPath(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.beginPath()
  c.moveTo(x, y + 0.35 * s)
  c.bezierCurveTo(x - 0.05 * s, y + 0.3 * s, x - 0.5 * s, y + 0.05 * s, x - 0.5 * s, y - 0.18 * s)
  c.bezierCurveTo(x - 0.5 * s, y - 0.45 * s, x - 0.12 * s, y - 0.5 * s, x, y - 0.25 * s)
  c.bezierCurveTo(x + 0.12 * s, y - 0.5 * s, x + 0.5 * s, y - 0.45 * s, x + 0.5 * s, y - 0.18 * s)
  c.bezierCurveTo(x + 0.5 * s, y + 0.05 * s, x + 0.05 * s, y + 0.3 * s, x, y + 0.35 * s)
  c.closePath()
}

const alpha = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

/** viewCx: centro da parte visível (no celular em pé a câmera segue a Nyxie). */
export function render(c: CanvasRenderingContext2D, g: Game, skin: string, skinColor: string, reduceMotion: boolean, viewCx = W / 2) {
  const w = g.worldDef
  const b = g.mode === 'frozen' && !audio.ctx ? 0 : audio.beat()
  const frac = ((b % 1) + 1) % 1
  const kick = reduceMotion ? 0 : Math.max(0, 1 - frac / 0.22)
  const p = g.player

  c.save()
  if (g.shake && g.loadout.shake && !reduceMotion) c.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake)

  // ---------- chão ----------
  const bg = c.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, alpha(w.to, 1))
  bg.addColorStop(1, '#0a0510')
  c.fillStyle = bg
  c.fillRect(0, 0, W, H)
  const glow = c.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H * 0.45, 520)
  glow.addColorStop(0, alpha(w.from, 0.18 + kick * 0.08))
  glow.addColorStop(1, alpha(w.from, 0))
  c.fillStyle = glow
  c.fillRect(0, 0, W, H)
  c.strokeStyle = alpha(w.accent, 0.05 + kick * 0.07)
  c.lineWidth = 1.5
  c.beginPath()
  for (let x = -H; x < W + H; x += 64) {
    c.moveTo(x, WALL)
    c.lineTo(x + H, H)
    c.moveTo(x + H, WALL)
    c.lineTo(x, H)
  }
  c.stroke()

  // ---------- paredes e porta ----------
  c.lineWidth = WALL
  c.strokeStyle = '#14091a'
  c.strokeRect(WALL / 2, WALL / 2, W - WALL, H - WALL)
  c.lineWidth = 3
  c.strokeStyle = alpha(w.accent, 0.55 + kick * 0.3)
  c.strokeRect(WALL, WALL, W - WALL * 2, H - WALL * 2)
  // porta
  const dx = W / 2 - 46
  if (g.doorOpen) {
    const dg = c.createLinearGradient(0, 0, 0, WALL + 30)
    dg.addColorStop(0, alpha('#f06ba8', 0.9))
    dg.addColorStop(1, alpha('#f06ba8', 0))
    c.fillStyle = dg
    c.fillRect(dx, 0, 92, WALL + 30)
    c.fillStyle = '#ffeaf4'
    c.font = `700 14px ${PIXEL}`
    c.textAlign = 'center'
    c.fillText('▲ PRÓXIMA', W / 2, WALL + 46 + Math.sin(g.time * 5) * 3)
  } else {
    c.fillStyle = '#0a0510'
    c.fillRect(dx, 0, 92, WALL + 2)
    c.strokeStyle = alpha(w.accent, 0.7)
    c.lineWidth = 3
    for (let i = 1; i < 5; i++) {
      c.beginPath()
      c.moveTo(dx + i * 18.4, 4)
      c.lineTo(dx + i * 18.4, WALL)
      c.stroke()
    }
  }

  // ---------- obstáculos ----------
  for (const o of g.obstacles) drawObstacle(c, o, w.obstacle, w.accent, kick)

  // ---------- avisos no chão ----------
  for (const z of g.zones) {
    const span = Math.max(0.01, z.at - z.from)
    const t = Math.min(1, Math.max(0, (b - z.from) / span))
    c.fillStyle = alpha(z.color, 0.08 + t * 0.22)
    c.beginPath()
    c.arc(z.x, z.y, z.r, 0, TAU)
    c.fill()
    c.strokeStyle = alpha(z.color, 0.9)
    c.lineWidth = 2.5
    c.setLineDash([8, 7])
    c.stroke()
    c.setLineDash([])
    c.beginPath()
    c.arc(z.x, z.y, z.r * t, 0, TAU)
    c.stroke()
  }
  for (const t of g.teles) {
    const k = Math.min(1, Math.max(0, (b - t.from) / Math.max(0.01, t.at - t.from)))
    c.strokeStyle = alpha(t.color, 0.25 + k * 0.6)
    c.lineWidth = 4 + k * 10
    c.setLineDash([14, 10])
    c.beginPath()
    c.moveTo(t.x1, t.y1)
    c.lineTo(t.x2, t.y2)
    c.stroke()
    c.setLineDash([])
  }

  // ---------- coletáveis ----------
  for (const k of g.pickups) {
    const bob = Math.sin(g.time * 6 + k.x) * 2
    if (k.kind === 'nota') {
      c.fillStyle = '#ffd36b'
      c.beginPath()
      c.ellipse(k.x - 3, k.y + 4 + bob, 5, 4, -0.4, 0, TAU)
      c.fill()
      c.fillRect(k.x + 1, k.y - 9 + bob, 2.5, 13)
      c.fillRect(k.x + 1, k.y - 9 + bob, 7, 2.5)
    } else {
      c.fillStyle = '#f06ba8'
      heartPath(c, k.x, k.y + bob, 22 + kick * 4)
      c.fill()
    }
  }

  // ---------- personagens, ordenados pela altura ----------
  type Drawable = { y: number; draw: () => void }
  const list: Drawable[] = []
  for (const e of g.enemies) list.push({ y: e.y, draw: () => drawEnemy(c, g, e, w.accent, kick) })
  if (g.boss && !g.boss.dead) {
    const boss = g.boss
    list.push({ y: boss.y + 60, draw: () => drawBoss(c, boss, kick, g.time) })
  }
  list.push({ y: p.y, draw: () => drawPlayer(c, g, skin, skinColor, kick) })
  list.sort((a, b2) => a.y - b2.y).forEach((d) => d.draw())

  // ---------- balas e ondas ----------
  for (const r of g.rings) {
    c.strokeStyle = alpha(r.color, r.ghost ? 0.5 : 0.9)
    c.lineWidth = r.width
    c.beginPath()
    c.arc(r.x, r.y, r.r, r.gap + r.gapSize / 2, r.gap - r.gapSize / 2 + TAU)
    c.stroke()
  }
  for (const s of g.bullets) {
    c.fillStyle = alpha(s.color, s.ghost ? 0.25 : 0.3)
    c.beginPath()
    c.arc(s.x, s.y, s.r + 5, 0, TAU)
    c.fill()
    c.fillStyle = s.enemy ? (s.ghost ? 'rgba(255,234,244,0.75)' : s.color) : '#ffeaf4'
    c.beginPath()
    c.arc(s.x, s.y, s.r, 0, TAU)
    c.fill()
    if (s.enemy && !s.ghost) {
      c.fillStyle = '#0a0510'
      c.beginPath()
      c.arc(s.x, s.y, s.r * 0.38, 0, TAU)
      c.fill()
    }
  }

  // ---------- partículas ----------
  for (const q of g.particles) {
    const a = Math.max(0, q.life / q.max)
    if (q.kind === 'ring') {
      c.strokeStyle = alpha(q.color, a)
      c.lineWidth = 6 * a + 1
      c.beginPath()
      c.arc(q.x, q.y, q.size * (1.1 - a * 0.6), 0, TAU)
      c.stroke()
    } else if (q.kind === 'text') {
      c.globalAlpha = a
      c.font = `400 ${q.size}px ${DISPLAY}`
      c.textAlign = 'center'
      c.lineWidth = 4
      c.strokeStyle = '#0a0510'
      c.strokeText(q.text ?? '', q.x, q.y)
      c.fillStyle = q.color
      c.fillText(q.text ?? '', q.x, q.y)
      c.globalAlpha = 1
    } else if (q.kind === 'ghost') {
      const im = nyxieImg(skin)
      if (ready(im)) {
        c.globalAlpha = a * 0.5
        const h = 86
        const wd = (im.naturalWidth / im.naturalHeight) * h
        c.drawImage(im, q.x - wd / 2, q.y - h + 8, wd, h)
        c.globalAlpha = 1
      }
    } else if (q.kind === 'heart') {
      c.fillStyle = alpha(q.color, a)
      heartPath(c, q.x, q.y, q.size * 3)
      c.fill()
    } else {
      c.fillStyle = alpha(q.color, a)
      c.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size)
    }
  }

  // ---------- o Silêncio apagando a sala ----------
  if (g.dark > 0) {
    const r = 150 + kick * 60
    const d = c.createRadialGradient(p.x, p.y - 30, r * 0.4, p.x, p.y - 30, r)
    d.addColorStop(0, 'rgba(10,5,16,0)')
    d.addColorStop(1, `rgba(10,5,16,${0.93 * g.dark})`)
    c.fillStyle = d
    c.fillRect(0, 0, W, H)
    c.strokeStyle = alpha('#9b5de0', kick * 0.9)
    c.lineWidth = 3
    c.strokeRect(WALL, WALL, W - WALL * 2, H - WALL * 2)
  }

  // ---------- julgamento do golpe ----------
  if (g.judge && g.time - g.judge.t < 0.6) {
    const t = (g.time - g.judge.t) / 0.6
    c.globalAlpha = 1 - t
    c.font = `700 ${g.judge.tone === 'perfect' ? 20 : 17}px ${PIXEL}`
    c.textAlign = 'center'
    c.lineWidth = 4
    c.strokeStyle = '#0a0510'
    const y = p.y - 104 - t * 18
    c.strokeText(g.judge.text, p.x, y)
    c.fillStyle = g.judge.tone === 'perfect' ? '#ffa8cf' : g.judge.tone === 'good' ? '#c9a2f5' : '#c9a9c0'
    c.fillText(g.judge.text, p.x, y)
    c.globalAlpha = 1
  }

  c.restore()

  // ---------- barra de batida ----------
  drawBeatBar(c, b, kick, g.beatFlash, skinColor, g.loadout.assist, viewCx)
}

function drawObstacle(c: CanvasRenderingContext2D, o: { x: number; y: number; w: number; h: number; round: boolean }, kind: string, accent: string, kick: number) {
  c.save()
  c.fillStyle = 'rgba(0,0,0,0.35)'
  c.beginPath()
  c.ellipse(o.x + o.w / 2, o.y + o.h + 4, o.w / 2 + 4, 8, 0, 0, TAU)
  c.fill()
  c.lineWidth = 3
  c.strokeStyle = '#0a0510'
  if (kind === 'pilar') {
    const cx = o.x + o.w / 2
    const cy = o.y + o.h / 2
    c.fillStyle = '#1f1028'
    c.beginPath()
    c.arc(cx, cy, o.w / 2, 0, TAU)
    c.fill()
    c.stroke()
    c.strokeStyle = '#4a2a5c'
    c.lineWidth = 1.5
    for (const r of [0.75, 0.55]) {
      c.beginPath()
      c.arc(cx, cy, (o.w / 2) * r, 0, TAU)
      c.stroke()
    }
    c.fillStyle = accent
    c.beginPath()
    c.arc(cx, cy, o.w * 0.15, 0, TAU)
    c.fill()
  } else if (kind === 'lapide') {
    c.fillStyle = '#2a1536'
    c.beginPath()
    c.moveTo(o.x, o.y + o.h)
    c.lineTo(o.x, o.y + o.w * 0.4)
    c.arc(o.x + o.w / 2, o.y + o.w * 0.4, o.w / 2, Math.PI, 0)
    c.lineTo(o.x + o.w, o.y + o.h)
    c.closePath()
    c.fill()
    c.stroke()
    c.fillStyle = '#14091a'
    c.fillRect(o.x + o.w * 0.18, o.y + o.h * 0.45, o.w * 0.64, o.h * 0.3)
    c.strokeStyle = accent
    c.lineWidth = 2
    for (const fx of [0.36, 0.64]) {
      c.beginPath()
      c.arc(o.x + o.w * fx, o.y + o.h * 0.6, o.w * 0.08, 0, TAU)
      c.stroke()
    }
  } else if (kind === 'estilhaco') {
    c.fillStyle = '#14091a'
    c.beginPath()
    c.moveTo(o.x + o.w / 2, o.y - 10)
    c.lineTo(o.x + o.w, o.y + o.h * 0.6)
    c.lineTo(o.x + o.w * 0.6, o.y + o.h)
    c.lineTo(o.x + o.w * 0.2, o.y + o.h * 0.9)
    c.lineTo(o.x, o.y + o.h * 0.4)
    c.closePath()
    c.fill()
    c.strokeStyle = alpha(accent, 0.6 + kick * 0.4)
    c.stroke()
  } else {
    // caixa de som de beco
    c.fillStyle = '#1f1028'
    c.beginPath()
    c.roundRect(o.x, o.y, o.w, o.h, 8)
    c.fill()
    c.stroke()
    const r = Math.min(o.w, o.h) * 0.3
    c.fillStyle = '#0a0510'
    c.beginPath()
    c.arc(o.x + o.w / 2, o.y + o.h / 2, r * (1 + kick * 0.12), 0, TAU)
    c.fill()
    c.strokeStyle = accent
    c.lineWidth = 2
    c.stroke()
  }
  c.restore()
}

function drawEnemy(c: CanvasRenderingContext2D, g: Game, e: Game['enemies'][number], accent: string, kick: number) {
  const b = audio.beat()
  if (!e.active) {
    // aviso de nascimento: círculo pulsando até a batida
    const left = Math.max(0, e.spawnAt - b)
    c.strokeStyle = alpha(accent, 0.8)
    c.lineWidth = 2.5
    c.setLineDash([6, 6])
    c.beginPath()
    c.arc(e.x, e.y, e.r + left * 14, 0, TAU)
    c.stroke()
    c.setLineDash([])
    return
  }
  c.fillStyle = 'rgba(0,0,0,0.35)'
  c.beginPath()
  c.ellipse(e.x, e.y + e.r * 0.9, e.r, e.r * 0.35, 0, 0, TAU)
  c.fill()
  if (e.wind) {
    c.fillStyle = alpha('#ff4f7b', 0.25 + kick * 0.3)
    c.beginPath()
    c.arc(e.x, e.y, e.r + 8, 0, TAU)
    c.fill()
  }
  const im = enemyImg(e.kind, accent)
  const s = e.r * 2.7 * (1 + kick * 0.08)
  const spin = e.kind === 'risco' ? g.time * 3 : 0
  if (ready(im)) {
    c.save()
    c.translate(e.x, e.y)
    if (spin) c.rotate(spin)
    c.drawImage(im, -s / 2, -s / 2 - (spin ? 0 : 4), s, s)
    c.restore()
  }
  if (e.flash > 0) {
    c.fillStyle = 'rgba(255,255,255,0.55)'
    c.beginPath()
    c.arc(e.x, e.y, e.r, 0, TAU)
    c.fill()
  }
  if (e.hp < e.max) {
    c.fillStyle = '#0a0510'
    c.fillRect(e.x - 16, e.y - e.r - 14, 32, 5)
    c.fillStyle = accent
    c.fillRect(e.x - 16, e.y - e.r - 14, 32 * Math.max(0, e.hp / e.max), 5)
  }
  if (e.stun > 0) {
    c.fillStyle = '#ffd36b'
    c.font = `700 14px ${PIXEL}`
    c.textAlign = 'center'
    c.fillText('✦ ✦', e.x, e.y - e.r - 18)
  }
}

function drawBoss(c: CanvasRenderingContext2D, boss: NonNullable<Game['boss']>, kick: number, time: number) {
  const im = bossImg(boss.id)
  const h = 190
  const wd = (200 / 240) * h
  const bob = Math.sin(time * 2) * 6
  c.fillStyle = 'rgba(0,0,0,0.4)'
  c.beginPath()
  c.ellipse(boss.x, boss.y + 86, 70, 16, 0, 0, TAU)
  c.fill()
  if (ready(im)) {
    c.save()
    c.translate(boss.x, boss.y + bob)
    c.scale(1 + kick * 0.04, 1 - kick * 0.03)
    if (boss.flash > 0) c.filter = 'brightness(2)'
    c.drawImage(im, -wd / 2, -h / 2 - 10, wd, h)
    c.restore()
  }
}

function drawPlayer(c: CanvasRenderingContext2D, g: Game, skin: string, color: string, kick: number) {
  const p = g.player
  // sombra
  c.fillStyle = 'rgba(0,0,0,0.45)'
  c.beginPath()
  c.ellipse(p.x, p.y + 6, 22, 7, 0, 0, TAU)
  c.fill()

  // carregando o Drop do Baixo
  if (p.charging) {
    const k = Math.min(4, p.chargeBeats) / 4
    c.strokeStyle = alpha(color, 0.4 + k * 0.6)
    c.lineWidth = 3 + k * 4
    c.beginPath()
    c.arc(p.x, p.y - 30, 40 + k * 40 + kick * 10, 0, TAU)
    c.stroke()
  }

  // golpe
  if (p.swing) {
    const s = p.swing
    const t = s.t / 0.2
    c.fillStyle = alpha(color, (s.beat ? 0.5 : 0.22) * t)
    c.beginPath()
    c.moveTo(p.x, p.y - 26)
    c.arc(p.x, p.y - 26, s.range, s.angle - 1.2, s.angle + 1.2)
    c.closePath()
    c.fill()
    if (s.beat) {
      c.strokeStyle = alpha('#ffeaf4', t)
      c.lineWidth = 4
      c.beginPath()
      c.arc(p.x, p.y - 26, s.range, s.angle - 1.2, s.angle + 1.2)
      c.stroke()
      c.fillStyle = alpha('#ffeaf4', t)
      for (const k of [-0.7, 0, 0.7]) heartPath(c, p.x + Math.cos(s.angle + k) * s.range, p.y - 26 + Math.sin(s.angle + k) * s.range, 14)
      c.fill()
    }
  }

  const im = nyxieImg(skin)
  if (!ready(im)) return
  const blink = p.inv > 0 && p.dashT <= 0 && Math.floor(g.time * 18) % 2 === 0
  if (blink) c.globalAlpha = 0.45
  const h = 88
  const wd = (im.naturalWidth / im.naturalHeight) * h
  const flip = Math.cos(p.face) < -0.2
  const step = p.moving ? Math.abs(Math.sin(p.walk)) * 4 : 0
  c.save()
  c.translate(p.x, p.y + 6 - step)
  c.scale((flip ? -1 : 1) * (1 + kick * 0.04), 1 - kick * 0.05)
  if (p.hurtT > 0) c.filter = 'brightness(1.6) saturate(3) hue-rotate(-30deg)'
  c.drawImage(im, -wd / 2, -h, wd, h)
  c.restore()
  c.globalAlpha = 1
}

/** Corações vindo dos dois lados e se encontrando no meio, na batida. */
function drawBeatBar(c: CanvasRenderingContext2D, b: number, kick: number, flash: number, color: string, assist: boolean, cx: number) {
  const y = H - 17
  const spread = 150
  c.save()
  c.fillStyle = 'rgba(10,5,16,0.8)'
  c.beginPath()
  c.roundRect(cx - spread - 30, y - 15, spread * 2 + 60, 30, 15)
  c.fill()
  const next = Math.ceil(b)
  for (let k = 0; k < 3; k++) {
    const dt = next + k - b
    const off = (dt / 3) * spread
    const a = 1 - dt / 3
    c.fillStyle = alpha(k === 0 ? '#ffa8cf' : '#9b5de0', a)
    for (const sx of [-1, 1]) {
      heartPath(c, cx + sx * off, y, 14)
      c.fill()
    }
  }
  const s = 24 + kick * 10 + flash * 6
  if (assist && kick > 0) {
    c.fillStyle = alpha(color, kick * 0.35)
    c.beginPath()
    c.arc(cx, y, 26, 0, TAU)
    c.fill()
  }
  c.fillStyle = flash > 0.2 ? '#ffeaf4' : color
  heartPath(c, cx, y, s)
  c.fill()
  c.restore()
}
