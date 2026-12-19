/**
 * Som do jogo: um AudioContext só, um relógio de batidas e um sequenciador que compõe as trilhas na hora.
 *
 * O relógio é a peça central. Tudo que pulsa (inimigos, chefes, o julgamento do golpe) pergunta a ele
 * "em que batida estamos?". Ele é um mapa de andamento: trechos com BPM fixo, para o Subsolo poder
 * trocar de BPM no meio da luta sem a contagem de batidas pular.
 *
 * As músicas são escritas como padrões de 16 passos por compasso (src/jogo/audio.ts → SONGS) e tocadas
 * por instrumentos feitos com osciladores e ruído. Cada faixa mora numa camada: a camada 0 toca sempre,
 * as camadas 1 a 3 entram conforme o combo cresce (os "Combos Mixtape" da landing), e a camada de chefe
 * entra na sala do chefe. O Mundo 02 toca a trilha original (MP3) por baixo das camadas.
 */
import { TRACK } from '../audio/engine'

// ---------- relógio ----------

type Segment = { t0: number; b0: number; bpm: number }

export class Clock {
  private segs: Segment[] = [{ t0: 0, b0: 0, bpm: 120 }]

  reset(t0: number, bpm: number) {
    this.segs = [{ t0, b0: 0, bpm }]
  }
  /** Novo andamento a partir da batida b (em diante). */
  change(b: number, bpm: number) {
    const t0 = this.timeAt(b)
    this.segs = this.segs.filter((s) => s.b0 < b)
    this.segs.push({ t0, b0: b, bpm })
    if (this.segs.length > 8) this.segs.splice(0, this.segs.length - 8)
  }
  beatAt(t: number) {
    let s = this.segs[0]
    for (const x of this.segs) if (x.t0 <= t) s = x
    return s.b0 + ((t - s.t0) * s.bpm) / 60
  }
  timeAt(b: number) {
    let s = this.segs[0]
    for (const x of this.segs) if (x.b0 <= b) s = x
    return s.t0 + ((b - s.b0) * 60) / s.bpm
  }
  bpmAt(b: number) {
    let s = this.segs[0]
    for (const x of this.segs) if (x.b0 <= b) s = x
    return s.bpm
  }
}

// ---------- músicas ----------

type Inst = 'kick' | 'snare' | 'clap' | 'hat' | 'click' | 'bass' | 'pluck' | 'lead' | 'pad' | 'organ'
/** layer: 0 sempre, 1-3 combo, 4 chefe, 9 só no silêncio */
type Track = { inst: Inst; layer: number; pat: string; vol?: number; oct?: number }
export type SongId = 'titulo' | 'palco' | 'w1' | 'w2' | 'w3' | 'w4' | 'fim'
type Song = { bpm: number; root: number; chords: number[][]; scale: number[]; tracks: Track[]; mp3?: boolean }

const MINOR = [0, 2, 3, 5, 7, 8, 10]
const HARM = [0, 2, 3, 5, 7, 8, 11]
const PHRYG = [0, 1, 3, 5, 7, 8, 10]
const MAJOR = [0, 2, 4, 5, 7, 9, 11]

const SONGS: Record<SongId, Song> = {
  // título: a trilha original sozinha
  titulo: { bpm: TRACK.bpm, root: 57, chords: [[0]], scale: MINOR, mp3: true, tracks: [] },

  // palco (hub): lo-fi calmo em fá maior
  palco: {
    bpm: 84,
    root: 53,
    chords: [
      [0, 4, 7, 11],
      [-1, 2, 6, 9],
      [-3, 0, 4, 7],
      [-5, -1, 2, 6],
    ],
    scale: MAJOR,
    tracks: [
      { inst: 'kick', layer: 0, pat: 'x.....x...x.....', vol: 0.6 },
      { inst: 'hat', layer: 0, pat: '..x...x...x...x.', vol: 0.25 },
      { inst: 'snare', layer: 0, pat: '....x.......x...', vol: 0.3 },
      { inst: 'bass', layer: 0, pat: '0-......0...2...', vol: 0.5 },
      { inst: 'pad', layer: 0, pat: 'x---------------', vol: 0.18 },
      { inst: 'pluck', layer: 0, pat: '..2...1...3...2.', vol: 0.18 },
    ],
  },

  // Mundo 01, Velvet Static: synthwave de beco em lá menor, 96 BPM
  w1: {
    bpm: 96,
    root: 57,
    chords: [
      [0, 3, 7],
      [-4, 0, 3],
      [3, 7, 10],
      [-2, 2, 5],
    ],
    scale: MINOR,
    tracks: [
      { inst: 'kick', layer: 0, pat: 'x.......x.x.....' },
      { inst: 'hat', layer: 0, pat: 'x.x.x.x.x.x.x.x.', vol: 0.3 },
      { inst: 'snare', layer: 0, pat: '....x.......x...', vol: 0.55 },
      { inst: 'bass', layer: 0, pat: '0.0.0.0+0.0.0.0+', vol: 0.55 },
      { inst: 'pad', layer: 1, pat: 'x---------------', vol: 0.16 },
      { inst: 'clap', layer: 1, pat: '....x.......x..x', vol: 0.35 },
      { inst: 'pluck', layer: 2, pat: '0120120120120120', vol: 0.16 },
      { inst: 'lead', layer: 3, pat: '4-.-3-.-2---0---2-.-3-.-4---5---4-.-2-.-4-5-6---5-4-3-2-1-------', vol: 0.17 },
      { inst: 'kick', layer: 4, pat: '..x.......x...x.', vol: 0.7 },
      { inst: 'hat', layer: 4, pat: '.x.x.x.x.x.x.x.x', vol: 0.15 },
    ],
  },

  // Mundo 02, Cemitério de Fitas: a trilha original e camadas de percussão por cima
  w2: {
    bpm: TRACK.bpm,
    root: 57,
    chords: [[0]],
    scale: MINOR,
    mp3: true,
    tracks: [
      { inst: 'clap', layer: 1, pat: '....x.......x...', vol: 0.35 },
      { inst: 'hat', layer: 2, pat: '.x.x.x.x.x.x.x.x', vol: 0.22 },
      { inst: 'click', layer: 3, pat: 'x...x...x...x...', vol: 0.2 },
      { inst: 'kick', layer: 4, pat: 'x...x...x...x..x', vol: 0.6 },
    ],
  },

  // Mundo 03, Catedral de Vinil: órgão e cravo em ré menor harmônico, 140 BPM
  w3: {
    bpm: 140,
    root: 50,
    chords: [
      [0, 3, 7],
      [-4, 0, 3],
      [-7, -4, 0],
      [-5, -1, 2],
    ],
    scale: HARM,
    tracks: [
      { inst: 'kick', layer: 0, pat: 'x...x...x...x...' },
      { inst: 'hat', layer: 0, pat: '..x...x...x...x.', vol: 0.3 },
      { inst: 'bass', layer: 0, pat: '0.0.0.0.0.0.0.0.', vol: 0.5 },
      { inst: 'organ', layer: 1, pat: 'x---------------', vol: 0.12 },
      { inst: 'snare', layer: 1, pat: '....x.......x...', vol: 0.4 },
      { inst: 'pluck', layer: 2, pat: '0123432101234321', vol: 0.15 },
      { inst: 'lead', layer: 3, pat: '7---6-5-4---3---3---4-5-6---5---2---3-4-5---4---6---5-4-6-------', vol: 0.15 },
      { inst: 'snare', layer: 4, pat: '..x...x...x.x.xx', vol: 0.25 },
    ],
  },

  // Mundo 04, O Subsolo Lo-Fi: mi frígio, BPM decidido pelo jogo
  w4: {
    bpm: 80,
    root: 52,
    chords: [
      [0, 3, 7],
      [1, 5, 8],
      [0, 3, 7],
      [-2, 2, 5],
    ],
    scale: PHRYG,
    tracks: [
      { inst: 'kick', layer: 0, pat: 'x.......x..x....' },
      { inst: 'bass', layer: 0, pat: '0---------------', vol: 0.5 },
      { inst: 'hat', layer: 0, pat: '....x.......x...', vol: 0.3 },
      { inst: 'pad', layer: 1, pat: 'x---------------', vol: 0.15 },
      { inst: 'pluck', layer: 2, pat: '0...1...2...1...', vol: 0.2 },
      { inst: 'lead', layer: 3, pat: '0-1-0---3-1-0---', vol: 0.15 },
      { inst: 'kick', layer: 4, pat: '...x..x...x..x..', vol: 0.6 },
      { inst: 'snare', layer: 4, pat: '....x.......x...', vol: 0.4 },
      { inst: 'click', layer: 9, pat: 'x...x...x...x...', vol: 0.5 },
    ],
  },

  // final: o palco em festa
  fim: {
    bpm: 112,
    root: 53,
    chords: [
      [0, 4, 7],
      [-3, 0, 4],
      [-7, -3, 0],
      [-5, -1, 2],
    ],
    scale: MAJOR,
    tracks: [
      { inst: 'kick', layer: 0, pat: 'x...x...x...x...' },
      { inst: 'clap', layer: 0, pat: '....x.......x...', vol: 0.4 },
      { inst: 'hat', layer: 0, pat: '..x...x...x...x.', vol: 0.3 },
      { inst: 'bass', layer: 0, pat: '0.0+0.0+0.0+0.0+', vol: 0.5 },
      { inst: 'pad', layer: 0, pat: 'x---------------', vol: 0.15 },
      { inst: 'pluck', layer: 0, pat: '0120120120120120', vol: 0.14 },
      { inst: 'lead', layer: 0, pat: '4---5-4-2---0---0---2-4-5---4---4-5-6-7---6-5-4---2---1-2-4-----', vol: 0.15 },
    ],
  },
}

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12)

// ---------- motor ----------

type SfxName =
  | 'hit'
  | 'weak'
  | 'hurt'
  | 'dash'
  | 'shot'
  | 'kill'
  | 'note'
  | 'heart'
  | 'door'
  | 'drop'
  | 'charge'
  | 'enemy'
  | 'boss'
  | 'select'
  | 'spawn'

class GameAudio {
  ctx: AudioContext | null = null
  readonly clock = new Clock()
  /** atraso extra escolhido pela pessoa (calibração), em segundos */
  offset = 0
  private master!: GainNode
  private musicBus!: GainNode
  private sfxBus!: GainNode
  private layers: GainNode[] = []
  private tick!: GainNode
  private noise!: AudioBuffer
  private mp3: AudioBuffer | null = null
  private mp3Loading: Promise<void> | null = null
  private mp3Src: AudioBufferSourceNode | null = null
  private song: Song | null = null
  private songId: SongId | null = null
  /** batida em que a música atual começou (os compassos contam a partir dela) */
  startBeat = 0
  private step = 0
  private timer = 0
  private tier = 0
  private boss = false
  private lastSfx: Record<string, number> = {}
  private silent = false

  /** Precisa de um clique: os navegadores só liberam áudio depois de uma interação. */
  async init() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new Ctx({ latencyHint: 'interactive' })
      this.ctx = ctx
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -14
      comp.ratio.value = 4
      this.master = ctx.createGain()
      this.master.gain.value = 0.9
      this.master.connect(comp).connect(ctx.destination)
      this.musicBus = ctx.createGain()
      this.musicBus.connect(this.master)
      this.sfxBus = ctx.createGain()
      this.sfxBus.connect(this.master)
      this.tick = ctx.createGain()
      this.tick.gain.value = 0
      this.tick.connect(this.master)
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const d = this.noise.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      this.timer = window.setInterval(() => this.schedule(), 25)
    }
    if (this.ctx.state !== 'running') await this.ctx.resume()
    this.loadMp3()
  }

  private loadMp3() {
    if (this.mp3Loading || !this.ctx) return this.mp3Loading
    this.mp3Loading = fetch(TRACK.src)
      .then((r) => r.arrayBuffer())
      .then((b) => this.ctx!.decodeAudioData(b))
      .then((buf) => {
        this.mp3 = buf
      })
      .catch(() => {
        // sem a trilha: o Mundo 02 toca só as camadas sintetizadas
      })
    return this.mp3Loading
  }

  setVolumes(music: number, sfx: number) {
    if (!this.ctx) return
    this.musicBus.gain.value = music
    this.sfxBus.gain.value = sfx
  }

  /** Tempo do áudio agora, suavizado entre os blocos do AudioContext. */
  now() {
    const ctx = this.ctx
    if (!ctx) return 0
    const ts = ctx.getOutputTimestamp?.()
    if (ts && ts.contextTime !== undefined && ts.performanceTime !== undefined && ctx.state === 'running') {
      return ts.contextTime + Math.max(0, performance.now() - ts.performanceTime) / 1000
    }
    return ctx.currentTime
  }

  /** O que a pessoa está ouvindo agora (desconta a latência de saída e a calibração). */
  heard() {
    const ctx = this.ctx
    if (!ctx) return 0
    const lat = (ctx as AudioContext & { outputLatency?: number }).outputLatency ?? ctx.baseLatency ?? 0
    return this.now() - ('getOutputTimestamp' in ctx ? 0 : lat) - this.offset
  }

  /** Batida que a pessoa está ouvindo, com fração. */
  beat() {
    return this.clock.beatAt(this.heard())
  }
  spb(b = this.beat()) {
    return 60 / this.clock.bpmAt(b)
  }

  get playingSong() {
    return this.songId
  }

  /** Troca de música na próxima batida, sem zerar a contagem. Devolve a batida em que ela começa. */
  async play(id: SongId, bpm?: number) {
    const ctx = this.ctx
    if (!ctx) return 0
    const song = { ...SONGS[id] }
    if (bpm) song.bpm = bpm
    if (song.mp3 && !this.mp3) await this.loadMp3()

    // sai a música anterior
    for (const g of this.layers) {
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.08)
      window.setTimeout(() => g.disconnect(), 600)
    }
    if (this.mp3Src) {
      const src = this.mp3Src
      try {
        src.stop(ctx.currentTime + 0.3)
      } catch {
        // já parado
      }
      this.mp3Src = null
    }

    // nova música na primeira batida inteira que esteja a pelo menos 0,15 s daqui
    const t = ctx.currentTime + 0.15
    let b: number
    if (!this.song) {
      b = 0
      this.clock.reset(t, song.bpm)
    } else {
      b = Math.ceil(this.clock.beatAt(t))
      this.clock.change(b, song.bpm)
    }
    this.startBeat = b
    this.step = b * 4
    this.song = song
    this.songId = id

    this.layers = [0, 1, 2, 3, 4].map((i) => {
      const g = ctx.createGain()
      g.gain.value = i === 0 ? 1 : i === 4 ? (this.boss ? 1 : 0) : i <= this.tier ? 1 : 0
      g.connect(this.musicBus)
      return g
    })

    if (song.mp3 && this.mp3) {
      const src = ctx.createBufferSource()
      src.buffer = this.mp3
      src.loop = true
      // o loop fecha exatamente em 60 batidas (15 compassos): a contagem nunca escorrega
      src.loopStart = TRACK.firstBeat
      src.loopEnd = TRACK.firstBeat + (60 * 60) / TRACK.bpm
      const g = ctx.createGain()
      g.gain.value = 0.55
      src.connect(g).connect(this.layers[0])
      src.start(Math.max(ctx.currentTime, this.clock.timeAt(b) - TRACK.firstBeat))
      this.mp3Src = src
    }
    return b
  }

  /** Muda o BPM no começo do próximo compasso da música atual. Devolve a batida da troca. */
  changeTempo(bpm: number) {
    const ctx = this.ctx
    if (!ctx || !this.song) return 0
    const minB = this.clock.beatAt(ctx.currentTime + 0.25)
    const rel = Math.ceil((minB - this.startBeat) / 4) * 4
    const b = this.startBeat + rel
    this.clock.change(b, bpm)
    return b
  }

  /** Camadas do combo: 0 a 3. */
  setTier(tier: number) {
    if (tier === this.tier || !this.ctx) return
    this.tier = tier
    this.layers.forEach((g, i) => {
      if (i >= 1 && i <= 3) g.gain.setTargetAtTime(i <= tier ? 1 : 0, this.ctx!.currentTime, 0.05)
    })
  }
  setBoss(on: boolean) {
    this.boss = on
    if (this.ctx && this.layers[4]) this.layers[4].gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.1)
  }
  /** O Silêncio: a música some e fica só um tique na batida. */
  setSilence(on: boolean) {
    if (on === this.silent || !this.ctx) return
    this.silent = on
    const t = this.ctx.currentTime
    this.musicBus.gain.cancelScheduledValues(t)
    this.musicBus.gain.setTargetAtTime(on ? 0.04 : 1, t, on ? 0.03 : 0.08)
    this.tick.gain.setTargetAtTime(on ? 1 : 0, t, 0.02)
  }

  async pause() {
    if (this.ctx?.state === 'running') await this.ctx.suspend()
  }
  async resume() {
    if (this.ctx && this.ctx.state !== 'running') await this.ctx.resume()
  }

  // ---------- sequenciador ----------

  private schedule() {
    const ctx = this.ctx
    const song = this.song
    if (!ctx || !song || ctx.state !== 'running') return
    const horizon = ctx.currentTime + 0.12
    for (;;) {
      const t = this.clock.timeAt(this.step / 4)
      if (t > horizon) break
      if (t >= ctx.currentTime - 0.02) this.playStep(song, this.step - this.startBeat * 4, t)
      this.step++
    }
  }

  private playStep(song: Song, rel: number, t: number) {
    const bar = Math.floor(rel / 16)
    const pos = rel % 16
    const chord = song.chords[bar % song.chords.length]
    const stepDur = this.clock.timeAt(this.step / 4 + 0.25) - t
    for (const tr of song.tracks) {
      const bars = tr.pat.length / 16
      const at = (bar % bars) * 16 + pos
      const c = tr.pat[at]
      if (!c || c === '.' || c === '-') continue
      let hold = 1
      while (tr.pat[at + hold] === '-') hold++
      const dest = tr.layer === 9 ? this.tick : this.layers[tr.layer]
      if (!dest) continue
      const v = tr.vol ?? 0.8
      const dur = hold * stepDur
      switch (tr.inst) {
        case 'kick':
          this.kick(t, v, dest)
          break
        case 'snare':
          this.snare(t, v, dest)
          break
        case 'clap':
          this.clap(t, v, dest)
          break
        case 'hat':
          this.hat(t, v, dest)
          break
        case 'click':
          this.blip(t, 1600, 0.03, v, 'square', dest)
          break
        case 'bass': {
          const n = c === '+' ? 12 : chord[(Number(c) || 0) % chord.length]
          this.bass(t, midi(song.root - 24 + n + (c === '+' ? chord[0] : 0)), dur, v, dest)
          break
        }
        case 'pluck': {
          const d = Number(c)
          const n = chord[d % chord.length] + 12 * Math.floor(d / chord.length)
          this.pluck(t, midi(song.root + n), v, dest)
          break
        }
        case 'lead': {
          const d = parseInt(c, 16)
          const n = song.scale[d % 7] + 12 * Math.floor(d / 7)
          this.lead(t, midi(song.root + 12 + n), dur, v, dest)
          break
        }
        case 'pad':
          for (const n of chord) this.pad(t, midi(song.root + n), dur, v, dest, 'sawtooth')
          break
        case 'organ':
          for (const n of chord) this.pad(t, midi(song.root + n), dur, v, dest, 'square')
          break
      }
    }
  }

  // ---------- instrumentos ----------

  private env(t: number, v: number, a: number, d: number, dest: AudioNode) {
    const g = this.ctx!.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a)
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d)
    g.connect(dest)
    return g
  }
  private osc(type: OscillatorType, f: number, t: number, end: number, dest: AudioNode) {
    const o = this.ctx!.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    o.connect(dest)
    o.start(t)
    o.stop(end)
    return o
  }
  private noiseSrc(t: number, end: number, dest: AudioNode) {
    const s = this.ctx!.createBufferSource()
    s.buffer = this.noise
    s.connect(dest)
    s.start(t, Math.random() * 0.5)
    s.stop(end)
    return s
  }
  private filter(type: BiquadFilterType, f: number, q: number, dest: AudioNode) {
    const b = this.ctx!.createBiquadFilter()
    b.type = type
    b.frequency.value = f
    b.Q.value = q
    b.connect(dest)
    return b
  }

  private kick(t: number, v: number, dest: AudioNode) {
    const g = this.env(t, v, 0.003, 0.32, dest)
    const o = this.osc('sine', 150, t, t + 0.4, g)
    o.frequency.exponentialRampToValueAtTime(42, t + 0.13)
  }
  private snare(t: number, v: number, dest: AudioNode) {
    this.noiseSrc(t, t + 0.2, this.filter('bandpass', 1800, 0.8, this.env(t, v * 0.8, 0.002, 0.17, dest)))
    this.osc('triangle', 190, t, t + 0.1, this.env(t, v * 0.4, 0.002, 0.08, dest))
  }
  private clap(t: number, v: number, dest: AudioNode) {
    for (const d of [0, 0.012, 0.024]) this.noiseSrc(t + d, t + d + 0.12, this.filter('bandpass', 1200, 1.2, this.env(t + d, v, 0.002, d === 0.024 ? 0.14 : 0.03, dest)))
  }
  private hat(t: number, v: number, dest: AudioNode) {
    this.noiseSrc(t, t + 0.06, this.filter('highpass', 7500, 0.7, this.env(t, v, 0.001, 0.045, dest)))
  }
  private blip(t: number, f: number, d: number, v: number, type: OscillatorType, dest: AudioNode) {
    this.osc(type, f, t, t + d + 0.02, this.env(t, v, 0.002, d, dest))
  }
  private bass(t: number, f: number, dur: number, v: number, dest: AudioNode) {
    const lp = this.filter('lowpass', 520, 3, this.env(t, v, 0.006, Math.max(0.12, dur * 0.95), dest))
    this.osc('sawtooth', f, t, t + dur + 0.1, lp)
    this.osc('square', f / 2, t, t + dur + 0.1, lp)
  }
  private pluck(t: number, f: number, v: number, dest: AudioNode) {
    const g = this.env(t, v, 0.003, 0.22, dest)
    this.osc('triangle', f, t, t + 0.3, g)
    this.osc('square', f * 2, t, t + 0.08, this.env(t, v * 0.25, 0.002, 0.05, dest))
  }
  private lead(t: number, f: number, dur: number, v: number, dest: AudioNode) {
    const lp = this.filter('lowpass', 2400, 1, this.env(t, v, 0.01, Math.max(0.15, dur), dest))
    const o = this.osc('square', f, t, t + dur + 0.2, lp)
    const lfo = this.ctx!.createOscillator()
    const depth = this.ctx!.createGain()
    lfo.frequency.value = 5.5
    depth.gain.value = f * 0.006
    lfo.connect(depth).connect(o.frequency)
    lfo.start(t)
    lfo.stop(t + dur + 0.2)
  }
  private pad(t: number, f: number, dur: number, v: number, dest: AudioNode, type: OscillatorType) {
    const ctx = this.ctx!
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(v, t + 0.25)
    g.gain.setValueAtTime(v, t + Math.max(0.3, dur - 0.2))
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25)
    const lp = this.filter('lowpass', type === 'square' ? 1400 : 900, 0.7, dest)
    g.connect(lp)
    for (const det of [-7, 7]) {
      const o = this.osc(type, f, t, t + dur + 0.3, g)
      o.detune.value = det
    }
  }

  // ---------- efeitos ----------

  sfx(name: SfxName, p = 0) {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running') return
    const t = ctx.currentTime
    if (t - (this.lastSfx[name] ?? 0) < 0.03) return
    this.lastSfx[name] = t
    const out = this.sfxBus
    const penta = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22]
    switch (name) {
      case 'hit': {
        const f = midi(69 + penta[Math.min(p, 9)])
        this.pluck(t, f, 0.35, out)
        this.noiseSrc(t, t + 0.05, this.filter('highpass', 3000, 0.5, this.env(t, 0.25, 0.001, 0.04, out)))
        break
      }
      case 'weak':
        this.osc('sine', 110, t, t + 0.15, this.env(t, 0.35, 0.002, 0.12, out)).frequency.exponentialRampToValueAtTime(70, t + 0.1)
        break
      case 'hurt': {
        const o = this.osc('sawtooth', 420, t, t + 0.35, this.filter('lowpass', 1500, 1, this.env(t, 0.35, 0.002, 0.3, out)))
        o.frequency.exponentialRampToValueAtTime(70, t + 0.3)
        this.noiseSrc(t, t + 0.2, this.env(t, 0.2, 0.002, 0.18, out))
        break
      }
      case 'dash': {
        const bp = this.filter('bandpass', 600, 2, this.env(t, 0.25, 0.01, 0.16, out))
        bp.frequency.exponentialRampToValueAtTime(3200, t + 0.16)
        this.noiseSrc(t, t + 0.2, bp)
        break
      }
      case 'shot':
        this.blip(t, 880, 0.06, 0.15, 'square', out)
        break
      case 'kill':
        for (const [i, n] of [0, 7, 12].entries()) this.pluck(t + i * 0.035, midi(72 + n), 0.22, out)
        break
      case 'note':
        this.blip(t, midi(84 + penta[Math.floor(Math.random() * 5)]), 0.07, 0.12, 'sine', out)
        break
      case 'heart':
        this.blip(t, midi(76), 0.1, 0.25, 'triangle', out)
        this.blip(t + 0.08, midi(83), 0.16, 0.25, 'triangle', out)
        break
      case 'door':
        ;[0, 4, 7, 12].forEach((n, i) => this.pluck(t + i * 0.07, midi(67 + n), 0.25, out))
        break
      case 'drop': {
        this.kick(t, 1, out)
        const o = this.osc('sine', 60, t, t + 0.9, this.env(t, 0.7, 0.01, 0.8, out))
        o.frequency.exponentialRampToValueAtTime(30, t + 0.8)
        this.noiseSrc(t, t + 0.6, this.filter('lowpass', 900, 0.7, this.env(t, 0.5, 0.005, 0.55, out)))
        break
      }
      case 'charge':
        this.blip(t, midi(60 + p * 5), 0.08, 0.22, 'square', out)
        break
      case 'enemy':
        this.blip(t, 300 + Math.random() * 60, 0.05, 0.07, 'triangle', out)
        break
      case 'boss':
        this.osc('square', 140, t, t + 0.12, this.filter('bandpass', 900, 3, this.env(t, 0.25, 0.002, 0.1, out)))
        break
      case 'select':
        this.blip(t, 990, 0.05, 0.12, 'triangle', out)
        break
      case 'spawn':
        this.osc('sine', 200, t, t + 0.25, this.env(t, 0.12, 0.05, 0.2, out)).frequency.exponentialRampToValueAtTime(500, t + 0.2)
        break
    }
  }

  dispose() {
    window.clearInterval(this.timer)
    void this.ctx?.close()
    this.ctx = null
  }
}

export const audio = new GameAudio()
if (import.meta.env.DEV) Object.assign(window, { __nyxieGameAudio: audio })
