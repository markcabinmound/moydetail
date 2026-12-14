import { createRoot } from 'react-dom/client'
import { useEffect, useMemo, useState, useRef } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import '../app.css'
import Wheel from '../Wheel.jsx'
import { BIZ, CLASSES, catalog } from '../data.js'
import { getClass, setClass, nextDays, slots, saveBooking, listBookings, removeBooking, humanDate, waLink, decodePick } from '../booking.js'
import { SITE_URL } from '../config.js'
import { sendBooking } from '../api.js'

const tg = window.Telegram?.WebApp
const inTg = !!tg?.initData
const ease = [0.22, 1, 0.36, 1]
const haptic = (t = 'light') => tg?.HapticFeedback?.impactOccurred?.(t)
const embed = new URLSearchParams(location.search).has('embed')

function startPick() {
  const q = new URLSearchParams(location.search)
  return decodePick(tg?.initDataUnsafe?.start_param || q.get('s') || q.get('tgWebAppStartParam') || '')
}

function App() {
  const pick = useMemo(startPick, [])
  const [cls, setCls] = useState(() => {
    const c = pick.cls && CLASSES.some((x) => x.id === pick.cls) ? pick.cls : getClass()
    return c
  })
  const groups = useMemo(() => catalog(cls), [cls])
  const all = groups.flatMap((g) => g.items)
  const [tab, setTab] = useState(() => groups.find((g) => g.items.some((i) => i.id === pick.service))?.id || 'wash')
  const [cart, setCart] = useState(() => (pick.service ? [pick.service] : []))
  const [screen, setScreen] = useState('catalog') // catalog | book | done | mine
  const [done, setDone] = useState(null)
  const [mine, setMine] = useState(listBookings)

  useEffect(() => {
    if (!tg) return
    tg.ready(); tg.expand()
    try { tg.setHeaderColor('#0a0c0d'); tg.setBackgroundColor('#0a0c0d'); tg.setBottomBarColor?.('#0a0c0d') } catch {}
  }, [])
  useEffect(() => { setClass(cls) }, [cls])
  useEffect(() => {
    const upd = () => setMine(listBookings())
    addEventListener('md:bookings', upd); addEventListener('storage', upd)
    return () => { removeEventListener('md:bookings', upd); removeEventListener('storage', upd) }
  }, [])

  const items = cart.map((id) => all.find((i) => i.id === id)).filter(Boolean)
  const total = items.reduce((s, i) => s + (i.price || 0), 0)
  const toggle = (id) => { haptic(); setCart((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id])) }

  // кнопка «Назад» Telegram
  useEffect(() => {
    if (!tg?.BackButton) return
    const back = () => setScreen('catalog')
    if (screen === 'book' || screen === 'mine') { tg.BackButton.show(); tg.BackButton.onClick(back) } else tg.BackButton.hide()
    return () => tg.BackButton.offClick(back)
  }, [screen])

  return (
    <div className={'app' + (embed ? ' embed' : '')}>
      <header className="top">
        <div className="brand"><Wheel size={34} /><div><b>Мой<span>Детейл</span></b><small>{BIZ.address} · 08–22</small></div></div>
        <button className="mine-btn" onClick={() => setScreen(screen === 'mine' ? 'catalog' : 'mine')}>
          Мои записи{mine.length ? <i>{mine.length}</i> : null}
        </button>
      </header>

      <AnimatePresence mode="wait" initial={false}>
        {screen === 'catalog' && (
          <motion.main key="c" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.35, ease }}>
            <div className="hero">
              <div>
                <h1>Запись<br />на мойку и детейлинг</h1>
                <p>★ {String(BIZ.rating).replace('.', ',')} в 2ГИС · {BIZ.ratings} оценка</p>
              </div>
              <motion.div className="hero-w" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 14, ease: 'linear' }}><Wheel size={92} /></motion.div>
            </div>
            <div className="label">Ваш автомобиль</div>
            <div className="scroll-row">
              {CLASSES.map((c) => (
                <button key={c.id} className={'pill' + (cls === c.id ? ' on' : '')} onClick={() => { haptic(); setCls(c.id) }}>{c.label}</button>
              ))}
            </div>
            <div className="tabs scroll-row">
              {groups.map((g) => (
                <button key={g.id} className={tab === g.id ? 'on' : ''} onClick={() => setTab(g.id)}>
                  {g.title}{tab === g.id && <motion.span layoutId="tabline" className="tabline" />}
                </button>
              ))}
            </div>
            <div className="list">
              {groups.find((g) => g.id === tab)?.items.map((i, k) => (
                <motion.button key={i.id + cls} className={'card' + (cart.includes(i.id) ? ' on' : '')} onClick={() => toggle(i.id)}
                  initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: k * 0.03 }}>
                  <div className="card-t">
                    <b>{i.title}</b>
                    {i.desc && <small>{i.desc}</small>}
                  </div>
                  <div className="card-r">
                    <span>{i.price ? (i.from ? 'от ' : '') + i.price.toLocaleString('ru-RU') + ' ₽' : 'по запросу'}</span>
                    <i className="plus">{cart.includes(i.id) ? '✓' : '+'}</i>
                  </div>
                </motion.button>
              ))}
            </div>
            <a className="site-link" href={SITE_URL} target={inTg ? '_blank' : '_top'} rel="noreferrer" onClick={(e) => { if (inTg) { e.preventDefault(); tg.openLink(location.origin + SITE_URL) } }}>
              Открыть сайт центра →
            </a>
          </motion.main>
        )}
        {screen === 'book' && (
          <Book key="b" items={items} total={total} cls={cls} onDone={(b) => { setDone(b); setCart([]); setScreen('done') }} />
        )}
        {screen === 'done' && done && <Done key="d" b={done} onBack={() => setScreen('catalog')} />}
        {screen === 'mine' && <Mine key="m" list={mine} />}
      </AnimatePresence>

      <AnimatePresence>
        {screen === 'catalog' && items.length > 0 && (
          <motion.div className="bar" initial={{ y: 120 }} animate={{ y: 0 }} exit={{ y: 120 }} transition={{ type: 'spring', stiffness: 380, damping: 34 }}>
            <div className="bar-sum"><small>{items.length} усл.</small><b>от {total.toLocaleString('ru-RU')} ₽</b></div>
            <button className="cta" onClick={() => { haptic('medium'); setScreen('book') }}>Выбрать время →</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Book({ items, total, cls, onDone }) {
  const days = useMemo(() => nextDays(10), [])
  const [date, setDate] = useState(days[0].iso)
  const times = useMemo(() => slots(date), [date])
  const [time, setTime] = useState(null)
  const u = tg?.initDataUnsafe?.user
  const [name, setName] = useState(u?.first_name || '')
  const [phone, setPhone] = useState('')
  const [car, setCar] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const ref = useRef()
  ref.current = { date, time, name, phone, car }

  const submit = async () => {
    const s = ref.current
    if (!s.time) return setErr('Выберите время'), tg?.HapticFeedback?.notificationOccurred?.('error')
    if (s.name.trim().length < 2) return setErr('Как к вам обращаться?')
    if (s.phone.replace(/\D/g, '').length < 10) return setErr('Укажите телефон для связи')
    setErr(''); setBusy(true)
    const b = {
      services: items.map((i) => i.short || i.title), serviceIds: items.map((i) => i.id), carClass: CLASSES.find((c) => c.id === cls)?.label,
      car: s.car.trim(), date: s.date, time: s.time, name: s.name.trim(), phone: s.phone.trim(), total, source: 'app',
      tgUser: u ? { id: u.id, username: u.username } : undefined,
    }
    const sent = await sendBooking(b, tg?.initData)
    const saved = saveBooking({ ...b, sent })
    tg?.HapticFeedback?.notificationOccurred?.('success')
    setBusy(false)
    onDone(saved)
  }

  // MainButton Telegram
  useEffect(() => {
    const mb = tg?.MainButton
    if (!inTg || !mb) return
    mb.setParams({ text: 'Записаться · от ' + total.toLocaleString('ru-RU') + ' ₽', color: '#3fe0c5', text_color: '#04201c', is_visible: true })
    mb.onClick(submit)
    return () => { mb.offClick(submit); mb.hide() }
  }, [total])
  useEffect(() => { if (inTg) busy ? tg.MainButton.showProgress() : tg.MainButton.hideProgress() }, [busy])

  return (
    <motion.main initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} transition={{ duration: 0.35, ease }}>
      <h2 className="h2">Когда вас ждать?</h2>
      <div className="chosen">{items.map((i) => <span key={i.id}>{i.short || i.title}</span>)}</div>
      <div className="label">День</div>
      <div className="scroll-row days">
        {days.map((d) => (
          <button key={d.iso} className={date === d.iso ? 'on' : ''} onClick={() => { haptic(); setDate(d.iso); setTime(null) }}>
            <small>{d.wd}</small><b>{d.day}</b><small>{d.mon}</small>
          </button>
        ))}
      </div>
      <div className="label">Время</div>
      <div className="times">
        {times.length ? times.map((t) => <button key={t} className={time === t ? 'on' : ''} onClick={() => { haptic(); setTime(t) }}>{t}</button>)
          : <span className="muted">На сегодня время закончилось</span>}
      </div>
      <div className="label">Контакты</div>
      <div className="fields">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Имя" autoComplete="given-name" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Телефон" type="tel" inputMode="tel" autoComplete="tel" />
        <input value={car} onChange={(e) => setCar(e.target.value)} placeholder="Марка и модель (необязательно)" />
      </div>
      {err && <div className="err">{err}</div>}
      {!inTg && <button className="cta wide" disabled={busy} onClick={submit}>{busy ? 'Отправляем…' : 'Записаться · от ' + total.toLocaleString('ru-RU') + ' ₽'}</button>}
      <p className="note">Администратор подтвердит запись. Цены по прайсу 2ГИС, точную стоимость назовут по машине.</p>
    </motion.main>
  )
}

function Done({ b, onBack }) {
  return (
    <motion.main className="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease }}>
      <motion.div initial={{ x: -160, rotate: -360 }} animate={{ x: 0, rotate: 0 }} transition={{ duration: 0.9, ease }}><Wheel size={84} /></motion.div>
      <h2 className="h2">{b.sent ? 'Заявка отправлена!' : 'Заявка сохранена'}</h2>
      <p>{humanDate(b.date)}, {b.time}<br />{b.services.join(', ')}</p>
      {b.sent ? <p className="muted">Администратор свяжется с вами для подтверждения.</p> : (
        <>
          <p className="muted">Отправьте её администратору в один клик:</p>
          <a className="cta wide" href={waLink(b)} target="_blank" rel="noreferrer" onClick={(e) => { if (inTg) { e.preventDefault(); tg.openLink(waLink(b)) } }}>Отправить в WhatsApp</a>
        </>
      )}
      <a className="ghost wide" href={BIZ.phoneHref}>Позвонить {BIZ.phone}</a>
      <button className="ghost wide" onClick={onBack}>К услугам</button>
    </motion.main>
  )
}

function Mine({ list }) {
  return (
    <motion.main initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.35, ease }}>
      <h2 className="h2">Мои записи</h2>
      <p className="muted small">Здесь заявки и с сайта, и из Telegram, если вы оформляли их на этом устройстве.</p>
      {!list.length && <div className="empty">Пока пусто. Выберите услугу в каталоге.</div>}
      {list.map((b) => (
        <div className="bk" key={b.id}>
          <div><b>{humanDate(b.date)}, {b.time}</b><small>{b.services.join(', ')}</small></div>
          <span className={'src ' + b.source}>{b.source === 'app' ? 'Telegram' : 'Сайт'}</span>
          <button onClick={() => removeBooking(b.id)} aria-label="Убрать">×</button>
        </div>
      ))}
    </motion.main>
  )
}

createRoot(document.getElementById('root')).render(<App />)
