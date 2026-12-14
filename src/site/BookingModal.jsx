import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import Wheel from '../Wheel.jsx'
import { BIZ, CLASSES, catalog } from '../data.js'
import { nextDays, slots, saveBooking, waLink, humanDate, encodePick } from '../booking.js'
import { miniAppLink } from '../config.js'
import { sendBooking } from '../api.js'

const ease = [0.22, 1, 0.36, 1]

export default function BookingModal({ origin, cls, setCls, onClose }) {
  const groups = useMemo(() => catalog(cls), [cls])
  const all = groups.flatMap((g) => g.items)
  const [picked, setPicked] = useState(() => (origin.service ? [origin.service] : []))
  const [tab, setTab] = useState(() => groups.find((g) => g.items.some((i) => i.id === origin.service))?.id || 'wash')
  const days = useMemo(() => nextDays(10), [])
  const [date, setDate] = useState(days[0].iso)
  const times = useMemo(() => slots(date), [date])
  const [time, setTime] = useState(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [car, setCar] = useState('')
  const [comment, setComment] = useState('')
  const [done, setDone] = useState(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [onClose])
  useEffect(() => { if (time && !times.includes(time)) setTime(null) }, [times, time])

  const items = picked.map((id) => all.find((i) => i.id === id)).filter(Boolean)
  const total = items.reduce((s, i) => s + (i.price || 0), 0)
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (!items.length) return setErr('Выберите хотя бы одну услугу')
    if (!time) return setErr('Выберите время')
    if (name.trim().length < 2) return setErr('Как к вам обращаться?')
    if (phone.replace(/\D/g, '').length < 10) return setErr('Проверьте номер телефона')
    setErr('')
    setBusy(true)
    const payload = {
      services: items.map((i) => i.short || i.title), serviceIds: picked, carClass: CLASSES.find((c) => c.id === cls)?.label,
      car: car.trim(), date, time, name: name.trim(), phone: phone.trim(), comment: comment.trim(), total, source: 'site',
    }
    const sent = await sendBooking(payload)
    setBusy(false)
    setDone(saveBooking({ ...payload, sent }))
  }

  const cx = (origin.x / innerWidth) * 100
  const cy = (origin.y / innerHeight) * 100

  return (
    <motion.div className="modal" role="dialog" aria-modal="true" aria-label="Запись онлайн"
      initial={{ clipPath: `circle(0% at ${cx}% ${cy}%)` }} animate={{ clipPath: `circle(150% at ${cx}% ${cy}%)` }}
      exit={{ clipPath: `circle(0% at ${cx}% ${cy}%)` }} transition={{ duration: 0.75, ease }}>
      <motion.div className="modal-wheel" initial={{ rotate: -180, scale: 0.4, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 0.08 }} transition={{ duration: 1.2, ease }}>
        <Wheel size={640} />
      </motion.div>
      <button className="modal-x" onClick={onClose} aria-label="Закрыть">×</button>
      <div className="modal-in" data-lenis-prevent>
        <AnimatePresence mode="wait">
          {!done ? (
            <motion.form key="f" onSubmit={submit} className="bk" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ delay: 0.25, duration: 0.6, ease }}>
              <div className="bk-head">
                <span className="kicker">Онлайн-запись</span>
                <h2>Когда вас ждать?</h2>
                <p>Заявку подтвердит администратор. Работаем {BIZ.hours.toLowerCase()}.</p>
              </div>

              <div className="bk-step"><span>1</span>Тип автомобиля</div>
              <div className="chips">
                {CLASSES.map((c) => <button type="button" key={c.id} className={cls === c.id ? 'on' : ''} onClick={() => setCls(c.id)}>{c.label}</button>)}
              </div>

              <div className="bk-step"><span>2</span>Услуги</div>
              <div className="bk-tabs">
                {groups.map((g) => <button type="button" key={g.id} className={tab === g.id ? 'on' : ''} onClick={() => setTab(g.id)}>{g.title}</button>)}
              </div>
              <div className="bk-svcs">
                {groups.find((g) => g.id === tab)?.items.map((i) => (
                  <button type="button" key={i.id} className={'bk-svc' + (picked.includes(i.id) ? ' on' : '')} onClick={() => toggle(i.id)}>
                    <span className="bk-check" />
                    <span className="bk-svc-t">{i.title}</span>
                    <span className="bk-svc-p">{i.price ? (i.from ? 'от ' : '') + i.price.toLocaleString('ru-RU') + ' ₽' : 'по запросу'}</span>
                  </button>
                ))}
              </div>

              <div className="bk-step"><span>3</span>День и время</div>
              <div className="days">
                {days.map((d) => (
                  <button type="button" key={d.iso} className={date === d.iso ? 'on' : ''} onClick={() => setDate(d.iso)}>
                    <small>{d.wd}</small><b>{d.day}</b><small>{d.mon}</small>
                  </button>
                ))}
              </div>
              <div className="times">
                {times.length ? times.map((t) => (
                  <button type="button" key={t} className={time === t ? 'on' : ''} onClick={() => setTime(t)}>{t}</button>
                )) : <span className="muted">На сегодня время закончилось, выберите другой день</span>}
              </div>

              <div className="bk-step"><span>4</span>Контакты</div>
              <div className="fields">
                <label><span>Имя</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" placeholder="Как к вам обращаться" /></label>
                <label><span>Телефон</span><input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" autoComplete="tel" inputMode="tel" placeholder="+7 ___ ___-__-__" /></label>
                <label><span>Автомобиль</span><input value={car} onChange={(e) => setCar(e.target.value)} placeholder="Марка, модель (необязательно)" /></label>
                <label><span>Комментарий</span><input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Пожелания (необязательно)" /></label>
              </div>

              <div className="bk-foot">
                <div className="bk-sum">
                  <small>{items.length ? `${items.length} усл. · ${time ? humanDate(date) + ', ' + time : 'время не выбрано'}` : 'Ничего не выбрано'}</small>
                  <b>{total ? 'от ' + total.toLocaleString('ru-RU') + ' ₽' : '—'}</b>
                </div>
                {err && <div className="bk-err">{err}</div>}
                <button className="btn btn-lg" type="submit" disabled={busy}>{busy ? 'Отправляем…' : 'Отправить заявку'}</button>
              </div>
              <p className="bk-note">Нажимая «Отправить», вы соглашаетесь на обработку имени и телефона для связи по записи.</p>
            </motion.form>
          ) : (
            <motion.div key="d" className="bk-done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, ease }}>
              <motion.div initial={{ rotate: -360, x: -200 }} animate={{ rotate: 0, x: 0 }} transition={{ duration: 1, ease }}><Wheel size={96} /></motion.div>
              <h2>{done.sent ? `Заявка отправлена, ${done.name}!` : `Почти готово, ${done.name}!`}</h2>
              <p>{humanDate(done.date)}, {done.time} · {done.services.join(', ')}</p>
              <p className="muted">{done.sent ? 'Администратор получил её в Telegram и перезвонит для подтверждения. Запись видна и в мини-аппе.' : 'Отправьте заявку администратору удобным способом — он подтвердит время. Заявка сохранена и видна в Telegram-мини-аппе.'}</p>
              <div className="bk-send">
                {!done.sent && <a className="btn btn-lg" href={waLink(done)} target="_blank" rel="noreferrer">Отправить в WhatsApp</a>}
                <a className="btn btn-ghost btn-lg" href={miniAppLink(encodePick(done.serviceIds[0], cls))} target="_blank" rel="noreferrer">Открыть мини-апп в Telegram</a>
                <a className="btn btn-ghost btn-lg" href={BIZ.phoneHref}>Позвонить {BIZ.phone}</a>
              </div>
              <button className="link" onClick={onClose}>Вернуться на сайт</button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}
