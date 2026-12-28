import titles from '../data/native-titles.json'

// Keep the catalogue keys stable for filters, grouping and URLs.
const nativeTitles = new Map(Object.entries(titles))

export function franchiseLabel(name: string): string {
  const native = nativeTitles.get(name)
  return native ? `${name} (${native})` : name
}
