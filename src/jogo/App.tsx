import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as RPointerEvent, ReactNode } from 'react'
import { Heart, Pause, Play, Sparkle } from '../components/ui'
import { audio } from './audio'
import { BOSS_DATA_URL, BONES_URL } from './art'
import {
  DEATH_LINES,
  ENDING,
  GAME_WORLDS,
  INTRO,
  ROOMS,
  SKIN_COST,
  SKIN_GAME_TEXT,
  SKINS,
  UPGRADES,
  WHO_NAME,
  WORLD_LINES,
  type BossId,
  type Line,
  type Relic,
} from './content'
import { Game, H, W, type GameEvent, type RunStats } from './game'
import { render } from './render'
import { clearSave, fresh, loadSave, writeSave, type Save } from './save'

type Screen = 'titulo' | 'intro' | 'palco' | 'jogo' | 'fim'

export function App() {
  const [screen, setScreen] = useState<Screen>('titulo')
  const [save, setSave] = useState<Save>(loadSave)
  const [blocked, setBlocked] = useState(false)

  const update = useCallback((fn: (s: Save) => Save) => {
    setSave((s) => {
      const n = fn(s)
      writeSave(n)
      return n
    })
  }, [])

  // ajustes de som valem na hora
  useEffect(() => {
    audio.offset = save.settings.offset / 1000
    audio.setVolumes(save.settings.music, save.settings.sfx)
  }, [save.settings])

  // música de cada tela
  useEffect(() => {
    if (!audio.ctx) return
    if (screen === 'titulo' || screen === 'intro') void audio.play('titulo')
    if (screen === 'palco') void audio.play('palco')
    if (screen === 'fim') void audio.play('fim')
  }, [screen])

  const enter = async () => {
    try {
      await audio.init()
      audio.setVolumes(save.settings.music, save.settings.sfx)
      setBlocked(false)
    } catch {
      setBlocked(true)
      return
    }
    void audio.play('titulo')
    setScreen(save.seenIntro ? 'palco' : 'intro')
  }

  const skin = SKINS.find((s) => s.id === save.skin) ?? SKINS[0]
  const vars = { '--skin': skin.color, '--skin-bg': skin.bg } as CSSProperties

  return (
    <div className="jogo" style={vars}>
      {screen === 'titulo' && <Title onEnter={enter} blocked={blocked} save={save} />}
      {screen === 'intro' && (
        <Dialogue
          lines={INTRO}
          skin={skin.id}
          bg={GAME_WORLDS[0]}
          onDone={() => {
            update((s) => ({ ...s, seenIntro: true }))
            setScreen('palco')
          }}
        />
      )}
      {screen === 'palco' && <Palco save={save} update={update} onPlay={() => setScreen('jogo')} onStory={() => setScreen('intro')} />}
      {screen === 'jogo' && (
        <Run
          save={save}
          onExit={(stats, win) => {
            update((s) => ({
              ...s,
              notas: s.notas + stats.notas,
              runs: s.runs + 1,
              wins: s.wins + (win ? 1 : 0),
              bestWorld: Math.max(s.bestWorld, stats.world + (win ? 1 : 0)),
              trophies: [...new Set([...s.trophies, ...stats.bosses])],
              settings: { ...s.settings, tutorial: false },
            }))
            setScreen(win ? 'fim' : 'palco')
          }}
        />
      )}
      {screen === 'fim' && <Ending skin={skin.id} onDone={() => setScreen('palco')} />}
    </div>
  )
}

// ---------- título ----------

function Title({ onEnter, blocked, save }: { onEnter: () => void; blocked: boolean; save: Save }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.code === 'Enter' && onEnter()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })
  return (
    <main className="title-screen">
      <a className="back" href="/">
        ← voltar pra landing
      </a>
      <div className="title-art" aria-hidden="true">
        <span className="title-ring" />
        <img src={`/assets/jogo/nyxie-${save.skin}.webp`} alt="" draggable={false} />
        <Heart className="abs th h1" size={40} color="#f06ba8" />
        <Heart className="abs th h2" size={26} color="#9b5de0" />
        <Heart className="abs th h3" size={32} color="#ffa8cf" />
      </div>
      <div className="title-copy">
        <p className="eyebrow">UM RPG DE RITMO E AÇÃO</p>
        <h1 className="title-logo">
          <span>Nyxie</span> Dead Air
        </h1>
        <p className="title-lead">Cada batida é um golpe. Desça quatro mundos no compasso e traga de volta o que o Silêncio roubou.</p>
        <button className="btn btn-primary big" type="button" onClick={onEnter}>
          <Play size={20} color="#0a0510" />
          &nbsp;{save.seenIntro ? 'Continuar' : 'Começar'}
        </button>
        <p className="muted small-note">Com som, de preferência com fone. Enter também funciona.</p>
        {blocked && <p className="warn">O navegador segurou o som. Toca no botão de novo.</p>}
      </div>
    </main>
  )
}

// ---------- diálogos (abertura e final) ----------

function Dialogue({ lines, skin, bg, onDone, children }: { lines: Line[]; skin: string; bg: { from: string; to: string }; onDone: () => void; children?: ReactNode }) {
  const [i, setI] = useState(0)
  const line = lines[i]
  const next = useCallback(() => {
    audio.sfx('select')
    if (i + 1 >= lines.length) onDone()
    else setI(i + 1)
  }, [i, lines.length, onDone])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (['Enter', 'Space', 'KeyJ'].includes(e.code)) {
        e.preventDefault()
        next()
      }
      if (e.code === 'Escape') onDone()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [next, onDone])
  return (
    <main className="dialogue" style={{ '--from': bg.from, '--to': bg.to } as CSSProperties} onClick={next}>
      {children}
      <div className={`dlg-stage who-${line.who}`} aria-hidden="true">
        {(line.who === 'nyxie' || line.who === 'bones') && <img className="dlg-nyx" src={`/assets/jogo/nyxie-${skin}.webp`} alt="" draggable={false} />}
        {line.who === 'bones' && <img className="dlg-bones" src={BONES_URL} alt="" draggable={false} />}
        {line.who === 'irma' && <img className="dlg-irma" src="/assets/jogo/nyxie-violeta.webp" alt="" draggable={false} />}
      </div>
      <div className="dlg-box card" key={i} aria-live="polite">
        {WHO_NAME[line.who] && <p className="eyebrow">{WHO_NAME[line.who]}</p>}
        <p className={line.who === 'narra' ? 'dlg-narra' : 'dlg-text'}>{line.text}</p>
        <p className="dlg-hint">
          {i + 1}/{lines.length} · clique, Enter ou espaço
        </p>
      </div>
      <button
        className="dlg-skip"
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onDone()
        }}
      >
        Pular
      </button>
    </main>
  )
}

function Ending({ skin, onDone }: { skin: string; onDone: () => void }) {
  const [credits, setCredits] = useState(false)
  if (!credits) return <Dialogue lines={ENDING} skin={skin} bg={GAME_WORLDS[0]} onDone={() => setCredits(true)} />
  return (
    <main className="dialogue credits">
      <div className="card panel">
        <p className="eyebrow">FIM DA DESCIDA</p>
        <h2 className="panel-title">Velvet Static voltou a tocar.</h2>
        <p className="muted">Os quatro troféus estão no palco. A descida continua aberta: dá pra voltar com outro visual e caçar um combo maior.</p>
        <dl className="credit-list">
          <div>
            <dt>Design, personagem e arte</dt>
            <dd>biatriz</dd>
          </div>
          <div>
            <dt>Direção e produto</dt>
            <dd>Thalita Teles</dd>
          </div>
          <div>
            <dt>Código</dt>
            <dd>Claude, guiado e revisado</dd>
          </div>
        </dl>
        <div className="panel-actions">
          <button className="btn btn-primary" type="button" onClick={onDone} autoFocus>
            Voltar pro palco
          </button>
        </div>
      </div>
    </main>
  )
}

// ---------- palco (hub) ----------

type Tab = 'descer' | 'visual' | 'fones' | 'trofeus' | 'ajustes'

function Palco({ save, update, onPlay, onStory }: { save: Save; update: (fn: (s: Save) => Save) => void; onPlay: () => void; onStory: () => void }) {
  const [tab, setTab] = useState<Tab>('descer')
  const [confirmReset, setConfirmReset] = useState(false)
  const skin = SKINS.find((s) => s.id === save.skin) ?? SKINS[0]
  const set = save.settings

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code === 'Enter' && tab === 'descer' && !(e.target instanceof HTMLElement && e.target.closest('button, input, a'))) onPlay()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  const buySkin = (id: string) => {
    if (save.skins.includes(id)) return update((s) => ({ ...s, skin: id }))
    const cost = SKIN_COST[id]
    if (save.notas < cost) return
    audio.sfx('heart')
    update((s) => ({ ...s, notas: s.notas - cost, skins: [...s.skins, id], skin: id }))
  }
  const buyUpgrade = (id: string) => {
    const u = UPGRADES.find((x) => x.id === id)!
    const l = save.upgrades[id] ?? 0
    const cost = u.costs[l]
    if (cost === undefined || save.notas < cost) return
    audio.sfx('door')
    update((s) => ({ ...s, notas: s.notas - cost, upgrades: { ...s.upgrades, [id]: l + 1 } }))
  }
  const setSetting = <K extends keyof Save['settings']>(key: K, v: Save['settings'][K]) => update((s) => ({ ...s, settings: { ...s.settings, [key]: v } }))

  const tabs: [Tab, string][] = [
    ['descer', 'Descer'],
    ['visual', 'Guarda-roupa'],
    ['fones', 'Fones'],
    ['trofeus', 'Troféus'],
    ['ajustes', 'Ajustes'],
  ]

  return (
    <main className="palco">
      <header className="palco-top">
        <a className="back static" href="/">
          ← landing
        </a>
        <p className="notas" aria-label={`${save.notas} notas`}>
          <span className="nota-ico">♪</span>
          {save.notas}
        </p>
      </header>

      <section className="palco-stage" aria-label="Palco da Nyxie">
        <span className="title-ring" aria-hidden="true" />
        <img src={`/assets/jogo/nyxie-${skin.id}.webp`} alt={`Nyxie no visual ${skin.name}`} draggable={false} />
        <img className="palco-bones" src={BONES_URL} alt="" aria-hidden="true" />
        <div className="trophy-shelf" aria-hidden="true">
          {GAME_WORLDS.map((w) => (save.trophies.includes(w.boss) ? <img key={w.boss} src={BOSS_DATA_URL(w.boss)} alt="" /> : <span key={w.boss} />))}
        </div>
      </section>

      <section className="palco-panel">
        <p className="eyebrow">O PALCO · HUB DA NYXIE</p>
        <nav className="tabs" role="tablist">
          {tabs.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={`tab${tab === id ? ' is-on' : ''}`} type="button" onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </nav>

        {tab === 'descer' && (
          <div className="tab-body">
            <h2 className="panel-title">A descida</h2>
            <ol className="world-list">
              {GAME_WORLDS.map((w, i) => (
                <li key={w.n} style={{ '--from': w.from, '--to': w.to } as CSSProperties} className={save.trophies.includes(w.boss) ? 'is-done' : ''}>
                  <span className="w-n">{w.n}</span>
                  <span>
                    <b>{w.name}</b>
                    <small>
                      {w.bpmLabel} · {w.bossName}
                    </small>
                  </span>
                  {save.trophies.includes(w.boss) ? <Heart size={18} color="#ffeaf4" /> : i === 0 ? null : <span className="lock">?</span>}
                </li>
              ))}
            </ol>
            <p className="muted">
              Cada mundo tem {ROOMS.length - 1} salas e um chefe. Relíquias valem só pra descida. Notas ficam com você, mesmo quando a fita volta ao início.
            </p>
            <div className="panel-actions">
              <button className="btn btn-primary big" type="button" onClick={onPlay}>
                <Play size={20} color="#0a0510" />
                &nbsp;Descer ao Subsolo
              </button>
              <span className="muted small-note">
                {save.runs ? `${save.runs} descida${save.runs > 1 ? 's' : ''} · ${save.wins} vitória${save.wins === 1 ? '' : 's'}` : 'Primeira descida: o Bones explica no caminho.'}
              </span>
            </div>
          </div>
        )}

        {tab === 'visual' && (
          <div className="tab-body">
            <h2 className="panel-title">Guarda-roupa</h2>
            <p className="muted">Cada visual muda a Nyxie e traz um bônus. Desbloqueie com notas.</p>
            <ul className="skin-grid">
              {SKINS.map((s) => {
                const owned = save.skins.includes(s.id)
                const cost = SKIN_COST[s.id]
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      className={`skin-card${s.id === save.skin ? ' is-on' : ''}${owned ? '' : ' is-locked'}`}
                      onClick={() => buySkin(s.id)}
                      disabled={!owned && save.notas < cost}
                      style={{ '--c': s.color, '--b': s.bg } as CSSProperties}
                    >
                      <img src={`/assets/jogo/nyxie-${s.id}.webp`} alt="" draggable={false} />
                      <span className="skin-card-name">{s.name}</span>
                      <span className="skin-card-perk">{SKIN_GAME_TEXT[s.id]}</span>
                      <span className="skin-card-cta">{s.id === save.skin ? 'VESTINDO' : owned ? 'VESTIR' : `♪ ${cost}`}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {tab === 'fones' && (
          <div className="tab-body">
            <h2 className="panel-title">Loja de fones</h2>
            <p className="muted">Melhorias permanentes pros fones do Bones. Valem pra todas as descidas.</p>
            <ul className="shop">
              {UPGRADES.map((u) => {
                const l = save.upgrades[u.id] ?? 0
                const cost = u.costs[l]
                return (
                  <li key={u.id} className="card">
                    <div>
                      <b>{u.name}</b>
                      <p className="muted">{u.text}</p>
                      <span className="pips" aria-label={`Nível ${l} de ${u.costs.length}`}>
                        {u.costs.map((_, i) => (
                          <i key={i} className={i < l ? 'on' : ''} />
                        ))}
                      </span>
                    </div>
                    <button className="btn btn-secondary" type="button" disabled={cost === undefined || save.notas < cost} onClick={() => buyUpgrade(u.id)}>
                      {cost === undefined ? 'No máximo' : `♪ ${cost}`}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {tab === 'trofeus' && (
          <div className="tab-body">
            <h2 className="panel-title">Troféus</h2>
            <p className="muted">Cada chefe derrotado vira decoração viva no palco.</p>
            <ul className="trophies">
              {GAME_WORLDS.map((w) => {
                const got = save.trophies.includes(w.boss)
                return (
                  <li key={w.boss} className={`card${got ? '' : ' is-locked'}`}>
                    {got ? <img src={BOSS_DATA_URL(w.boss)} alt="" /> : <span className="lock big">?</span>}
                    <b>{got ? w.bossName : '???'}</b>
                    <small>
                      Mundo {w.n} · {w.name}
                    </small>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {tab === 'ajustes' && (
          <div className="tab-body settings">
            <h2 className="panel-title">Ajustes</h2>
            <label className="row">
              <span>
                <b>Modo Assistido</b>
                <small>Janela de acerto maior e a batida brilhando mais forte.</small>
              </span>
              <input type="checkbox" checked={set.assist} onChange={(e) => setSetting('assist', e.target.checked)} />
            </label>
            <label className="row col">
              <span>
                <b>Atraso do som: {set.offset} ms</b>
                <small>Se o golpe sempre sai "TARDE" mesmo no tempo, aumenta. Fone Bluetooth costuma pedir uns 150.</small>
              </span>
              <input type="range" min={-100} max={300} step={10} value={set.offset} onChange={(e) => setSetting('offset', Number(e.target.value))} />
            </label>
            <label className="row col">
              <span>
                <b>Música</b>
              </span>
              <input type="range" min={0} max={1} step={0.05} value={set.music} onChange={(e) => setSetting('music', Number(e.target.value))} />
            </label>
            <label className="row col">
              <span>
                <b>Efeitos</b>
              </span>
              <input type="range" min={0} max={1} step={0.05} value={set.sfx} onChange={(e) => setSetting('sfx', Number(e.target.value))} />
            </label>
            <label className="row">
              <span>
                <b>Tremer a tela</b>
              </span>
              <input type="checkbox" checked={set.shake} onChange={(e) => setSetting('shake', e.target.checked)} />
            </label>
            <label className="row">
              <span>
                <b>Dicas do Bones na primeira sala</b>
              </span>
              <input type="checkbox" checked={set.tutorial} onChange={(e) => setSetting('tutorial', e.target.checked)} />
            </label>
            <div className="panel-actions">
              <button className="btn btn-secondary" type="button" onClick={onStory}>
                Rever a abertura
              </button>
              {confirmReset ? (
                <button
                  className="btn btn-dark"
                  type="button"
                  onClick={() => {
                    clearSave()
                    update(() => fresh())
                    setConfirmReset(false)
                  }}
                >
                  Confirmar: apagar tudo
                </button>
              ) : (
                <button className="btn-link" type="button" onClick={() => setConfirmReset(true)}>
                  Apagar progresso
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </main>
  )
}

// ---------- a descida ----------

type Overlay =
  | { type: 'world'; index: number }
  | { type: 'relic'; options: Relic[]; reward: boolean }
  | { type: 'bossIntro'; id: BossId }
  | { type: 'bossDown'; id: BossId }
  | { type: 'death'; stats: RunStats; line: string }
  | { type: 'ending'; stats: RunStats }

type Hud = {
  hp: number
  maxHp: number
  notas: number
  combo: number
  meter: number
  world: number
  room: number
  boss: { id: BossId; hp: number; max: number; phase: number } | null
  hint: string | null
  charging: number
}

const MOVE: Record<string, [number, number]> = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
}
const ATK = ['KeyJ', 'KeyZ']
const DASH = ['KeyK', 'KeyX', 'ShiftLeft', 'ShiftRight']
const SPECIAL = ['KeyL', 'KeyC', 'Space']

function Run({ save, onExit }: { save: Save; onExit: (stats: RunStats, win: boolean) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const game = useRef<Game | null>(null)
  const [overlay, setOverlay] = useState<Overlay | null>(null)
  const [paused, setPaused] = useState(false)
  const [hud, setHud] = useState<Hud | null>(null)
  const pausedRef = useRef(false)
  const joy = useRef<{ id: number; ox: number; oy: number; x: number; y: number } | null>(null)
  const [knob, setKnob] = useState<{ ox: number; oy: number; x: number; y: number } | null>(null)
  const skin = SKINS.find((s) => s.id === save.skin) ?? SKINS[0]

  // cria a descida
  useEffect(() => {
    const g = new Game(
      { skin: save.skin, upgrades: save.upgrades, assist: save.settings.assist, shake: save.settings.shake, tutorial: save.settings.tutorial },
      (e: GameEvent) => {
        if (e.type === 'say') return
        if (e.type === 'death') return setOverlay({ type: 'death', stats: e.stats, line: DEATH_LINES[Math.floor(Math.random() * DEATH_LINES.length)] })
        setOverlay(e)
      },
    )
    game.current = g
    g.startRun()
    if (import.meta.env.DEV) Object.assign(window, { __nyxieGame: g })
    return () => {
      game.current = null
      audio.setTier(0)
      audio.setBoss(false)
      audio.setSilence(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pause = useCallback(() => {
    const g = game.current
    if (!g || pausedRef.current || g.mode !== 'play') return
    pausedRef.current = true
    setPaused(true)
    void audio.pause()
  }, [])
  const resume = async () => {
    await audio.resume()
    pausedRef.current = false
    setPaused(false)
  }

  // laço do jogo
  useEffect(() => {
    const cv = canvas.current!
    const ctx = cv.getContext('2d')!
    const keys = new Set<string>()
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let last = performance.now()
    let hudT = 0
    let cam = -1

    const resize = () => {
      const r = cv.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      cv.width = Math.round(r.width * dpr)
      cv.height = Math.round(r.height * dpr)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(cv)

    const frame = (now: number) => {
      const g = game.current
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (g) {
        if (!joy.current) {
          let x = 0
          let y = 0
          keys.forEach((k) => {
            const m = MOVE[k]
            if (m) {
              x += m[0]
              y += m[1]
            }
          })
          g.input = { x, y }
        }
        if (!pausedRef.current) g.update(dt)
        // escala a sala para caber na tela; com o celular em pé, mostra um pedaço e a câmera segue a Nyxie
        const cw = cv.width
        const ch = cv.height
        let s = Math.min(cw / W, ch / H)
        let target = W / 2
        if (cw / W < 0.75 * (ch / H) && g.player) {
          s = Math.min(ch / H, cw / 520)
          const half = cw / s / 2
          target = Math.max(half, Math.min(W - half, g.player.x))
        }
        cam = cam < 0 ? target : cam + (target - cam) * Math.min(1, dt * 8)
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.fillStyle = '#0a0510'
        ctx.fillRect(0, 0, cw, ch)
        ctx.setTransform(s, 0, 0, s, cw / 2 - cam * s, (ch - H * s) / 2)
        if (g.player) render(ctx, g, skin.id, skin.color, reduce, cam)

        hudT -= dt
        if (hudT <= 0 && g.player) {
          hudT = 0.08
          const b = g.boss
          setHud({
            hp: g.player.hp,
            maxHp: g.player.maxHp,
            notas: g.notas,
            combo: g.combo,
            meter: g.meter,
            world: g.world,
            room: g.room,
            boss: b && !b.dead ? { id: b.id, hp: b.hp, max: b.max, phase: b.phase } : null,
            hint: g.hint && g.hint.until > g.time ? g.hint.text : null,
            charging: g.player.charging ? g.player.chargeBeats : -1,
          })
        }
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    const down = (e: KeyboardEvent) => {
      const g = game.current
      if (!g) return
      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault()
        return pausedRef.current ? undefined : pause()
      }
      if (MOVE[e.code]) {
        e.preventDefault()
        keys.add(e.code)
      }
      if (e.repeat || pausedRef.current) return
      if (ATK.includes(e.code)) {
        e.preventDefault()
        g.attack()
      } else if (DASH.includes(e.code)) {
        e.preventDefault()
        g.dash()
      } else if (SPECIAL.includes(e.code)) {
        e.preventDefault()
        g.chargeStart()
      }
    }
    const up = (e: KeyboardEvent) => {
      keys.delete(e.code)
      if (SPECIAL.includes(e.code)) game.current?.chargeRelease()
    }
    const blur = () => {
      keys.clear()
      pause()
    }
    const hidden = () => document.hidden && blur()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [pause, skin.id, skin.color])

  // ---------- toque: joystick à esquerda, botões à direita ----------
  const onJoyDown = (e: RPointerEvent) => {
    if (e.pointerType === 'mouse') {
      game.current?.attack()
      return
    }
    const r = wrap.current!.getBoundingClientRect()
    if (e.clientX - r.left > r.width * 0.5) return
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    joy.current = { id: e.pointerId, ox: e.clientX - r.left, oy: e.clientY - r.top, x: 0, y: 0 }
    setKnob({ ox: joy.current.ox, oy: joy.current.oy, x: 0, y: 0 })
  }
  const onJoyMove = (e: RPointerEvent) => {
    const j = joy.current
    if (!j || j.id !== e.pointerId) return
    const r = wrap.current!.getBoundingClientRect()
    let dx = e.clientX - r.left - j.ox
    let dy = e.clientY - r.top - j.oy
    const len = Math.hypot(dx, dy)
    if (len > 50) {
      dx = (dx / len) * 50
      dy = (dy / len) * 50
    }
    j.x = dx
    j.y = dy
    if (game.current) game.current.input = { x: dx / 50, y: dy / 50 }
    setKnob({ ox: j.ox, oy: j.oy, x: dx, y: dy })
  }
  const onJoyUp = (e: RPointerEvent) => {
    if (joy.current?.id !== e.pointerId) return
    joy.current = null
    if (game.current) game.current.input = { x: 0, y: 0 }
    setKnob(null)
  }
  const pad = (fn: (g: Game) => void) => (e: RPointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (game.current && !pausedRef.current) fn(game.current)
  }

  // ---------- cartões ----------
  const close = (then: (g: Game) => void) => {
    const g = game.current
    setOverlay(null)
    if (g) then(g)
  }

  const w = GAME_WORLDS[hud?.world ?? 0]

  return (
    <div className="run" style={{ '--from': w.from, '--to': w.to } as CSSProperties}>
      <div className="run-stage" ref={wrap} onPointerDown={onJoyDown} onPointerMove={onJoyMove} onPointerUp={onJoyUp} onPointerCancel={onJoyUp}>
        {hud?.hint && (
          <p className="bones-hint" key={hud.hint}>
            <img src={BONES_URL} alt="" />
            {hud.hint}
          </p>
        )}
        <canvas ref={canvas} className="run-canvas" aria-label="Jogo: Nyxie descendo pelos mundos" />
        {knob && (
          <span className="joy" style={{ left: knob.ox, top: knob.oy }} aria-hidden="true">
            <span style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
          </span>
        )}
      </div>

      {hud && (
        <div className="hud-bar">
          <div className="hud-left">
            <span className="hp" aria-label={`Vida: ${hud.hp} de ${hud.maxHp}`}>
              {Array.from({ length: hud.maxHp }, (_, i) => (
                <Heart key={i} size={22} color={i < hud.hp ? skin.color : '#4a2a5c'} />
              ))}
            </span>
            <small>
              MUNDO {w.n} · {ROOMS[hud.room] === 'chefe' ? 'CHEFE' : `SALA ${hud.room + 1}/${ROOMS.length}`}
            </small>
          </div>
          <div className="hud-mid">
            {hud.boss ? (
              <div className="boss-bar">
                <small>
                  {GAME_WORLDS[hud.world].bossName.toUpperCase()} · FASE {hud.boss.phase + 1}
                </small>
                <span className="bar">
                  <span style={{ width: `${(hud.boss.hp / hud.boss.max) * 100}%` }} />
                </span>
              </div>
            ) : (
              <p className={`combo-hud${hud.combo >= 8 ? ' is-hot' : ''}`}>
                {hud.combo > 1 ? `x${hud.combo}` : ''}
                <small>{hud.combo >= 32 ? 'MIXTAPE COMPLETA' : hud.combo >= 16 ? 'MIXTAPE: 2 FAIXAS' : hud.combo >= 8 ? 'MIXTAPE: 1 FAIXA' : hud.combo > 1 ? 'COMBO' : ''}</small>
              </p>
            )}
          </div>
          <div className="hud-right">
            <span className="notas small">
              <span className="nota-ico">♪</span>
              {hud.notas}
            </span>
            <span className={`meter${hud.meter >= 100 ? ' is-full' : ''}`} aria-label={`Barra do Bones: ${Math.round(hud.meter)}%`}>
              <img src={BONES_URL} alt="" />
              <span className="bar">
                <span style={{ width: `${hud.meter}%` }} />
              </span>
            </span>
            <button className="icon-btn" type="button" onClick={pause} aria-label="Pausar">
              <Pause size={18} color="#ffeaf4" />
            </button>
          </div>
        </div>
      )}


      <div className="touch-pads" aria-hidden="true">
        <button type="button" className="tpad dash" onPointerDown={pad((g) => g.dash())} tabIndex={-1}>
          ESQUIVA
        </button>
        <button
          type="button"
          className={`tpad drop${hud && hud.meter >= 100 ? ' is-ready' : ''}`}
          onPointerDown={pad((g) => g.chargeStart())}
          onPointerUp={pad((g) => g.chargeRelease())}
          onPointerCancel={pad((g) => g.chargeRelease())}
          tabIndex={-1}
        >
          <Sparkle size={16} color="currentColor" />
          {hud && hud.charging >= 0 ? `${Math.min(4, hud.charging)}/4` : 'DROP'}
        </button>
        <button type="button" className="tpad atk" onPointerDown={pad((g) => g.attack())} tabIndex={-1}>
          <Heart size={18} color="currentColor" />
          GOLPE
        </button>
      </div>
      <p className="keys-help">
        <kbd>WASD</kbd> anda · <kbd>J</kbd> golpe · <kbd>K</kbd> esquiva · segura <kbd>L</kbd> 4 tempos: Drop · <kbd>Esc</kbd> pausa
      </p>

      {overlay?.type === 'world' && (
        <Card onGo={() => close((g) => g.resume())} go="Descer">
          <p className="eyebrow">
            MUNDO {GAME_WORLDS[overlay.index].n} · {GAME_WORLDS[overlay.index].bpmLabel}
          </p>
          <h2 className="panel-title">{GAME_WORLDS[overlay.index].name}</h2>
          <p className="muted">{GAME_WORLDS[overlay.index].text}</p>
        </Card>
      )}
      {overlay?.type === 'bossIntro' && (
        <Card onGo={() => close((g) => g.resume())} go="Bora">
          <img className="card-boss" src={BOSS_DATA_URL(overlay.id)} alt="" />
          <p className="eyebrow">CHEFE · {GAME_WORLDS.find((x) => x.boss === overlay.id)?.bpmLabel}</p>
          <h2 className="panel-title">{GAME_WORLDS.find((x) => x.boss === overlay.id)?.bossName}</h2>
          <p className="bones-line">
            <img src={BONES_URL} alt="" />
            {WORLD_LINES[overlay.id].boss[0]}
          </p>
        </Card>
      )}
      {overlay?.type === 'bossDown' && (
        <Card onGo={() => close((g) => g.afterBoss())} go="Continuar">
          <p className="eyebrow">CHEFE DERROTADO</p>
          <h2 className="panel-title">Você recuperou {GAME_WORLDS.find((x) => x.boss === overlay.id)?.stolen}.</h2>
          {WORLD_LINES[overlay.id].down !== '...' && (
            <p className="bones-line">
              <img src={BONES_URL} alt="" />
              {WORLD_LINES[overlay.id].down}
            </p>
          )}
        </Card>
      )}
      {overlay?.type === 'relic' && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="Escolha uma relíquia">
          <div className="relic-wrap">
            <p className="eyebrow">{overlay.reward ? 'RECOMPENSA DO CHEFE' : 'BAÚ DE RELÍQUIAS'}</p>
            <h2 className="panel-title">Escolhe uma peça pros fones</h2>
            <ul className="relics">
              {overlay.options.map((r, i) => (
                <li key={r.id}>
                  <button
                    type="button"
                    className={`relic card kind-${r.kind}`}
                    autoFocus={i === 0}
                    onClick={() => {
                      audio.sfx('heart')
                      close((g) => g.takeRelic(r.id))
                    }}
                  >
                    <span className="relic-kind">{r.kind.toUpperCase()}</span>
                    <b>{r.name}</b>
                    <span className="muted">{r.text}</span>
                  </button>
                </li>
              ))}
            </ul>
            <button className="btn-link" type="button" onClick={() => close((g) => g.takeRelic(null))}>
              Deixar pra lá
            </button>
          </div>
        </div>
      )}
      {overlay?.type === 'death' && (
        <Card onGo={() => onExit(overlay.stats, false)} go="Voltar pro palco">
          <p className="eyebrow">
            MUNDO {GAME_WORLDS[overlay.stats.world].n} · {GAME_WORLDS[overlay.stats.world].name.toUpperCase()}
          </p>
          <h2 className="panel-title">A fita voltou ao início.</h2>
          <p className="bones-line">
            <img src={BONES_URL} alt="" />
            {overlay.line}
          </p>
          <Stats stats={overlay.stats} />
        </Card>
      )}
      {overlay?.type === 'ending' && (
        <Card onGo={() => onExit(overlay.stats, true)} go="Ver o final">
          <p className="eyebrow">O SUBSOLO CAIU</p>
          <h2 className="panel-title">O Silêncio rachou.</h2>
          <Stats stats={overlay.stats} />
        </Card>
      )}

      {paused && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="Pausa">
          <div className="card panel small-panel">
            <p className="eyebrow">PAUSA</p>
            <h2 className="panel-title">Respira.</h2>
            <p className="muted">A batida espera você.</p>
            <div className="panel-actions">
              <button className="btn btn-primary" type="button" onClick={resume} autoFocus>
                <Play size={18} color="#0a0510" />
                &nbsp;Continuar
              </button>
              <button
                className="btn btn-secondary"
                type="button"
                onClick={async () => {
                  await audio.resume()
                  const g = game.current
                  onExit(g ? { ...g.stats, notas: g.notas, world: g.world } : { kills: 0, notas: 0, perfect: 0, off: 0, best: 0, rooms: 0, world: 0, bosses: [] }, false)
                }}
              >
                Desistir (guarda as notas)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Card({ children, go, onGo }: { children: ReactNode; go: string; onGo: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'KeyJ') {
        e.preventDefault()
        onGo()
      }
    }
    // pequena trava: quem estava apertando J no meio da luta não pula o cartão sem ler
    const t = window.setTimeout(() => window.addEventListener('keydown', k), 450)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('keydown', k)
    }
  }, [onGo])
  return (
    <div className="overlay" role="dialog" aria-modal="true">
      <div className="card panel">
        {children}
        <div className="panel-actions">
          <button className="btn btn-primary" type="button" onClick={onGo}>
            {go}
          </button>
          <span className="muted small-note">ou Enter</span>
        </div>
      </div>
    </div>
  )
}

function Stats({ stats }: { stats: RunStats }) {
  const rows: [string, string | number][] = [
    ['Notas', `♪ ${stats.notas}`],
    ['Inimigos', stats.kills],
    ['No tempo', stats.perfect],
    ['Maior combo', `x${stats.best}`],
    ['Salas', stats.rooms],
    ['Chefes', stats.bosses.length],
  ]
  return (
    <dl className="stats">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}
