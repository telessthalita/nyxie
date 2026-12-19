/** Progresso salvo no navegador: notas, visuais, melhorias, troféus e ajustes. */
import type { BossId } from './content'

export type Settings = { assist: boolean; offset: number; music: number; sfx: number; shake: boolean; tutorial: boolean }
export type Save = {
  notas: number
  skins: string[]
  skin: string
  upgrades: Record<string, number>
  trophies: BossId[]
  seenIntro: boolean
  wins: number
  runs: number
  bestWorld: number
  settings: Settings
}

const KEY = 'nyxie-jogo-v1'

export const fresh = (): Save => ({
  notas: 0,
  skins: ['rosa'],
  skin: 'rosa',
  upgrades: {},
  trophies: [],
  seenIntro: false,
  wins: 0,
  runs: 0,
  bestWorld: 0,
  settings: { assist: false, offset: 0, music: 0.8, sfx: 0.9, shake: true, tutorial: true },
})

export function loadSave(): Save {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return fresh()
    const s = JSON.parse(raw) as Partial<Save>
    const base = fresh()
    return { ...base, ...s, settings: { ...base.settings, ...s.settings } }
  } catch {
    return fresh()
  }
}

export function writeSave(s: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    // sem armazenamento: o progresso dura só até fechar a aba
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // nada
  }
}
