/** Phone search previews for the home page (Joe, 15 Dec 2026).

    The live layout is `current`: a field under the header and a second
    field in the bottom bar. The hash on the address picks a preview, and
    the gallery's own query string is left alone.

    `top` keeps the field under the header.
    `thumb` keeps the field in the bottom bar.
    `handoff` shows the field under the header, then moves it into the
    bottom bar once that field has scrolled away. */

export type MobileSearchPreview = 'current' | 'top' | 'thumb' | 'handoff'

export function mobileSearchPreview(): MobileSearchPreview {
  if (typeof window === 'undefined') return 'current'
  const match = window.location.hash.match(/(?:^|[#&])msearch=(top|thumb|handoff)\b/)
  if (match?.[1] === 'top' || match?.[1] === 'thumb' || match?.[1] === 'handoff') return match[1]
  return 'current'
}
