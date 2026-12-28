import type { Results, Row, engine } from './suggestionEngine'
import type { SearchCard } from './search'

type Library = typeof import('./suggestions')
const clients = new WeakMap<Library, ReturnType<typeof client>>()

function client(lib: Library) {
  const project = (c: SearchCard):Row => ({
    id:c.id, character:c.character, franchise:c.franchise, year:c.year, image:c.image,
    setInfo:c.setInfo, estimatedYear:c.estimatedYear, dex:c.dex, categories:c.categories,
    score:lib.iconicScore(c),
  })
  const rows:[Row[],Row[]] = [lib.cards.map(project),lib.pokemonList.map(project)]
  const pending = new Map<number,(result: Results | null) => void>()
  let id = 0
  let fallback: ReturnType<typeof engine> | undefined
  let worker: Worker | undefined
  const stop = () => {
    worker?.terminate()
    worker = undefined
    for (const resolve of pending.values()) resolve(null)
    pending.clear()
  }
  try {
    worker = new Worker(new URL('./suggestion.worker.ts',import.meta.url),{type:'module'})
    worker.onmessage = ({data}) => {
      pending.get(data.id)?.(data.results)
      pending.delete(data.id)
    }
    worker.onerror = stop
    worker.onmessageerror = stop
    worker.postMessage({rows})
  } catch { stop() }
  return async (query:string,dex:boolean) => {
    if (worker) {
      const result = await new Promise<Results | null>(resolve => {
        pending.set(++id,resolve)
        worker!.postMessage({id,query,dex})
      })
      if (result) return result
    }
    fallback ??= (await import('./suggestionEngine')).engine(...rows)
    return fallback(query,dex)
  }
}

export function suggestions(lib: Library, query:string, dex:boolean) {
  let search = clients.get(lib)
  if (!search) {
    search = client(lib)
    clients.set(lib,search)
  }
  return search(query,dex)
}
