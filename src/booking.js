// Общая логика записи для сайта и мини-аппа: один формат, одно хранилище.
// Сайт и мини-апп живут на одном домене, поэтому localStorage у них общий:
// запись, сделанная на сайте, видна в мини-аппе («Мои записи»), и наоборот.
import { BIZ } from './data.js'

const KEY = 'md:bookings'
const CLASS_KEY = 'md:class'

export const getClass = () => localStorage.getItem(CLASS_KEY) || 'car'
export const setClass = (c) => localStorage.setItem(CLASS_KEY, c)

export function listBookings() {
  try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch { return [] }
}
export function saveBooking(b) {
  const all = [{ ...b, id: Date.now().toString(36), created: new Date().toISOString() }, ...listBookings()].slice(0, 20)
  localStorage.setItem(KEY, JSON.stringify(all))
  window.dispatchEvent(new Event('md:bookings'))
  return all[0]
}
export function removeBooking(id) {
  localStorage.setItem(KEY, JSON.stringify(listBookings().filter((b) => b.id !== id)))
  window.dispatchEvent(new Event('md:bookings'))
}

// Свободные слоты на день: каждые 30 минут с открытия до закрытия (за час до закрытия — последний).
export function slots(dateStr) {
  const res = []
  const now = new Date()
  for (let h = BIZ.open; h < BIZ.close - 1; h++) {
    for (const m of [0, 30]) {
      const d = new Date(dateStr + 'T00:00:00')
      d.setHours(h, m)
      if (d > now) res.push(`${String(h).padStart(2, '0')}:${m ? '30' : '00'}`)
    }
  }
  return res
}

export function nextDays(n = 10) {
  const out = []
  const d = new Date()
  if (d.getHours() >= BIZ.close - 2) d.setDate(d.getDate() + 1)
  for (let i = 0; i < n; i++) {
    const x = new Date(d)
    x.setDate(d.getDate() + i)
    const iso = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
    out.push({
      iso,
      wd: x.toLocaleDateString('ru-RU', { weekday: 'short' }),
      day: x.getDate(),
      mon: x.toLocaleDateString('ru-RU', { month: 'short' }).replace('.', ''),
    })
  }
  return out
}

export const humanDate = (iso) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })

export function bookingText(b) {
  return [
    'Здравствуйте! Хочу записаться в МойДетейл.',
    '',
    `Услуги: ${b.services.join(', ')}`,
    b.carClass ? `Авто: ${b.carClass}${b.car ? ' · ' + b.car : ''}` : b.car ? `Авто: ${b.car}` : null,
    `Когда: ${humanDate(b.date)}, ${b.time}`,
    b.total ? `Ориентир по прайсу: от ${b.total.toLocaleString('ru-RU')} ₽` : null,
    `Имя: ${b.name}`,
    b.phone ? `Телефон: ${b.phone}` : null,
    b.comment ? `Комментарий: ${b.comment}` : null,
    '',
    `(заявка с ${b.source === 'app' ? 'мини-аппа' : 'сайта'})`,
  ].filter((x) => x !== null).join('\n')
}

export const waLink = (b) => `https://wa.me/${BIZ.waNumber}?text=${encodeURIComponent(bookingText(b))}`

// Короткий payload для передачи выбора между сайтом и мини-аппом: "d2-cross"
export const encodePick = (serviceId, cls) => [serviceId, cls].filter(Boolean).join('-')
export const decodePick = (s = '') => {
  const [service, cls] = String(s).split('-')
  return { service: service || null, cls: cls || null }
}
