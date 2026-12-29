// Some hosts append a name to a normal Safari or Chrome user agent. Other
// web views only identify their engine. This hint is for spacing only.
const appMarker = /\b(?:Telegram|Instagram|FBAN|FBAV|FB_IAB|FB4A|FBIOS|Messenger|Line|MicroMessenger|Snapchat|TikTok|BytedanceWebview|musical_ly|Pinterest|LinkedInApp|GSA|Twitter|Reddit)\b/i

export function isInAppBrowser(ua: string, telegramProxy: boolean): boolean {
  const ios = /iPhone|iPod|iPad/.test(ua) && /AppleWebKit/.test(ua)
  const android = /Android/.test(ua)
  if (!ios && !android) return false
  // Telegram's iOS browser injects this proxy even when it reports Safari.
  if (telegramProxy || appMarker.test(ua)) return true
  return ios ? !/Safari\//.test(ua) : /;\s*wv\b/.test(ua)
}
