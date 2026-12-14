// Заявки с сайта и из мини-аппа уходят в один и тот же бот (Cloudflare Worker),
// а он пересылает их администратору в Telegram.
export const BOOK_API = 'https://moydetail-bot.sagdeev817.workers.dev/book'

export async function sendBooking(booking, initData = '') {
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 8000)
    const r = await fetch(BOOK_API, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ booking, initData }),
      signal: ctrl.signal,
    })
    clearTimeout(t)
    const j = await r.json().catch(() => ({}))
    return !!(r.ok && j.ok)
  } catch {
    return false
  }
}
