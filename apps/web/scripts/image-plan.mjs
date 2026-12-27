// Pages serializes the two builds on a free account. Waiting for the other
// build can deadlock. Serve only new/changed files locally until it catches up.
export function imagePlan(unique, aliases, remote, maxRules = 1500) {
  const published = new Map(remote)
  const local = Object.create(null)
  for (const [path, hash] of unique) {
    if (published.get(path) !== hash) local[path] = 'recent/' + path
  }
  for (const [alias, path] of Object.entries(aliases)) {
    if (local[path]) local[alias] = local[path]
  }
  return Object.keys(local).length > maxRules ? null : local
}
