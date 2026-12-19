/**
 * Arte do jogo em SVG: inimigos, chefes e o Bones. Desenhos próprios, no vocabulário da landing
 * (fofo e gótico: corações, caveirinhas, fitas cassete, vinil). Cada SVG vira uma imagem uma vez
 * e o canvas só carimba. A Nyxie vem dos recortes da folha de visuais (public/assets/jogo).
 */
import type { BossId, EnemyKind } from './content'

const INK = '#0a0510'
const PALE = '#ffd9eb'
const LIGHT = '#ffeaf4'

const svg = (w: number, h: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 2}" height="${h * 2}">${body}</svg>`

const eyes = (cx: number, cy: number, gap: number, r = 5) =>
  `<circle cx="${cx - gap}" cy="${cy}" r="${r}" fill="${INK}"/><circle cx="${cx + gap}" cy="${cy}" r="${r}" fill="${INK}"/>` +
  `<circle cx="${cx - gap + 1.6}" cy="${cy - 1.8}" r="${r * 0.35}" fill="#fff"/><circle cx="${cx + gap + 1.6}" cy="${cy - 1.8}" r="${r * 0.35}" fill="#fff"/>`

const heart = (x: number, y: number, s: number, fill: string) =>
  `<path transform="translate(${x} ${y}) scale(${s})" fill="${fill}" d="M0 7 L-1.2 5.9 C-5.4 2.1 -8 -0.2 -8 -3.1 C-8 -5.5 -6.1 -7.3 -3.8 -7.3 C-2.5 -7.3 -1.2 -6.7 0 -5.7 C1.2 -6.7 2.5 -7.3 3.8 -7.3 C6.1 -7.3 8 -5.5 8 -3.1 C8 -0.2 5.4 2.1 1.2 5.9 Z"/>`

// ---------- inimigos (64 x 64) ----------

const ENEMY_SVG: Record<EnemyKind, (c: string) => string> = {
  // bolha de estática de TV, com listras de chiado
  chiado: (c) =>
    svg(
      64,
      64,
      `<path d="M10 44 C6 26 18 10 32 10 C46 10 58 26 54 44 C52 54 44 56 32 56 C20 56 12 54 10 44 Z" fill="${c}" stroke="${INK}" stroke-width="3"/>
       <g stroke="${LIGHT}" stroke-width="2.5" stroke-linecap="round" opacity="0.55"><path d="M16 26 h10 M30 20 h14 M20 48 h8 M36 50 h10 M44 30 h6"/></g>
       ${eyes(32, 34, 9)}<path d="M28 44 q4 3 8 0" stroke="${INK}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
       <path d="M22 12 l-4 -8 M42 12 l4 -8" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
    ),
  // fantasminha com rabo de nota musical
  eco: (c) =>
    svg(
      64,
      64,
      `<path d="M14 30 C14 16 22 8 32 8 C42 8 50 16 50 30 V50 l-6 -5 -6 6 -6 -6 -6 6 -6 -6 -6 5 Z" fill="${c}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
       ${eyes(32, 28, 8)}<ellipse cx="32" cy="39" rx="4" ry="5" fill="${INK}"/>
       <path d="M50 18 v-12 l8 3" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="47" cy="19" r="4" fill="${INK}"/>`,
    ),
  // antena de rádio com um olho no prato
  antena: (c) =>
    svg(
      64,
      64,
      `<path d="M18 60 L28 26 H36 L46 60 Z" fill="#1f1028" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
       <path d="M22 48 H42 M25 38 H39" stroke="${c}" stroke-width="3"/>
       <circle cx="32" cy="20" r="15" fill="${c}" stroke="${INK}" stroke-width="3"/>
       <circle cx="32" cy="20" r="7" fill="${LIGHT}"/><circle cx="32" cy="20" r="4" fill="${INK}"/>
       <path d="M32 5 v-4" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="2" r="2.5" fill="${c}"/>`,
    ),
  // disco de vinil com cara riscada
  risco: (c) =>
    svg(
      64,
      64,
      `<circle cx="32" cy="32" r="27" fill="#1f1028" stroke="${INK}" stroke-width="3"/>
       <circle cx="32" cy="32" r="20" fill="none" stroke="#4a2a5c" stroke-width="2"/><circle cx="32" cy="32" r="14" fill="none" stroke="#4a2a5c" stroke-width="2"/>
       <circle cx="32" cy="32" r="11" fill="${c}"/>${eyes(32, 31, 4.5, 2.8)}
       <path d="M8 18 L56 46" stroke="${LIGHT}" stroke-width="3" stroke-linecap="round" opacity="0.8"/>`,
    ),
  // buraco negro com olhinhos brancos
  vazio: (c) =>
    svg(
      64,
      64,
      `<circle cx="32" cy="32" r="26" fill="${c}" opacity="0.35"/>
       <path d="M10 34 C8 18 20 8 32 8 C46 8 56 18 54 34 C52 50 42 56 32 56 C20 56 12 48 10 34 Z" fill="${INK}" stroke="${c}" stroke-width="3"/>
       <ellipse cx="24" cy="30" rx="4" ry="6" fill="${LIGHT}"/><ellipse cx="40" cy="30" rx="4" ry="6" fill="${LIGHT}"/>
       <path d="M24 44 h16" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`,
    ),
}

// ---------- chefes (200 x 240) ----------

const BOSS_SVG: Record<BossId, string> = {
  // O Locutor Mudo: microfone antigo de rádio, boca tampada com fita X
  locutor: svg(
    200,
    240,
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffa8cf"/><stop offset="1" stop-color="#b83c7e"/></linearGradient></defs>
     <path d="M70 200 h60 l10 30 h-80 Z" fill="#1f1028" stroke="${INK}" stroke-width="4"/>
     <rect x="92" y="160" width="16" height="44" fill="#4a2a5c" stroke="${INK}" stroke-width="4"/>
     <path d="M40 160 q60 40 120 0" fill="none" stroke="#4a2a5c" stroke-width="8" stroke-linecap="round"/>
     <rect x="42" y="18" width="116" height="150" rx="58" fill="url(#g)" stroke="${INK}" stroke-width="5"/>
     <g stroke="${INK}" stroke-width="3" opacity="0.5"><path d="M60 50 h80 M54 70 h92 M52 90 h96 M52 110 h96 M54 130 h92 M62 150 h76"/></g>
     <rect x="62" y="60" width="76" height="34" rx="10" fill="${INK}"/>
     <circle cx="82" cy="77" r="9" fill="${PALE}"/><circle cx="118" cy="77" r="9" fill="${PALE}"/>
     <circle cx="84" cy="79" r="4" fill="${INK}"/><circle cx="116" cy="79" r="4" fill="${INK}"/>
     <path d="M70 116 l60 18 M70 134 l60 -18" stroke="${PALE}" stroke-width="12" stroke-linecap="round"/>
     <path d="M70 116 l60 18 M70 134 l60 -18" stroke="${INK}" stroke-width="2" stroke-dasharray="4 5"/>
     <text x="100" y="40" text-anchor="middle" font-family="monospace" font-size="13" font-weight="700" fill="${INK}">ON AIR</text>
     ${heart(30, 30, 1.6, '#f06ba8')}${heart(172, 24, 1.2, '#f06ba8')}`,
  ),
  // A Dama do Reverb: véu de fantasma, rosto de fita cassete, olhos de carretel
  dama: svg(
    200,
    240,
    `<defs><linearGradient id="v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd9eb"/><stop offset="0.45" stop-color="#c9a2f5"/><stop offset="1" stop-color="#5b2e91" stop-opacity="0.3"/></linearGradient></defs>
     <path d="M66 70 C26 90 46 140 18 170 M134 70 C174 90 154 140 182 172" fill="none" stroke="#3a1f4a" stroke-width="6" stroke-linecap="round"/>
     <path d="M100 26 C156 26 168 82 168 136 L176 210 Q164 224 152 210 Q140 230 126 212 Q114 232 100 214 Q86 232 74 212 Q60 230 48 210 Q36 224 24 210 L32 136 C32 82 44 26 100 26 Z" fill="url(#v)" stroke="${INK}" stroke-width="3"/>
     <path d="M44 70 Q100 6 156 70 Q100 48 44 70 Z" fill="${LIGHT}" opacity="0.6"/>
     <rect x="58" y="62" width="84" height="54" rx="9" fill="#1f1028" stroke="${PALE}" stroke-width="3"/>
     <rect x="66" y="68" width="68" height="10" rx="3" fill="#f06ba8"/>
     <rect x="68" y="84" width="64" height="26" rx="13" fill="${INK}"/>
     <circle cx="83" cy="97" r="9" fill="#f06ba8"/><circle cx="117" cy="97" r="9" fill="#f06ba8"/>
     <path d="M83 89 v16 M75 97 h16 M117 89 v16 M109 97 h16" stroke="${INK}" stroke-width="2.5"/>
     <g transform="translate(100 150)"><circle r="11" fill="#1f1028"/><circle cx="-4" cy="-2" r="2.8" fill="${PALE}"/><circle cx="4" cy="-2" r="2.8" fill="${PALE}"/></g>
     ${heart(100, 22, 1, '#f06ba8')}`,
  ),
  // O Maestro Riscado: cabeça de vinil, fraque, batuta
  maestro: svg(
    200,
    240,
    `<path d="M56 120 L40 228 H160 L144 120 Z" fill="#1f1028" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
     <path d="M100 124 L80 228 M100 124 L120 228" stroke="#4a2a5c" stroke-width="4"/>
     <path d="M86 126 l14 14 l14 -14 Z" fill="${LIGHT}"/><path d="M90 140 l10 -6 l10 6 l-10 6 Z" fill="#f06ba8"/>
     <path d="M146 150 L190 96" stroke="${PALE}" stroke-width="5" stroke-linecap="round"/><circle cx="190" cy="96" r="5" fill="#ffd36b"/>
     <circle cx="100" cy="70" r="58" fill="#1f1028" stroke="${INK}" stroke-width="4"/>
     <circle cx="100" cy="70" r="46" fill="none" stroke="#4a2a5c" stroke-width="2"/><circle cx="100" cy="70" r="36" fill="none" stroke="#4a2a5c" stroke-width="2"/>
     <circle cx="100" cy="70" r="24" fill="#b83d7d"/>
     <circle cx="91" cy="66" r="5" fill="${INK}"/><circle cx="109" cy="66" r="5" fill="${INK}"/>
     <path d="M90 80 q10 -5 20 0" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/>
     <path d="M40 30 L160 112" stroke="${LIGHT}" stroke-width="4" stroke-linecap="round" opacity="0.85"/>
     <path d="M70 12 h60 l-6 -10 h-48 Z" fill="${INK}"/>`,
  ),
  // O Silêncio: vazio enorme de olhos riscados e coroa de "mudo"
  silencio: svg(
    200,
    240,
    `<defs><radialGradient id="s"><stop offset="0" stop-color="#0a0510"/><stop offset="0.7" stop-color="#0a0510"/><stop offset="1" stop-color="#592e91"/></radialGradient></defs>
     <circle cx="100" cy="124" r="96" fill="#592e91" opacity="0.25"/>
     <path d="M20 140 C14 70 56 30 100 30 C148 30 188 72 180 140 C176 196 140 228 100 228 C58 228 24 196 20 140 Z" fill="url(#s)" stroke="#9b5de0" stroke-width="4"/>
     <path d="M62 116 h28 M110 116 h28" stroke="${LIGHT}" stroke-width="6" stroke-linecap="round"/>
     <path d="M58 104 l36 24 M142 104 l-36 24" stroke="#9b5de0" stroke-width="3" opacity="0.7"/>
     <path d="M70 170 h60" stroke="#9b5de0" stroke-width="5" stroke-linecap="round"/>
     <g transform="translate(100 18)"><path d="M-34 14 L-26 -8 L-12 8 L0 -14 L12 8 L26 -8 L34 14 Z" fill="${INK}" stroke="#9b5de0" stroke-width="3" stroke-linejoin="round"/>
     <path d="M-8 -2 h6 l8 -6 v16 l-8 -6 h-6 Z M10 -4 l8 8 M18 -4 l-8 8" fill="${LIGHT}" stroke="${LIGHT}" stroke-width="2"/></g>`,
  ),
}

// ---------- Bones (para as falas e o HUD) ----------

export const BONES_SVG = svg(
  80,
  80,
  `<path d="M14 40 C14 22 24 12 40 12 C56 12 66 22 66 40 C66 50 60 54 58 58 V66 H22 V58 C20 54 14 50 14 40 Z" fill="${LIGHT}" stroke="${INK}" stroke-width="3"/>
   <path d="M16 30 L10 6 L28 16 M64 30 L70 6 L52 16" fill="#f06ba8" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
   <path d="M6 38 C6 14 74 14 74 38" fill="none" stroke="${INK}" stroke-width="5"/>
   <rect x="2" y="34" width="12" height="22" rx="6" fill="#f06ba8" stroke="${INK}" stroke-width="3"/>
   <rect x="66" y="34" width="12" height="22" rx="6" fill="#f06ba8" stroke="${INK}" stroke-width="3"/>
   <ellipse cx="30" cy="40" rx="7" ry="8" fill="${INK}"/><ellipse cx="50" cy="40" rx="7" ry="8" fill="${INK}"/>
   ${heart(30, 41, 0.45, '#f06ba8')}${heart(50, 41, 0.45, '#f06ba8')}
   <path d="M37 50 l3 -4 l3 4 Z" fill="${INK}"/>
   <path d="M28 58 v8 M34 58 v8 M40 58 v8 M46 58 v8 M52 58 v8" stroke="${INK}" stroke-width="2.5"/>`,
)

export const BOSS_DATA_URL = (id: BossId) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(BOSS_SVG[id])}`
export const BONES_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(BONES_SVG)}`

// ---------- cache de imagens ----------

const cache = new Map<string, HTMLImageElement>()
const load = (key: string, src: string) => {
  let im = cache.get(key)
  if (!im) {
    im = new Image()
    im.decoding = 'async'
    im.src = src
    cache.set(key, im)
  }
  return im
}

export const enemyImg = (kind: EnemyKind, color: string) =>
  load(`e:${kind}:${color}`, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(ENEMY_SVG[kind](color))}`)
export const bossImg = (id: BossId) => load(`b:${id}`, BOSS_DATA_URL(id))
export const nyxieImg = (skin: string) => load(`n:${skin}`, `/assets/jogo/nyxie-${skin}.webp`)
export const bonesImg = () => load('bones', BONES_URL)
export const ready = (im: HTMLImageElement) => im.complete && im.naturalWidth > 0
