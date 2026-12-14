// Бот МойДетейл на Cloudflare Workers.
//  POST /book  — заявка с сайта или мини-аппа → сообщение администраторам в Telegram
//  POST /tg    — вебхук Telegram (/start, /admin <код>)
// Секреты (wrangler secret put): BOT_TOKEN, ADMIN_CODE, WEBHOOK_SECRET. KV: STORE.

const APP_URL = 'https://markcabinmound.github.io/moydetail/app/'
const SITE_URL = 'https://markcabinmound.github.io/moydetail/'
const ALLOWED = ['https://markcabinmound.github.io', 'http://localhost:5180', 'http://127.0.0.1:5180']

const cors = (origin) => ({
  'access-control-allow-origin': ALLOWED.includes(origin) ? origin : ALLOWED[0],
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  vary: 'origin',
})
const json = (data, status, origin) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...cors(origin) } })

async function tg(env, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  })
  return r.json()
}

const esc = (s = '') => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])
const clip = (s, n) => String(s ?? '').slice(0, n)

// Проверка подписи initData из Telegram WebApp
async function verifyInitData(initData, token) {
  if (!initData) return null
  const p = new URLSearchParams(initData)
  const hash = p.get('hash')
  if (!hash) return null
  p.delete('hash')
  const check = [...p.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join('\n')
  const enc = new TextEncoder()
  const k1 = await crypto.subtle.importKey('raw', enc.encode('WebAppData'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const secret = await crypto.subtle.sign('HMAC', k1, enc.encode(token))
  const k2 = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k2, enc.encode(check)))
  const hex = [...sig].map((b) => b.toString(16).padStart(2, '0')).join('')
  if (hex !== hash) return null
  try { return JSON.parse(p.get('user') || 'null') } catch { return null }
}

async function admins(env) {
  return JSON.parse((await env.STORE.get('admins')) || '[]')
}

async function handleBook(req, env, origin) {
  const ip = req.headers.get('cf-connecting-ip') || 'x'
  const rk = 'rl:' + ip
  const n = Number((await env.STORE.get(rk)) || 0)
  if (n >= 6) return json({ ok: false, error: 'rate' }, 429, origin)
  await env.STORE.put(rk, String(n + 1), { expirationTtl: 600 })

  let body
  try { body = await req.json() } catch { return json({ ok: false }, 400, origin) }
  const b = body?.booking || {}
  const services = Array.isArray(b.services) ? b.services.slice(0, 15).map((s) => clip(s, 120)) : []
  const phone = clip(b.phone, 30)
  if (!services.length || clip(b.name, 60).trim().length < 2 || phone.replace(/\D/g, '').length < 10) return json({ ok: false, error: 'invalid' }, 400, origin)

  const user = await verifyInitData(body.initData, env.BOT_TOKEN)
  const list = await admins(env)

  const src = b.source === 'app' ? '📱 Telegram мини-апп' : '🌐 Сайт'
  const text = [
    `<b>Новая заявка</b> · ${src}`,
    '',
    `<b>Услуги:</b> ${esc(services.join(', '))}`,
    b.carClass || b.car ? `<b>Авто:</b> ${esc([clip(b.carClass, 40), clip(b.car, 80)].filter(Boolean).join(' · '))}` : null,
    `<b>Когда:</b> ${esc(clip(b.date, 10))}, ${esc(clip(b.time, 5))}`,
    b.total ? `<b>По прайсу:</b> от ${Number(b.total).toLocaleString('ru-RU')} ₽` : null,
    `<b>Имя:</b> ${esc(clip(b.name, 60))}`,
    `<b>Телефон:</b> ${esc(phone)}`,
    user ? `<b>Telegram:</b> ${user.username ? '@' + esc(user.username) : esc(user.first_name || '')} (id ${user.id})` : null,
    b.comment ? `<b>Комментарий:</b> ${esc(clip(b.comment, 300))}` : null,
  ].filter(Boolean).join('\n')

  let delivered = 0
  if (!list.length) {
    // Админ ещё не подключён: копим заявки и отдадим их сразу после /admin
    const q = JSON.parse((await env.STORE.get('pending')) || '[]')
    q.push(text)
    await env.STORE.put('pending', JSON.stringify(q.slice(-30)), { expirationTtl: 7 * 86400 })
    delivered = 1
  }
  for (const id of list) {
    const r = await tg(env, 'sendMessage', { chat_id: id, text, parse_mode: 'HTML' })
    if (r.ok) delivered++
  }
  if (user?.id) {
    await tg(env, 'sendMessage', {
      chat_id: user.id, parse_mode: 'HTML',
      text: `Спасибо! Заявка принята: <b>${esc(clip(b.date, 10))}, ${esc(clip(b.time, 5))}</b>.\n${esc(services.join(', '))}\n\nАдминистратор свяжется с вами для подтверждения. Телефон центра: +7 930 377-88-88`,
    })
  }
  return json({ ok: delivered > 0 }, delivered ? 200 : 502, origin)
}

async function handleUpdate(req, env) {
  if (req.headers.get('x-telegram-bot-api-secret-token') !== env.WEBHOOK_SECRET) return new Response('no', { status: 403 })
  const u = await req.json()
  const m = u.message
  if (!m?.text) return new Response('ok')
  const chat = m.chat.id
  const [cmd, arg = ''] = m.text.trim().split(/\s+/, 2)

  if (cmd === '/admin') {
    if (arg && arg === env.ADMIN_CODE) {
      const list = await admins(env)
      if (!list.includes(chat)) list.push(chat)
      await env.STORE.put('admins', JSON.stringify(list))
      await tg(env, 'sendMessage', { chat_id: chat, text: 'Готово: сюда будут приходить заявки с сайта и мини-аппа.' })
      const q = JSON.parse((await env.STORE.get('pending')) || '[]')
      for (const t of q) await tg(env, 'sendMessage', { chat_id: chat, text: t, parse_mode: 'HTML' })
      if (q.length) await env.STORE.delete('pending')
    } else {
      await tg(env, 'sendMessage', { chat_id: chat, text: 'Неверный код.' })
    }
    return new Response('ok')
  }
  if (cmd === '/stop_admin') {
    await env.STORE.put('admins', JSON.stringify((await admins(env)).filter((x) => x !== chat)))
    await tg(env, 'sendMessage', { chat_id: chat, text: 'Заявки сюда больше не приходят.' })
    return new Response('ok')
  }

  const payload = cmd === '/start' && /^[a-z0-9-]{1,40}$/i.test(arg) ? arg : ''
  await tg(env, 'sendMessage', {
    chat_id: chat,
    parse_mode: 'HTML',
    text: '<b>МойДетейл · Detailing Wash</b>\nДетейлинг-центр в Нижнекамске, Южная улица, 5в. Ежедневно 08:00–22:00.\n\nВыберите услуги и удобное время — заявка сразу уйдёт администратору.',
    reply_markup: {
      inline_keyboard: [
        [{ text: '🗓 Записаться', web_app: { url: APP_URL + (payload ? '?s=' + payload : '') } }],
        [{ text: '🌐 Сайт', url: SITE_URL }, { text: '📞 Позвонить', url: 'https://t.me/+79303778888' }],
      ],
    },
  })
  return new Response('ok')
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    const origin = req.headers.get('origin') || ''
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(origin) })
    if (req.method === 'POST' && url.pathname === '/book') return handleBook(req, env, origin)
    if (req.method === 'POST' && url.pathname === '/tg') return handleUpdate(req, env)
    return new Response('МойДетейл bot ok')
  },
}
