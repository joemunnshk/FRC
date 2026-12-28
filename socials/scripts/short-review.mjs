// Collector-first checks. Source presence and catalogue agreement cannot establish
// the accuracy of a new claim. Check competing issues against the cited evidence.
export const cta = 'Learn about more rookies at FictionalRookieCards.com'

export function reviewShort(brief, copy, live) {
  const { card, sources } = brief
  const { script, title, shots, description } = copy.youtubeShorts
  const issues = []
  if (!live || live.id !== card.id || live.year !== card.year || live.image !== card.image || live.setInfo !== card.setInfo ||
      live.noteKind === 'open' || live.estimatedYear) issues.push('Check rookie identity, year and release order')
  if (!sources?.some(s => /^https?:\/\//.test(s.url))) issues.push('Missing supporting source')
  if (script.startsWith(cta) || script.split(/(?<=[.!?])\s+/).length < 3) issues.push('Add a collector fact beyond the introduction')
  if (!script.endsWith(cta) || script.split(cta).length !== 2) issues.push('Use the standard sign-off once')
  if (script.split(/\s+/).length > 75) issues.push('Trim narration before rendering')
  if (shots && (shots[0]?.sentence !== 0 || shots[0]?.fraction > 0)) issues.push('Open on the rookie')
  const lines = script.toLowerCase().split(/(?<=[.!?])\s+/)
  if (new Set(lines).size !== lines.length) issues.push('Repeated narration')
  if (/\bthor got\b/i.test(script)) issues.push('Separate Thor from got for Oliver')
  if (/\b[A-Z][\w’-]+ [A-Z][\w’-]+ plays .+? in (?:Avengers|the film|the series)/.test(script))
    issues.push('Connect the screen reference to a card fact')
  for (const text of [script, title, description, copy.x?.text, copy.instagram?.caption].filter(Boolean)) {
    if (/\b(?:can you spot|try finding|look (?:between|for|at|straight)|read the speech bubble|spot (?:norbert|the)|see the .+ in the corner)\b/i.test(text))
      issues.push('Replace the search prompt with a collector fact')
    for (const url of text.matchAll(/fictionalrookiecards\.com\/cards\/([\w-]+)/gi))
      if (![card.id, brief.standardCard?.id].includes(url[1])) issues.push('Wrong card link')
  }
  return [...new Set(issues)]
}

export function reviewTiming(groups, duration, shotDurations) {
  let previous = -1
  if (!groups.length || groups.some(group => !group.length) || !shotDurations.length || shotDurations.some(d => !(d > 0))) throw Error('Missing captions or invalid shot timing')
  for (const word of groups.flat()) {
    if (!(word.start >= previous && word.end > word.start && word.end <= duration))
      throw Error('Invalid karaoke timing at ' + word.text)
    previous = word.start
  }
  if (duration > 30) console.warn('Over 30 seconds. Check for a shorter cut.')
}
