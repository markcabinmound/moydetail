// Юзернейм Telegram-бота (без @). Пока бот не создан — null, кнопки ведут на веб-версию мини-аппа.
export const BOT_USERNAME = 'moydetaill_nk_bot'
// Короткое имя мини-аппа в BotFather (/newapp). Если задано — ссылка t.me/<bot>/<app>?startapp=...
export const BOT_APP = null

const base = import.meta.env.BASE_URL // '/moydetail/'
export const SITE_URL = base
export const APP_URL = base + 'app/'

// Ссылка «открыть мини-апп» с выбранной услугой. Сайт и мини-апп понимают один и тот же формат.
export function miniAppLink(payload = '') {
  if (BOT_USERNAME && BOT_APP) return `https://t.me/${BOT_USERNAME}/${BOT_APP}${payload ? '?startapp=' + payload : ''}`
  if (BOT_USERNAME) return `https://t.me/${BOT_USERNAME}${payload ? '?start=' + payload : ''}`
  return APP_URL + (payload ? '?s=' + payload : '')
}
