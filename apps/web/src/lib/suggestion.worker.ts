import { engine, type Row } from './suggestionEngine'
let search: ReturnType<typeof engine>
self.onmessage = ({ data }: MessageEvent<{rows?:[Row[],Row[]]; id:number; query:string; dex:boolean}>) => {
  if (data.rows) search = engine(...data.rows)
  else self.postMessage({ id:data.id, results:search(data.query,data.dex) })
}
