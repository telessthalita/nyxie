// Recorta a Nyxie de cada visual (public/assets/skins.webp) com fundo transparente,
// para a demo jogável (/jogar). A folha original tem fundo branco: o branco vira alfa.
// Roda uma vez: `npm run sprites`. O resultado fica versionado em public/assets/jogo.
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const SHEET = `${root}public/assets/skins.webp`
const OUT = `${root}public/assets/jogo`

// Mesmos recortes do Figma usados em src/data.ts (moldura 560x700, só a faixa central tem a personagem).
const SKINS = {
  rosa: [2959.5, 1664.7, 25.7, -116.5],
  roxa: [2942.5, 1655.2, -399.9, -112.1],
  azul: [2959.5, 1664.7, -815.4, -116.5],
  vermelha: [2959.5, 1664.7, -1603.8, -116.5],
  verde: [2959.5, 1664.7, -2021.2, -116.5],
  lilas: [2959.5, 1664.7, -2416.5, -116.5],
  prata: [2828.7, 1591.2, -585.7, -785.4],
  ciano: [2813.2, 1582.4, -1129.9, -780.8],
  dourada: [2813.2, 1582.4, -1679.9, -777.5],
  violeta: [2813.2, 1582.4, -2284.8, -780.8],
}

const meta = await sharp(SHEET).metadata()
for (const [id, [w, , x, y]] of Object.entries(SKINS)) {
  const s = meta.width / w
  // só o miolo da moldura (as máscaras do Figma escondem 15,36% de cada lado)
  let left = Math.round((-x + 560 * 0.1536) * s)
  let top = Math.round(-y * s)
  let width = Math.round(560 * (1 - 2 * 0.1536) * s)
  let height = Math.round(700 * s)
  if (left < 0) (width += left), (left = 0)
  if (top < 0) (height += top), (top = 0)
  width = Math.min(width, meta.width - left)
  height = Math.min(height, meta.height - top)

  const { data, info } = await sharp(SHEET).extract({ left, top, width, height }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  // branco → transparente, com borda suave entre 225 e 250 de "clareza"
  for (let i = 0; i < data.length; i += 4) {
    const min = Math.min(data[i], data[i + 1], data[i + 2])
    const a = min >= 250 ? 0 : min <= 225 ? 255 : Math.round(((250 - min) / 25) * 255)
    data[i + 3] = a
  }
  const out = await sharp(data, { raw: info }).trim({ threshold: 1 }).resize({ height: 520, withoutEnlargement: true }).webp({ quality: 86, alphaQuality: 90 }).toFile(`${OUT}/nyxie-${id}.webp`)
  console.log(id, `${out.width}x${out.height}`, `${(out.size / 1024).toFixed(1)} KB`)
}
