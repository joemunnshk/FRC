/**
 * The page-view counter in the footer. Cloudflare Pages runs this at
 * /api/views: POST adds one and returns the total, GET only returns it.
 *
 * It stores a single number in the D1 database bound as DB (frc-counter), and
 * nothing about the visitor. If the database is missing or full it answers
 * 503 and the footer shows no counter.
 */
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })

const ADD = `INSERT INTO counter (name, total) VALUES ('views', 1)
  ON CONFLICT (name) DO UPDATE SET total = total + 1 RETURNING total`

export async function onRequestPost({ request, env }) {
  // Only the site's own pages count.
  if (request.headers.get('origin') !== new URL(request.url).origin) return json({ error: 'origin' }, 403)
  try {
    let row
    try {
      row = await env.DB.prepare(ADD).first()
    } catch (e) {
      if (!/no such table/i.test(String(e))) throw e
      await env.DB.prepare('CREATE TABLE IF NOT EXISTS counter (name TEXT PRIMARY KEY, total INTEGER NOT NULL)').run()
      row = await env.DB.prepare(ADD).first()
    }
    return json({ views: row.total })
  } catch {
    return json({ error: 'unavailable' }, 503)
  }
}

export async function onRequestGet({ env }) {
  try {
    const row = await env.DB.prepare("SELECT total FROM counter WHERE name = 'views'").first()
    return json({ views: row?.total ?? 0 })
  } catch {
    return json({ error: 'unavailable' }, 503)
  }
}
