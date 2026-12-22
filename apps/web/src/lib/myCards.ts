import { useSyncExternalStore } from 'react'

/**
 * The cards a person owns or wants. Apps only.
 *
 * Kept with Capacitor Preferences, which writes to the app's own settings.
 * iOS may clear a web view's localStorage when space runs low, and a
 * collection must not vanish. Nothing leaves the phone except in the phone's
 * own backup.
 *
 * A card is on one list at most. Each entry carries the card's name, year and
 * set as well as its id, because an id goes away when research finds an
 * earlier first card, and the person still has the card they saved.
 */
export type MyList = 'own' | 'want'
export interface MyCard {
  id: string
  list: MyList
  /** When it was saved, in milliseconds. The page shows the newest first. */
  at: number
  character: string
  year: number | string
  setInfo: string
}
type Saveable = Pick<MyCard, 'id' | 'character' | 'year' | 'setInfo'>

const KEY = 'my-cards'
let saved: MyCard[] | null = null
let failed = false
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((l) => l())

const isEntry = (x: unknown): x is MyCard => {
  const e = x as MyCard | null
  return !!e && typeof e.id === 'string' && (e.list === 'own' || e.list === 'want')
}

const store = () => import('@capacitor/preferences')

let loading: Promise<void> | null = null
function load(): Promise<void> {
  loading ??= (async () => {
    try {
      const { Preferences } = await store()
      const { value } = await Preferences.get({ key: KEY })
      let read: unknown = []
      if (value) {
        try {
          read = JSON.parse(value)
        } catch {
          // Keep what could not be read, rather than saving an empty list over it.
          await Preferences.set({ key: `${KEY}-unreadable`, value })
        }
      }
      saved = Array.isArray(read) ? read.filter(isEntry) : []
    } catch {
      // Storage did not answer. Saving now could overwrite a list never read.
      failed = true
    }
    tell()
  })()
  return loading
}

/** Writes go one after another, so a slow one cannot land on a newer one. */
let writing: Promise<unknown> = Promise.resolve()

/** Puts a card on a list, or takes it off when `list` is null. False if it was not saved. */
export async function setMyCard(card: Saveable, list: MyList | null): Promise<boolean> {
  await load()
  if (!saved) return false
  const before = saved.find((e) => e.id === card.id)
  const put = (entry: MyCard | undefined) => {
    const rest = saved!.filter((e) => e.id !== card.id)
    saved = entry ? [entry, ...rest] : rest
    tell()
  }
  const { id, character, year, setInfo } = card
  const after = list ? { id, list, at: Date.now(), character, year, setInfo } : undefined
  put(after)
  const write = writing.then(async () => {
    const { Preferences } = await store()
    await Preferences.set({ key: KEY, value: JSON.stringify(saved) })
  })
  writing = write.catch(() => {})
  try {
    await write
    return true
  } catch {
    // Show what is really stored, unless a later tap has changed this card again.
    if (saved.find((e) => e.id === card.id) === after) put(before)
    return false
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  void load()
  return () => void listeners.delete(l)
}

/** Null until the lists have been read. */
export const useMyCards = () => useSyncExternalStore(subscribe, () => saved, () => null)
export const useMyCardsFailed = () => useSyncExternalStore(subscribe, () => failed, () => false)
