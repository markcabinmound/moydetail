import { createRoot } from 'react-dom/client'
import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import '../app.css'
import Wheel from '../Wheel.jsx'
import { BIZ, CLASSES, catalog } from '../data.js'
import { getClass, setClass, nextDays, slots, saveBooking, listBookings, removeBooking, humanDate, waLink, decodePick } from '../booking.js'
import { sendBooking } from '../api.js'

/* ── Telegram Mini App окружение (core.telegram.org/bots/webapps) ── */
const tg = window.Telegram?.WebApp
const inTg = !!tg?.initData
const ver = (v) => !!tg?.isVersionAtLeast?.(v)
const haptic = (t = 'light') => { try { tg?.HapticFeedback?.impactOccurred(t) } catch {} }
const notify = (t) => { try { tg?.HapticFeedback?.notificationOccurred(t) } catch {} }
const select = () => { try { tg?.HapticFeedback?.selectionChanged() } catch {} }
const embed = new URLSearchParams(location.search).has('embed')
const openExt = (url) => (inTg ? tg.openLink(url) : window.open(url, '_blank', 'noopener'))
const SITE = location.origin + import.meta.env.BASE_URL
const ease = [0.22, 1, 0.36, 1]

if (tg) {
  tg.ready()
  try { tg.expand() } catch {}
  if (['ios', 'android'].includes(tg.platform) && ver('8.0') && tg.requestFullscreen) { try { tg.requestFullscreen() } catch {} }
  if (ver('7.7')) { try { tg.disableVerticalSwipes() } catch {} }
  try { tg.setHeaderColor('#0a0c0d'); tg.setBackgroundColor('#0a0c0d'); tg.setBottomBarColor?.('#0a0c0d') } catch {}
}
if (embed) document.documentElement.classList.add('embed')

function startPick() {
  const q = new URLSearchParams(location.search)
  return decodePick(tg?.initDataUnsafe?.start_param || q.get('s') || '')
}

const I = {
  grid: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><rect x="4" y="4" width="7" height="7" rx="1.6" /><rect x="13" y="4" width="7" height="7" rx="1.6" /><rect x="4" y="13" width="7" height="7" rx="1.6" /><rect x="13" y="13" width="7" height="7" rx="1.6" /></svg>,
  cal: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M4 10h16M9 3v4M15 3v4" /></svg>,
  list: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1.2" fill="currentColor" /><circle cx="4.5" cy="12" r="1.2" fill="currentColor" /><circle cx="4.5" cy="18" r="1.2" fill="currentColor" /></svg>,
  pin: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>,
  phone: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" /></svg>,
  route: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M3 11 21 3l-8 18-2-8z" /></svg>,
  globe: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" /></svg>,
  x: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>,
}

function greeting() {
  const h = new Date().getHours()
  return h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер'
}

function App() {
  const pick = useMemo(startPick, [])
  const user = tg?.initDataUnsafe?.user
  const [cls, setCls] = useState(() => (pick.cls && CLASSES.some((x) => x.id === pick.cls) ? pick.cls : getClass()))
  const groups = useMemo(() => catalog(cls), [cls])
  const all = groups.flatMap((g) => g.items)
  const [cat, setCat] = useState(() => groups.find((g) => g.items.some((i) => i.id === pick.service))?.id || 'wash')
  const [cart, setCart] = useState(() => (pick.service ? [pick.service] : []))
  const [tab, setTab] = useState('home')
  const [done, setDone] = useState(null)
  const [mine, setMine] = useState(listBookings)
  const [toast, setToast] = useState('')
  const toastT = useRef()

  const say = useCallback((t) => { setToast(t); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(''), 1600) }, [])
  useEffect(() => { setClass(cls) }, [cls])
  useEffect(() => {
    const upd = () => setMine(listBookings())
    addEventListener('md:bookings', upd); addEventListener('storage', upd)
    return () => { removeEventListener('md:bookings', upd); removeEventListener('storage', upd) }
  }, [])

  const go = (t) => { select(); setTab(t); if (t !== 'book') setDone(null); window.scrollTo(0, 0) }

  // BackButton: с любой вкладки — на «Услуги»
  useEffect(() => {
    const bb = tg?.BackButton
    if (!bb) return
    const back = () => go('home')
    if (tab !== 'home') { bb.show(); bb.onClick(back) } else bb.hide()
    return () => bb.offClick(back)
  }, [tab])

  const items = cart.map((id) => all.find((i) => i.id === id)).filter(Boolean)
  const total = items.reduce((s, i) => s + (i.price || 0), 0)
  const toggle = (id) => {
    const had = cart.includes(id)
    haptic(had ? 'soft' : 'light')
    setCart((c) => (had ? c.filter((x) => x !== id) : [...c, id]))
    if (!had) say('Добавлено в запись')
  }

  return (
    <div className="app">
      <AnimatePresence mode="wait" initial={false}>
        {tab === 'home' && (
          <Screen k="home">
            <header className="top">
              {user?.photo_url ? <img className="ava" src={user.photo_url} alt="" /> : <span className="ava ava-w"><Wheel size={46} /></span>}
              <div className="hello">
                <small>{greeting()}{user?.first_name ? ', ' + user.first_name : ''}</small>
                <b>Мой<span>Детейл</span></b>
              </div>
              <button className="round" aria-label="Связаться" onClick={() => { haptic(); openExt(BIZ.wa) }}>{I.phone}</button>
            </header>

            <div className="promo">
              <div className="promo-t">
                <span className="promo-k">Предложение декабря</span>
                <b>Полировка кузова</b>
                <small>Мойка, удаление битума, полировка на блеск</small>
                <button className="promo-btn" onClick={() => { if (!cart.includes('polish')) toggle('polish'); go('book') }}>7 777 ₽ · Записаться</button>
              </div>
              <motion.div className="promo-w" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 16, ease: 'linear' }}><Wheel size={130} /></motion.div>
            </div>

            <div className="sect">Ваш автомобиль</div>
            <div className="grid3">
              {CLASSES.map((c) => (
                <button key={c.id} className={'pill' + (cls === c.id ? ' on' : '')} onClick={() => { select(); setCls(c.id) }}>{c.label}</button>
              ))}
            </div>

            <div className="sect">Услуги</div>
            <div className="chips">
              {groups.map((g) => <button key={g.id} className={cat === g.id ? 'on' : ''} onClick={() => { select(); setCat(g.id) }}>{g.title}</button>)}
            </div>
            <div className="list">
              {groups.find((g) => g.id === cat)?.items.map((i) => (
                <button key={i.id} className={'card' + (cart.includes(i.id) ? ' on' : '')} onClick={() => toggle(i.id)}>
                  <div className="card-t"><b>{i.title}</b>{i.desc && <small>{i.desc}</small>}</div>
                  <div className="card-r">
                    <span>{i.price ? (i.from ? 'от ' : '') + i.price.toLocaleString('ru-RU') + ' ₽' : 'по запросу'}</span>
                    <i className="plus">{cart.includes(i.id) ? '✓' : '+'}</i>
                  </div>
                </button>
              ))}
            </div>
            <p className="fine">Цены из прайса центра в 2ГИС от 07.12.2026, не оферта.</p>
          </Screen>
        )}

        {tab === 'book' && (
          <Screen k="book">
            {done ? <Done b={done} onMore={() => go('home')} /> : (
              <Book items={items} total={total} cls={cls} user={user} remove={toggle} goHome={() => go('home')}
                onDone={(b) => { setDone(b); setCart([]) }} />
            )}
          </Screen>
        )}

        {tab === 'mine' && (
          <Screen k="mine">
            <h1 className="title">Мои записи</h1>
            <p className="muted small">Заявки с сайта и из Telegram на этом устройстве.</p>
            {!mine.length && (
              <div className="empty"><Wheel size={64} /><p>Пока пусто</p><button className="cta" onClick={() => go('home')}>Выбрать услугу</button></div>
            )}
            {mine.map((b) => (
              <div className="bk" key={b.id}>
                <div className="bk-d"><b>{new Date(b.date + 'T12:00').getDate()}</b><small>{new Date(b.date + 'T12:00').toLocaleDateString('ru-RU', { month: 'short' }).replace('.', '')}</small></div>
                <div className="bk-t"><b>{b.time} · {b.services.join(', ')}</b><small>{b.sent ? 'Отправлено администратору' : 'Не отправлено'} · {b.source === 'app' ? 'Telegram' : 'Сайт'}</small></div>
                <button aria-label="Убрать" onClick={() => { haptic(); removeBooking(b.id) }}>{I.x}</button>
              </div>
            ))}
          </Screen>
        )}

        {tab === 'info' && (
          <Screen k="info">
            <h1 className="title">О центре</h1>
            <div className="info-hero">
              <img src={import.meta.env.BASE_URL + 'img/p1.jpg'} alt="Зона ожидания МойДетейл" />
              <div><span>★ {String(BIZ.rating).replace('.', ',')}</span> · {BIZ.ratings} оценка в 2ГИС</div>
            </div>
            <div className="rows">
              <div className="row"><i>{I.pin}</i><div><b>{BIZ.address}</b><small>{BIZ.city} · {BIZ.landmark}</small></div></div>
              <div className="row"><i>{I.cal}</i><div><b>{BIZ.hours}</b><small>Возможна запись, до 5 машин одновременно</small></div></div>
              <div className="row"><i>{I.phone}</i><div><b>{BIZ.phone}</b><small>Звонок и WhatsApp</small></div></div>
            </div>
            <div className="acts">
              <button onClick={() => { haptic(); openExt(BIZ.route) }}>{I.route}Маршрут</button>
              <button onClick={() => { haptic(); openExt(BIZ.wa) }}>{I.phone}WhatsApp</button>
              <button onClick={() => { haptic(); openExt(SITE) }}>{I.globe}Сайт</button>
            </div>
            <div className="sect">В зоне ожидания</div>
            <div className="perks">
              {['☕ Кофе и чай', '📶 Wi‑Fi', '🎮 Приставка и ТВ', '🧸 Детская зона'].map((p) => <span key={p}>{p}</span>)}
            </div>
            <p className="fine">{BIZ.legal}. {BIZ.loyalty}.</p>
          </Screen>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {tab === 'home' && items.length > 0 && (
          <motion.button className="float" onClick={() => { haptic('medium'); go('book') }}
            initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 32 }}>
            <span>{items.length} усл. · от {total.toLocaleString('ru-RU')} ₽</span><b>Выбрать время →</b>
          </motion.button>
        )}
      </AnimatePresence>

      <nav className="nav">
        {[['home', 'Услуги', I.grid], ['book', 'Запись', I.cal, items.length], ['mine', 'Мои', I.list, mine.length], ['info', 'Центр', I.pin]].map(([id, t, ic, n]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => tab !== id && go(id)}>
            {tab === id && <motion.span layoutId="navpill" className="nav-pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
            <span className="nav-i">{ic}{n ? <em>{n}</em> : null}</span><span className="nav-t">{t}</span>
          </button>
        ))}
      </nav>
      <AnimatePresence>{toast && <motion.div className="toast" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{toast}</motion.div>}</AnimatePresence>
    </div>
  )
}

function Screen({ k, children }) {
  return (
    <motion.main key={k} className="screen" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2, ease }}>
      {children}
    </motion.main>
  )
}

function Book({ items, total, cls, user, remove, goHome, onDone }) {
  const days = useMemo(() => nextDays(10), [])
  const [date, setDate] = useState(days[0].iso)
  const times = useMemo(() => slots(date), [date])
  const [time, setTime] = useState(null)
  const [name, setName] = useState(user?.first_name || '')
  const [phone, setPhone] = useState('')
  const [car, setCar] = useState('')
  const [busy, setBusy] = useState(false)
  const st = useRef()
  st.current = { date, time, name, phone, car, items, total, busy }

  const submit = useCallback(async () => {
    const s = st.current
    if (s.busy) return
    const fail = (m) => { notify('error'); inTg ? tg.showAlert(m) : alert(m) }
    if (!s.items.length) return fail('Выберите хотя бы одну услугу')
    if (!s.time) return fail('Выберите время')
    if (s.name.trim().length < 2) return fail('Укажите имя')
    if (s.phone.replace(/\D/g, '').length < 10) return fail('Укажите телефон для связи')
    setBusy(true)
    const b = {
      services: s.items.map((i) => i.short || i.title), serviceIds: s.items.map((i) => i.id), carClass: CLASSES.find((c) => c.id === cls)?.label,
      car: s.car.trim(), date: s.date, time: s.time, name: s.name.trim(), phone: s.phone.trim(), total: s.total, source: 'app',
    }
    const sent = await sendBooking(b, tg?.initData)
    setBusy(false)
    notify(sent ? 'success' : 'warning')
    onDone(saveBooking({ ...b, sent }))
  }, [cls, onDone])

  // Нативная MainButton Telegram
  useEffect(() => {
    const mb = tg?.MainButton
    if (!inTg || !mb) return
    if (!items.length) { mb.hide(); return }
    mb.setParams({ text: `Записаться · от ${total.toLocaleString('ru-RU')} ₽`, color: '#3fe0c5', text_color: '#04201c', is_visible: true, is_active: true })
    mb.onClick(submit)
    return () => { mb.offClick(submit); mb.hide() }
  }, [items.length, total, submit])
  useEffect(() => { if (!inTg) return; busy ? tg.MainButton.showProgress(false) : tg.MainButton.hideProgress() }, [busy])

  if (!items.length) {
    return (
      <>
        <h1 className="title">Запись</h1>
        <div className="empty"><Wheel size={64} /><p>Сначала выберите услуги</p><button className="cta" onClick={goHome}>К услугам</button></div>
      </>
    )
  }
  return (
    <>
      <h1 className="title">Запись</h1>
      <div className="sel">
        {items.map((i) => (
          <div key={i.id}><span>{i.short || i.title}</span><b>{i.price ? (i.from ? 'от ' : '') + i.price.toLocaleString('ru-RU') + ' ₽' : '—'}</b><button aria-label="Убрать" onClick={() => remove(i.id)}>{I.x}</button></div>
        ))}
        <div className="sel-sum"><span>{CLASSES.find((c) => c.id === cls)?.label}</span><b>от {total.toLocaleString('ru-RU')} ₽</b></div>
      </div>
      <div className="sect">День</div>
      <div className="dgrid">
        {days.map((d) => (
          <button key={d.iso} className={date === d.iso ? 'on' : ''} onClick={() => { select(); setDate(d.iso); setTime(null) }}>
            <small>{d.wd}</small><b>{d.day}</b><small>{d.mon}</small>
          </button>
        ))}
      </div>
      <div className="sect">Время</div>
      <div className="tgrid">
        {times.length ? times.map((t) => <button key={t} className={time === t ? 'on' : ''} onClick={() => { select(); setTime(t) }}>{t}</button>)
          : <span className="muted small">На сегодня свободного времени нет, выберите другой день</span>}
      </div>
      <div className="sect">Контакты</div>
      <div className="form">
        <label><span>Имя</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" /></label>
        <label><span>Телефон</span><input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" placeholder="+7" /></label>
        <label><span>Авто</span><input value={car} onChange={(e) => setCar(e.target.value)} placeholder="Марка, модель" /></label>
      </div>
      {!inTg && <button className="cta wide" disabled={busy} onClick={submit}>{busy ? 'Отправляем…' : `Записаться · от ${total.toLocaleString('ru-RU')} ₽`}</button>}
      <p className="fine">Администратор подтвердит время звонком или в Telegram.</p>
    </>
  )
}

function Done({ b, onMore }) {
  return (
    <div className="done">
      <motion.div initial={{ x: -140, rotate: -360 }} animate={{ x: 0, rotate: 0 }} transition={{ duration: 0.9, ease }}><Wheel size={88} /></motion.div>
      <h1 className="title">{b.sent ? 'Заявка отправлена' : 'Заявка сохранена'}</h1>
      <p>{humanDate(b.date)}, {b.time}<br /><span className="muted">{b.services.join(', ')}</span></p>
      {b.sent ? <p className="muted small">Администратор свяжется с вами для подтверждения.</p> : (
        <button className="cta wide" onClick={() => openExt(waLink(b))}>Отправить в WhatsApp</button>
      )}
      <button className="ghost wide" onClick={onMore}>Добавить ещё услугу</button>
    </div>
  )
}

createRoot(document.getElementById('root')).render(<App />)
