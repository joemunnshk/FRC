import paths from '../data/image-paths.json'

const local: Record<string, string> = paths.local
const aliases: Record<string, string> = paths.aliases

/** Only card photos and thumbnails live on the image host. */
export function imageSrc(path: string): string {
  if (!path.startsWith('cards/')) return import.meta.env.BASE_URL + path
  if (local[path]) return import.meta.env.BASE_URL + local[path]
  return (paths.origin ? paths.origin + '/' : import.meta.env.BASE_URL) + (aliases[path] ?? path)
}

export const photoSrc = (image: string) => imageSrc('cards/' + image)
export const thumbSrc = (image: string) => imageSrc('cards/thumbs/' + image.replace(/\.jpg$/, '.webp'))
