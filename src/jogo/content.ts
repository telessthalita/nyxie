/**
 * Conteúdo do jogo: mundos, inimigos, relíquias, loja e história.
 * Tudo que é texto ou número de balanceamento mora aqui, longe do motor.
 * Nomes, cores e BPMs dos mundos vêm da landing (src/data.ts), para os dois contarem a mesma história.
 */
import { SKINS, WORLDS } from '../data'

// ---------- modificadores (visual + loja + relíquias somados) ----------

export type Mods = {
  dmg: number // multiplica todo dano da Nyxie
  beatDmg: number // dano extra fixo do golpe no tempo
  crit: number // multiplica o golpe no tempo
  window: number // segundos a mais na janela de acerto
  range: number // alcance do golpe
  iframe: number // duração da invencibilidade da esquiva no tempo
  maxHp: number // corações a mais
  revive: number // fitas reserva
  heartDrop: number // chance a mais de coração ao derrotar no tempo
  comboGrace: number // erros perdoados antes de zerar o combo
  meter: number // velocidade da barra do Bones
  notes: number // notas a mais
  magnet: number // raio de atração das notas
  dodge: number // chance de ignorar um golpe
  slow: number // velocidade de inimigos e balas
  autoShock: number // onda automática a cada 8 de combo
  shot: number // golpe no tempo atira uma nota
  reverbDash: number // esquiva no tempo deixa um eco que explode
}
export const baseMods = (): Mods => ({
  dmg: 1,
  beatDmg: 0,
  crit: 1,
  window: 0,
  range: 1,
  iframe: 1,
  maxHp: 0,
  revive: 0,
  heartDrop: 0,
  comboGrace: 0,
  meter: 1,
  notes: 1,
  magnet: 1,
  dodge: 0,
  slow: 1,
  autoShock: 0,
  shot: 0,
  reverbDash: 0,
})

/** Bônus de cada visual. Os textos são os da landing; aqui viram número. */
export const SKIN_MODS: Record<string, (m: Mods) => void> = {
  rosa: () => {},
  roxa: (m) => (m.dmg *= 1.08),
  azul: (m) => (m.window += 0.012),
  vermelha: (m) => (m.crit *= 1.12),
  verde: (m) => (m.heartDrop += 0.15),
  lilas: (m) => (m.comboGrace += 1),
  prata: (m) => (m.iframe *= 1.25),
  ciano: (m) => (m.meter *= 1.1),
  dourada: (m) => (m.notes *= 1.2),
  violeta: (m) => (m.dodge += 0.1),
}
/** Como o bônus do visual funciona dentro do jogo (a landing fala em termos do jogo completo). */
export const SKIN_GAME_TEXT: Record<string, string> = {
  rosa: 'A original. Sem bônus, sem desculpa.',
  roxa: '+8% de dano em tudo.',
  azul: 'Janela de acerto um pouco maior.',
  vermelha: '+12% no golpe dado no tempo.',
  verde: 'Corações caem com mais frequência.',
  lilas: 'O primeiro erro não zera o combo.',
  prata: 'Esquiva no tempo te deixa intocável por mais tempo.',
  ciano: 'A barra do Bones enche 10% mais rápido.',
  dourada: '+20% de notas em cada inimigo.',
  violeta: '10% de chance de um golpe passar direto por você.',
}
export const SKIN_COST: Record<string, number> = {
  rosa: 0,
  roxa: 30,
  azul: 40,
  vermelha: 50,
  verde: 50,
  lilas: 60,
  prata: 70,
  ciano: 80,
  dourada: 100,
  violeta: 120,
}
export { SKINS }

// ---------- loja de fones (melhorias permanentes, pagas com notas) ----------

export type Upgrade = { id: string; name: string; text: string; costs: number[]; apply: (m: Mods, level: number) => void }
export const UPGRADES: Upgrade[] = [
  { id: 'coracao', name: 'Adesivo de coração', text: '+1 coração máximo por nível.', costs: [40, 90], apply: (m, l) => (m.maxHp += l) },
  { id: 'driver', name: 'Driver reforçado', text: '+15% de dano por nível.', costs: [30, 70, 130], apply: (m, l) => (m.dmg *= 1 + 0.15 * l) },
  { id: 'cabo', name: 'Cabo dourado', text: 'Janela de acerto mais larga a cada nível.', costs: [50, 110], apply: (m, l) => (m.window += 0.015 * l) },
  { id: 'fita', name: 'Fita reserva', text: 'Começa cada descida com uma vida extra.', costs: [150], apply: (m, l) => (m.revive += l) },
]

// ---------- relíquias (escolhidas durante a descida, somem quando a fita volta) ----------

export type Relic = { id: string; name: string; kind: 'driver' | 'cabo' | 'adesivo' | 'pedal'; text: string; apply: (m: Mods) => void; heal?: number }
export const RELICS: Relic[] = [
  { id: 'driver-pesado', name: 'Driver Pesado', kind: 'driver', text: 'Golpe no tempo causa +1 de dano. Som mais grave.', apply: (m) => (m.beatDmg += 1) },
  { id: 'driver-agudo', name: 'Driver Agudo', kind: 'driver', text: 'Alcance do golpe +30%.', apply: (m) => (m.range *= 1.3) },
  { id: 'driver-lofi', name: 'Driver Lo-Fi', kind: 'driver', text: 'Inimigos e balas 12% mais lentos.', apply: (m) => (m.slow *= 0.88) },
  { id: 'cabo-espiral', name: 'Cabo Espiral', kind: 'cabo', text: 'Janela de acerto bem mais generosa.', apply: (m) => (m.window += 0.03) },
  { id: 'cabo-duplo', name: 'Cabo Duplo', kind: 'cabo', text: 'Golpe no tempo atira uma nota em linha reta.', apply: (m) => (m.shot += 1) },
  { id: 'adesivo-coracao', name: 'Adesivo de Coração', kind: 'adesivo', text: '+1 coração máximo e cura 1.', apply: (m) => (m.maxHp += 1), heal: 1 },
  { id: 'adesivo-caveira', name: 'Adesivo de Caveira', kind: 'adesivo', text: 'Derrotar no tempo solta corações com mais frequência.', apply: (m) => (m.heartDrop += 0.1) },
  { id: 'adesivo-ima', name: 'Adesivo de Ímã', kind: 'adesivo', text: 'Notas vêm de longe e rendem 25% a mais.', apply: (m) => ((m.magnet *= 2.2), (m.notes *= 1.25)) },
  { id: 'pedal-eco', name: 'Pedal de Eco', kind: 'pedal', text: 'A cada 8 de combo, o Bones solta uma onda pequena.', apply: (m) => (m.autoShock += 1) },
  { id: 'pedal-reverb', name: 'Pedal de Reverb', kind: 'pedal', text: 'Esquiva no tempo deixa um eco que explode.', apply: (m) => (m.reverbDash += 1) },
  { id: 'pedal-metronomo', name: 'Metrônomo de Bolso', kind: 'pedal', text: 'A barra do Bones enche 30% mais rápido.', apply: (m) => (m.meter *= 1.3) },
  { id: 'fita-reserva', name: 'Fita Reserva', kind: 'adesivo', text: 'Quando a fita acabar, ela volta uma vez com 2 corações.', apply: (m) => (m.revive += 1) },
]

// ---------- inimigos ----------

export type EnemyKind = 'chiado' | 'eco' | 'antena' | 'risco' | 'vazio'
export const ENEMY_STATS: Record<EnemyKind, { hp: number; r: number; cost: number; notes: number }> = {
  chiado: { hp: 3, r: 17, cost: 1, notes: 1 },
  eco: { hp: 3, r: 17, cost: 1.5, notes: 2 },
  antena: { hp: 6, r: 21, cost: 2, notes: 3 },
  risco: { hp: 4, r: 17, cost: 2, notes: 2 },
  vazio: { hp: 5, r: 19, cost: 2.5, notes: 3 },
}

// ---------- mundos ----------

export type BossId = 'locutor' | 'dama' | 'maestro' | 'silencio'
export type World = {
  n: string
  name: string
  bpm: number
  bpmLabel: string
  text: string
  boss: BossId
  bossName: string
  from: string
  to: string
  /** cor de destaque das coisas do mundo (telegrafia, paredes) */
  accent: string
  /** nomes dos inimigos neste mundo, para o Bones comentar */
  enemies: EnemyKind[]
  names: Partial<Record<EnemyKind, string>>
  obstacle: 'caixa' | 'lapide' | 'pilar' | 'estilhaco'
  /** o que o chefe tinha roubado: aparece quando ele cai */
  stolen: string
}

export const GAME_WORLDS: World[] = [
  {
    ...pick(0),
    bpm: 96,
    accent: '#f06ba8',
    boss: 'locutor',
    enemies: ['chiado', 'antena', 'eco'],
    names: { chiado: 'Chiados', antena: 'Antenas mudas', eco: 'Ecos de propaganda' },
    obstacle: 'caixa',
    stolen: 'a voz dos rádios',
  },
  {
    ...pick(1),
    bpm: 120.25,
    accent: '#c9a2f5',
    boss: 'dama',
    enemies: ['eco', 'chiado', 'antena'],
    names: { eco: 'Fantasmas de refrão', chiado: 'Chiados de fita', antena: 'Lápides que tocam' },
    obstacle: 'lapide',
    stolen: 'o eco de cada palco',
  },
  {
    ...pick(2),
    bpm: 140,
    accent: '#ff7ab8',
    boss: 'maestro',
    enemies: ['risco', 'eco', 'antena'],
    names: { risco: 'Discos riscados', eco: 'Coroinhas de vinil', antena: 'Vitrais giratórios' },
    obstacle: 'pilar',
    stolen: 'o compasso da cidade',
  },
  {
    ...pick(3),
    bpm: 80,
    accent: '#9b5de0',
    boss: 'silencio',
    enemies: ['vazio', 'risco', 'eco', 'chiado', 'antena'],
    names: { vazio: 'Vazios', risco: 'Riscos', eco: 'Ecos', chiado: 'Chiados', antena: 'Antenas' },
    obstacle: 'estilhaco',
    stolen: 'a sua irmã',
  },
]
function pick(i: number) {
  const w = WORLDS[i]
  return { n: w.n, name: w.name, bpmLabel: w.bpm, text: w.text, bossName: w.boss.replace('Chefe: ', ''), from: w.from, to: w.to }
}

/** Ordem das salas de cada mundo. Curtinho: três lutas, um baú de relíquia, o chefe. */
export type RoomKind = 'luta' | 'reliquia' | 'chefe'
export const ROOMS: RoomKind[] = ['luta', 'luta', 'reliquia', 'luta', 'chefe']

/** Orçamento de inimigos por onda: cresce com o mundo e com a sala. */
export const waveBudget = (world: number, room: number, wave: number) => 2.5 + world * 1.6 + room * 0.8 + wave * 0.7

// ---------- falas ----------

export type Line = { who: 'bones' | 'nyxie' | 'narra' | 'irma' | 'chefe'; text: string }

export const INTRO: Line[] = [
  { who: 'narra', text: 'Velvet Static nunca dormia, porque nunca parava de tocar.' },
  { who: 'narra', text: 'Até a noite do Grande Apagão. Um silêncio denso, quase vivo, engoliu cada rádio, cada palco, cada voz.' },
  { who: 'narra', text: 'E levou a irmã da Nyxie junto.' },
  { who: 'bones', text: 'Ei. Ei! Aqui em cima. Nos fones.' },
  { who: 'bones', text: 'Me chamo Bones. Sobrevivi ao último show do mundo e tô morrendo de tédio. Literalmente, olha minha cara.' },
  { who: 'nyxie', text: 'Um crânio. No meu fone. Falando.' },
  { who: 'bones', text: 'Proposta: você me empresta a voz, eu te empresto o volume. Não lê o contrato, é chato.' },
  { who: 'nyxie', text: 'Se o mundo ficou mudo, eu aumento o volume.' },
  { who: 'bones', text: 'Isso! O Silêncio mora lá no Subsolo. Quatro mundos, um chefe por trilha. A gente desce no ritmo.' },
]

export const TUTORIAL: string[] = [
  'Anda com WASD ou as setas. No celular, arrasta o dedo do lado esquerdo.',
  'Olha os corações se encontrando lá embaixo: aquilo é a batida. Bate (J) bem na hora!',
  'Golpe no tempo dá dano dobrado e destrói as balas na frente. Fora do tempo é tapinha.',
  'Esquiva (K) no tempo te deixa intocável. Fora do tempo é só uma corridinha.',
  'Barra do Bones cheia? Segura o L por 4 tempos e solta na batida. Drop do Baixo!',
]

export const WORLD_LINES: Record<BossId, { enter: string; boss: string[]; down: string }> = {
  locutor: {
    enter: 'Os becos neon. Era aqui que você cantava, né? Agora só tem chiado.',
    boss: ['O Locutor Mudo. Roubou a voz de todos os rádios e nem sabe usar.', 'Ele fala por estática. A gente responde no grave.'],
    down: 'Ouviu isso? Os rádios da cidade tossiram. Tão voltando!',
  },
  dama: {
    enter: 'Cemitério de Fitas. Cada lápide é um lado B que ninguém ouviu.',
    boss: ['A Dama do Reverb. Tudo que ela canta volta duas vezes.', 'Se desviou uma vez, desvia de novo: o eco vem depois.'],
    down: 'Os palcos lá em cima acabaram de ganhar eco. Que lindo. Que nojo. Que lindo.',
  },
  maestro: {
    enter: 'Catedral de Vinil. 140 BPM. Respira no contratempo.',
    boss: ['O Maestro Riscado. Regeu a última orquestra e pulou a faixa no meio.', 'Ele some e aparece do seu lado. Olha o risco no chão antes do golpe.'],
    down: 'O compasso voltou. A cidade inteira bateu o pé ao mesmo tempo. Sentiu?',
  },
  silencio: {
    enter: 'O Subsolo Lo-Fi. Aqui o BPM é o que ele quiser. Não confia no relógio, confia em mim.',
    boss: ['O Silêncio. Tudo que ele roubou tá aqui dentro. Inclusive ela.', 'Quando a música sumir, segue a batida pela luz. Eu conto pra você.'],
    down: '...',
  },
}

export const ENDING: Line[] = [
  { who: 'narra', text: 'O Silêncio rachou como um vinil velho. E de dentro dele saiu tudo: rádios, palcos, refrões.' },
  { who: 'irma', text: 'Nyxie...? Você tá cantando fora do tempo.' },
  { who: 'nyxie', text: 'Eu tava cantando pra te achar. O tempo que espere.' },
  { who: 'bones', text: 'Isso foi bonito. Ninguém conta pra ninguém que eu chorei. Crânio não chora. Foi poeira.' },
  { who: 'narra', text: 'Naquela noite, Velvet Static não dormiu. Voltou a tocar.' },
]

export const DEATH_LINES = [
  'A fita voltou ao início. Rebobina e desce de novo.',
  'Morreu? Faz parte. As notas ficam com você.',
  'O Silêncio ganhou essa. Só essa.',
  'Tô ouvindo um "de novo" aí? Eu ouvi.',
]

export const WHO_NAME: Record<Line['who'], string> = {
  bones: 'BONES',
  nyxie: 'NYXIE',
  narra: '',
  irma: 'A IRMÃ',
  chefe: '',
}
