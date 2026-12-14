import { createRoot } from 'react-dom/client'
import { StrictMode, useEffect, useRef, useState, createContext, useContext, useCallback } from 'react'
import { motion, AnimatePresence, useScroll, useTransform, useSpring, useInView, animate } from 'motion/react'
import '../site.css'
import Wheel from '../Wheel.jsx'
import BookingModal from './BookingModal.jsx'
import FilmScene from './FilmScene.jsx'
import { BIZ, CLASSES, COMPLEXES, SHOWCASE, PRICE, SIZES, REVIEWS, CLASS_TO_SIZE, fmt, priceFor } from '../data.js'
import { getClass, setClass as storeClass, listBookings, humanDate, removeBooking, encodePick } from '../booking.js'
import { miniAppLink, APP_URL } from '../config.js'

const img = (f) => import.meta.env.BASE_URL + 'img/' + f
const Ctx = createContext(null)
const useSite = () => useContext(Ctx)
const ease = [0.22, 1, 0.36, 1]

/* ───────────── Smooth scroll + wheel transition ───────────── */
let lenis
function useLenis() {
  useEffect(() => {
    // Нативный скролл: на Mac-тачпаде он плавнее любого JS-сглаживания
  }, [])
}

function WheelWipe({ run, onCovered, onDone }) {
  // Тёмная шторка проезжает экран, на её переднем крае катится колесо.
  return (
    <AnimatePresence>
      {run && (
        <motion.div className="wipe" initial={{ x: '-102%' }} animate={{ x: ['-102%', '0%', '0%', '102%'] }}
          transition={{ duration: 1.25, times: [0, 0.42, 0.58, 1], ease: 'easeInOut' }}
          onAnimationComplete={onDone} exit={{ opacity: 0 }}>
          <motion.div className="wipe-wheel" animate={{ rotate: [0, 540, 540, 1080] }}
            transition={{ duration: 1.25, times: [0, 0.42, 0.58, 1], ease: 'easeInOut' }}>
            <Wheel size={220} />
          </motion.div>
          <div className="wipe-logo">МойДетейл</div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/* ───────────── Intro ───────────── */
function Intro({ done }) {
  return (
    <AnimatePresence>
      {!done && (
        <motion.div className="intro" exit={{ clipPath: 'inset(0 0 100% 0)' }} transition={{ duration: 0.9, ease }}>
          <motion.div className="intro-road" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.1, ease }} />
          <motion.div className="intro-wheel" initial={{ x: '-60vw', rotate: -720 }} animate={{ x: 0, rotate: 0 }}
            transition={{ duration: 1.3, ease }}>
            <Wheel size={150} />
          </motion.div>
          <motion.div className="intro-word" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8, duration: 0.6 }}>
            Мой<span>Детейл</span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/* ───────────── Helpers ───────────── */
function Reveal({ children, delay = 0, y = 40, className = '', as = 'div' }) {
  const M = motion[as]
  const small = typeof window !== 'undefined' && window.matchMedia('(max-width: 720px)').matches
  return (
    <M className={className} initial={{ opacity: small ? 0.001 : 0, y: small ? Math.min(y, 18) : y }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: small ? '0px 0px 15% 0px' : '-12% 0px' }}
      transition={{ duration: small ? 0.45 : 0.9, delay: small ? 0 : delay, ease }}>
      {children}
    </M>
  )
}

function Counter({ to, decimals = 0, suffix = '' }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true })
  useEffect(() => {
    if (!inView) return
    const c = animate(0, to, {
      duration: 1.6, ease,
      onUpdate: (v) => { if (ref.current) ref.current.textContent = v.toFixed(decimals).replace('.', ',') + suffix },
    })
    const t = setTimeout(() => { if (ref.current) ref.current.textContent = to.toFixed(decimals).replace('.', ',') + suffix }, 1800)
    return () => { c.stop(); clearTimeout(t); if (ref.current) ref.current.textContent = to.toFixed(decimals).replace('.', ',') + suffix }
  }, [inView, to, decimals, suffix])
  return <span ref={ref}>0{suffix}</span>
}

function Price({ value }) {
  // плавная смена цены при переключении класса
  const ref = useRef(null)
  const prev = useRef(value)
  useEffect(() => {
    if (value == null || prev.current == null) { if (ref.current) ref.current.textContent = value == null ? '—' : value.toLocaleString('ru-RU'); prev.current = value; return }
    const c = animate(prev.current, value, { duration: 0.6, ease, onUpdate: (v) => ref.current && (ref.current.textContent = Math.round(v).toLocaleString('ru-RU')) })
    prev.current = value
    return () => c.stop()
  }, [value])
  return <span ref={ref}>{value == null ? '—' : value.toLocaleString('ru-RU')}</span>
}

const Arrow = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
)
const TgIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M21.9 4.3 18.6 20c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.2-8.3c.4-.4-.1-.6-.6-.2L6 13.6 1.1 12c-1-.3-1.1-1 .2-1.5L20.5 3c.9-.3 1.7.2 1.4 1.3z" /></svg>
)
const PhoneIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" /></svg>
)

/* ───────────── Header ───────────── */
const NAV = [
  ['complex', 'Комплексы'],
  ['services', 'Детейлинг'],
  ['lounge', 'Зона ожидания'],
  ['price', 'Прайс'],
  ['app', 'Telegram'],
  ['contacts', 'Контакты'],
]

function Header() {
  const { go, book } = useSite()
  const [solid, setSolid] = useState(false)
  const [menu, setMenu] = useState(false)
  useEffect(() => {
    const on = () => setSolid(scrollY > 40)
    on(); addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [])
  return (
    <header className={'hdr' + (solid ? ' solid' : '')}>
      <a href="#top" className="logo" onClick={(e) => { e.preventDefault(); go('top') }}>
        <span className="logo-mark"><Wheel size={30} /></span>
        <span className="logo-txt">Мой<b>Детейл</b></span>
      </a>
      <nav className="nav">
        {NAV.map(([id, t]) => <a key={id} href={'#' + id} onClick={(e) => { e.preventDefault(); go(id) }}>{t}</a>)}
      </nav>
      <div className="hdr-r">
        <a className="hdr-phone" href={BIZ.phoneHref}>{BIZ.phone}</a>
        <button className="btn btn-sm" onClick={(e) => book(e)}>Записаться</button>
        <button className={'burger' + (menu ? ' on' : '')} aria-label="Меню" onClick={() => setMenu(!menu)}><i /><i /></button>
      </div>
      <AnimatePresence>
        {menu && (
          <motion.div className="mmenu" initial={{ clipPath: 'circle(0% at 92% 4%)' }} animate={{ clipPath: 'circle(150% at 92% 4%)' }}
            exit={{ clipPath: 'circle(0% at 92% 4%)' }} transition={{ duration: 0.6, ease }}>
            {NAV.map(([id, t], i) => (
              <motion.a key={id} href={'#' + id} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.05 }}
                onClick={(e) => { e.preventDefault(); setMenu(false); go(id) }}>{t}</motion.a>
            ))}
            <a className="mmenu-phone" href={BIZ.phoneHref}>{BIZ.phone}</a>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}

/* ───────────── Hero ───────────── */
function Hero() {
  const { book } = useSite()
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1.15])
  const y = useTransform(scrollYProgress, [0, 1], ['0%', '8%'])
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0])
  const wheelRot = useTransform(scrollYProgress, [0, 1], [0, 400])
  const words = ['Сделаем', 'так,', 'чтобы', 'ваше', 'авто', 'сияло']
  return (
    <section className="hero" id="top" ref={ref}>
      <div className="hero-grid-bg" />
      <div className="hex-glow" />
      <motion.div className="hero-in" style={{ opacity: fade }}>
        <motion.div className="hero-badge" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.9, duration: 0.7 }}>
          <span className="dot" /> {BIZ.award}
        </motion.div>
        <h1 className="hero-h" aria-label="Сделаем так, чтобы ваше авто сияло">
          {words.map((w, i) => (
            <span className="wmask" key={i}>
              <motion.span className={'w' + (w === 'сияло' ? ' shine' : '')} initial={{ y: '110%' }} animate={{ y: 0 }}
                transition={{ delay: 1.7 + i * 0.07, duration: 0.9, ease }}>{w}</motion.span>
            </span>
          ))}
        </h1>
        <motion.p className="hero-p" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.3, duration: 0.8 }}>
          Детейлинг-центр в Нижнекамске: комплексная мойка, полировка, бронеплёнка, химчистка и шумоизоляция. Пока работаем над машиной — кофе в зоне ожидания.
        </motion.p>
        <motion.div className="hero-cta" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.45, duration: 0.7 }}>
          <button className="btn btn-lg" onClick={(e) => book(e)}>Записаться онлайн <Arrow /></button>
          <a className="btn btn-ghost btn-lg" href={miniAppLink()} target="_blank" rel="noreferrer"><TgIcon /> Запись в Telegram</a>
        </motion.div>
      </motion.div>
      <div className="hero-vis">
        <motion.div className="hero-frame" initial={{ clipPath: 'inset(100% 0 0 0 round 28px)' }} animate={{ clipPath: 'inset(0% 0 0 0 round 28px)' }} transition={{ delay: 1.6, duration: 1.2, ease }}>
          <motion.img style={{ scale, y }} src={img('p5.jpg')} alt="Чёрный BMW X7 в боксе МойДетейл под шестигранной подсветкой" fetchPriority="high" />
          <FilmScene src={img('p5.jpg')} hero />
        </motion.div>
        <motion.div className="hero-card" initial={{ opacity: 0, x: 40, rotate: 6 }} animate={{ opacity: 1, x: 0, rotate: -4 }} transition={{ delay: 2.3, duration: 0.9, ease }}>
          <img src={img('p3.jpg')} alt="Оклейка капота цветной плёнкой в МойДетейл" />
          <span>Бронеплёнка и оклейка</span>
        </motion.div>
      </div>
      <motion.div className="hero-stats" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.6, duration: 0.8 }}>
        <div><b>4,9</b><span>рейтинг в 2ГИС</span></div>
        <div><b>201</b><span>оценка клиентов</span></div>
        <div><b>08–22</b><span>ежедневно</span></div>
        <div><b>до 5</b><span>машин одновременно</span></div>
      </motion.div>
      <motion.div className="hero-wheel" style={{ rotate: wheelRot }}><Wheel size={120} /></motion.div>
      <div className="scroll-hint"><span /></div>
    </section>
  )
}

function Marquee() {
  const items = ['Комплексная мойка', 'Полировка кузова', 'Бронеплёнка', 'Химчистка салона', 'Шумоизоляция', 'Антидождь', 'Кварцевое покрытие', 'Холодный воск', 'Мойка двигателя']
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        {[...items, ...items].map((t, i) => <span key={i}>{t}<i>✦</i></span>)}
      </div>
    </div>
  )
}

/* ───────────── Complexes ───────────── */
function ClassSwitch({ value, onChange }) {
  return (
    <div className="seg" role="tablist">
      {CLASSES.map((c) => (
        <button key={c.id} role="tab" aria-selected={value === c.id} className={value === c.id ? 'on' : ''} onClick={() => onChange(c.id)}>
          {value === c.id && <motion.span layoutId="segpill" className="seg-pill" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
          <span className="seg-t">{c.label}</span>
        </button>
      ))}
    </div>
  )
}

function Complexes() {
  const { cls, setCls, book } = useSite()
  return (
    <section className="sec" id="complex">
      <div className="wrap">
        <Reveal className="sec-head">
          <span className="kicker">01 · Мойка</span>
          <h2>Три комплекса —<br />от экспресса до полного</h2>
          <p>Выберите тип машины, цена пересчитается. Цены из прайса центра, обновлено 7 декабря 2026.</p>
        </Reveal>
        <Reveal delay={0.1}><ClassSwitch value={cls} onChange={setCls} /></Reveal>
        <div className="cx-grid">
          {COMPLEXES.map((c, i) => {
            const v = c.prices[cls]
            return (
              <Reveal key={c.id} delay={0.1 + i * 0.1} className={'cx' + (c.hit ? ' hit' : '')}>
                {c.hit && <span className="cx-tag">Популярный</span>}
                <div className="cx-code">{c.code}</div>
                <h3>{c.title}</h3>
                <p>{c.desc}</p>
                <div className="cx-price">
                  {v == null ? <span className="cx-na">Для этого типа авто уточните у администратора</span> : (
                    <>{c.from && <small>от</small>}<Price value={v} /><small>₽</small></>
                  )}
                </div>
                <button className="btn btn-block" onClick={(e) => book(e, { service: c.id })}>Записаться на {c.code}</button>
              </Reveal>
            )
          })}
        </div>
        <Reveal className="loyal">
          <span>%</span>
          <div><b>{BIZ.loyalty}</b><br />Сделали записи удобными: выберите время на сайте или в Telegram, администратор подтвердит.</div>
        </Reveal>
      </div>
    </section>
  )
}

/* ───────────── Services (horizontal pinned) ───────────── */
function ServiceCard({ s, i }) {
  const { book } = useSite()
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--mx', ((e.clientX - r.left) / r.width) * 100 + '%')
    e.currentTarget.style.setProperty('--my', ((e.clientY - r.top) / r.height) * 100 + '%')
  }
  return (
    <article className={'svc' + (s.img ? ' has-img' : '')} onMouseMove={onMove}>
      {s.img && <img src={img(s.img)} alt={s.title} decoding="async" style={s.pos ? { objectPosition: s.pos } : undefined} />}
      <div className="svc-n">{String(i + 1).padStart(2, '0')}</div>
      <div className="svc-b">
        <h3>{s.title}</h3>
        <p>{s.note}</p>
        <div className="svc-f">
          <span className="svc-p">{s.price == null ? 'Цена по запросу' : (s.from ? 'от ' : '') + s.price.toLocaleString('ru-RU') + (s.to ? ' – ' + s.to.toLocaleString('ru-RU') : '') + ' ₽'}</span>
          <button className="icon-btn" aria-label={'Записаться: ' + s.title} onClick={(e) => book(e, { service: s.id })}><Arrow /></button>
        </div>
      </div>
    </article>
  )
}

function Services() {
  return (
    <section className="sec" id="services">
      <div className="wrap">
        <Reveal className="sec-head">
          <span className="kicker">02 · Детейлинг</span>
          <h2>Больше, чем мойка</h2>
          <p>Полировка, плёнка, химчистка и шумоизоляция — в одном месте.</p>
        </Reveal>
        <div className="svc-grid">
          {SHOWCASE.map((s, i) => (
            <Reveal key={s.id} delay={(i % 4) * 0.07} className={'svc-cell' + (i < 2 ? ' big' : '')}>
              <ServiceCard s={s} i={i} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ───────────── Polish reveal: полировальная машинка проходит по кузову ───────────── */
function Polisher({ size = 150 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="96" fill="#f3c43a" />
      <circle cx="100" cy="100" r="96" fill="url(#pp)" />
      <defs>
        <radialGradient id="pp"><stop offset="0" stopColor="#fff6cf" stopOpacity=".5" /><stop offset="1" stopColor="#b8860b" stopOpacity=".5" /></radialGradient>
      </defs>
      {Array.from({ length: 24 }).map((_, i) => (
        <path key={i} d="M100 100 L100 10" stroke="#c99a1d" strokeWidth="2" opacity=".55" transform={`rotate(${i * 15} 100 100)`} />
      ))}
      <circle cx="100" cy="100" r="60" fill="none" stroke="#a87c10" strokeWidth="3" opacity=".6" />
      <circle cx="100" cy="100" r="26" fill="#1b2022" />
      <circle cx="100" cy="100" r="10" fill="#3fe0c5" />
    </svg>
  )
}

function PolishReveal() {
  const ref = useRef(null)
  const vid = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], [60, -60])
  const rot = useTransform(scrollYProgress, [0, 1], [-3, 3])
  useEffect(() => {
    const v = vid.current
    if (!v) return
    const io = new IntersectionObserver(([e]) => { e.isIntersecting ? v.play().catch(() => {}) : v.pause() }, { threshold: 0.2 })
    io.observe(v)
    return () => io.disconnect()
  }, [])
  return (
    <section className="sec real" ref={ref}>
      <div className="wrap real-grid">
        <div>
          <Reveal className="sec-head">
            <span className="kicker">Как это выглядит у нас</span>
            <h2>Полировка<br />вживую</h2>
            <p>Кадры из канала центра: машинка снимает микроцарапины и голограммы, и лак снова становится зеркальным.</p>
          </Reveal>
          <Reveal delay={0.1} className="real-pts">
            <div><b>01</b>Мойка и удаление битума</div>
            <div><b>02</b>Абразивная полировка</div>
            <div><b>03</b>Финиш на блеск</div>
          </Reveal>
          <Reveal delay={0.2}><a className="link" href={BIZ.tgChannel} target="_blank" rel="noreferrer">Больше видео в Telegram-канале <Arrow /></a></Reveal>
        </div>
        <motion.div className="real-v" style={{ y, rotate: rot }}>
          <video ref={vid} src={import.meta.env.BASE_URL + 'video/polish.mp4'} poster={import.meta.env.BASE_URL + 'video/polish.jpg'}
            muted loop playsInline preload="metadata" disablePictureInPicture disableRemotePlayback controlsList="nodownload nofullscreen noremoteplayback" aria-label="Видео: полировка кузова в МойДетейл" />
          <span className="real-badge"><i />Реальное видео</span>
        </motion.div>
      </div>
    </section>
  )
}

/* ───────────── Offer ───────────── */
function Offer() {
  const { book } = useSite()
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], ['-12%', '12%'])
  return (
    <section className="offer" ref={ref}>
      <motion.img style={{ y }} src={img('p4.jpg')} alt="Мастер МойДетейл с полировальной машинкой" loading="lazy" />
      <div className="offer-in">
        <Reveal>
          <span className="kicker">Предложение декабря</span>
          <h2>Полировка<br />на блеск</h2>
          <ul>
            <li>Двухфазная мойка автомобиля</li>
            <li>Удаление битума и металлических вкраплений</li>
            <li>Полировка кузова на блеск</li>
          </ul>
          <div className="offer-p"><b>7 777</b> ₽</div>
          <button className="btn btn-lg" onClick={(e) => book(e, { service: 'polish' })}>Забронировать <Arrow /></button>
        </Reveal>
      </div>
    </section>
  )
}

/* ───────────── Lounge ───────────── */
function Lounge() {
  const perks = [
    ['☕', 'Кофе и чай', 'Угощают зерновым кофе, можно взять с собой'],
    ['🎮', 'Телевизор и приставка', 'Можно скоротать время за игрой или фильмом'],
    ['🧸', 'Зона для детей', 'Удобно приезжать всей семьёй'],
    ['📶', 'Wi‑Fi', 'Бесплатный интернет для клиентов'],
  ]
  return (
    <section className="sec lounge" id="lounge">
      <div className="wrap lounge-grid">
        <div className="lounge-ph">
          <Reveal className="ph ph-a"><img src={img('p1.jpg')} alt="Зона ожидания Detailing Wash: жёлтые диваны и стойка с кофе" loading="lazy" /></Reveal>
          <Reveal className="ph ph-b" delay={0.15}><img src={img('p2.jpg')} alt="Зона отдыха с телевизором и игровой приставкой" loading="lazy" /></Reveal>
        </div>
        <div>
          <Reveal className="sec-head">
            <span className="kicker">03 · Пока вы ждёте</span>
            <h2>Зона ожидания,<br />где не скучно</h2>
            <p>Об этом чаще всего пишут в отзывах: кофе, приветливый персонал и уютный зал, пока машину приводят в порядок.</p>
          </Reveal>
          <div className="perks">
            {perks.map(([e, t, d], i) => (
              <Reveal key={t} delay={i * 0.08} className="perk">
                <span className="perk-i">{e}</span>
                <div><b>{t}</b><p>{d}</p></div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/* ───────────── Reviews ───────────── */
function Reviews() {
  return (
    <section className="sec reviews">
      <div className="wrap rv-top">
        <Reveal className="sec-head">
          <span className="kicker">04 · Отзывы</span>
          <h2>Что пишут клиенты</h2>
        </Reveal>
        <Reveal className="rv-score" delay={0.1}>
          <b><Counter to={4.9} decimals={1} /></b>
          <div><span className="stars">★★★★★</span><br />{BIZ.ratings} оценка · {BIZ.reviews} отзывов в 2ГИС</div>
        </Reveal>
      </div>
      <div className="rv-rail">
        <div className="rv-track">
          {[...REVIEWS, ...REVIEWS].map((r, i) => (
            <figure className="rv" key={i}>
              <span className="stars">★★★★★</span>
              <blockquote>{r.t}</blockquote>
              <figcaption><b>{r.n}</b> · {r.d}</figcaption>
            </figure>
          ))}
        </div>
      </div>
      <div className="wrap"><a className="link" href={BIZ.gis + '/tab/reviews'} target="_blank" rel="noreferrer">Все отзывы в 2ГИС <Arrow /></a></div>
    </section>
  )
}

/* ───────────── Price list ───────────── */
function PriceList() {
  const { cls, book } = useSite()
  const [cat, setCat] = useState(0)
  const [size, setSize] = useState(CLASS_TO_SIZE[cls] || 'S')
  useEffect(() => setSize(CLASS_TO_SIZE[cls] || 'S'), [cls])
  const items = PRICE[cat].items
  const sized = items.some((it) => typeof it.p === 'object')
  return (
    <section className="sec" id="price">
      <div className="wrap">
        <Reveal className="sec-head">
          <span className="kicker">05 · Прайс</span>
          <h2>Полный прайс</h2>
          <p>Цены из карточки центра в 2ГИС, обновлено 7 декабря 2026. Не является публичной офертой: точную стоимость администратор назовёт по вашей машине.</p>
        </Reveal>
        <div className="pl">
          <div className="pl-cats">
            {PRICE.map((c, i) => (
              <button key={c.cat} className={i === cat ? 'on' : ''} onClick={() => setCat(i)}>
                {c.cat}<small>{c.items.length}</small>
              </button>
            ))}
          </div>
          <div className="pl-body">
            {sized && (
              <div className="pl-sizes">
                {SIZES.map((s) => (
                  <button key={s.id} title={s.hint} className={size === s.id ? 'on' : ''} onClick={() => setSize(s.id)}>{s.label}</button>
                ))}
                <span className="pl-hint">{SIZES.find((s) => s.id === size)?.hint}</span>
              </div>
            )}
            <AnimatePresence mode="wait">
              <motion.ul key={cat + size} className="pl-list" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
                {items.map((it) => (
                  <li key={it.id}>
                    <span>{it.t}</span>
                    <i />
                    <b>{fmt(priceFor(it, size))}</b>
                    <button className="pl-add" aria-label={'Записаться: ' + it.t} onClick={(e) => book(e, { service: it.id })}>+</button>
                  </li>
                ))}
              </motion.ul>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ───────────── Telegram mini app ───────────── */
function MyBookings() {
  const [list, setList] = useState(listBookings)
  useEffect(() => {
    const upd = () => setList(listBookings())
    addEventListener('md:bookings', upd); addEventListener('storage', upd); addEventListener('focus', upd)
    return () => { removeEventListener('md:bookings', upd); removeEventListener('storage', upd); removeEventListener('focus', upd) }
  }, [])
  if (!list.length) return null
  return (
    <div className="mybk">
      <div className="mybk-h">Ваши заявки <small>общие для сайта и мини-аппа</small></div>
      {list.slice(0, 3).map((b) => (
        <div className="mybk-i" key={b.id}>
          <div><b>{humanDate(b.date)}, {b.time}</b><br /><span>{b.services.join(', ')}</span></div>
          <span className={'src src-' + b.source}>{b.source === 'app' ? 'Telegram' : 'Сайт'}</span>
          <button aria-label="Убрать" onClick={() => removeBooking(b.id)}>×</button>
        </div>
      ))}
    </div>
  )
}

function AppSection() {
  const { cls } = useSite()
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const rot = useTransform(scrollYProgress, [0, 1], [-8, 6])
  const y = useTransform(scrollYProgress, [0, 1], [80, -60])
  return (
    <section className="sec tg" id="app" ref={ref}>
      <div className="wrap tg-grid">
        <div>
          <Reveal className="sec-head">
            <span className="kicker">06 · Telegram</span>
            <h2>Запись прямо<br />в Telegram</h2>
            <p>Мини-приложение с тем же прайсом и расписанием, что на сайте. Выбранный на сайте тип авто и услуга переходят в Telegram сами, а заявки видны и там, и здесь.</p>
          </Reveal>
          <Reveal className="tg-steps" delay={0.1}>
            <div><b>1</b>Выберите услуги и тип авто</div>
            <div><b>2</b>Отметьте день и время</div>
            <div><b>3</b>Отправьте заявку администратору</div>
          </Reveal>
          <Reveal delay={0.2} className="tg-cta">
            <a className="btn btn-lg" href={miniAppLink(encodePick(null, cls))} target="_blank" rel="noreferrer"><TgIcon /> Открыть мини-апп</a>
            <a className="btn btn-ghost btn-lg" href={BIZ.tgChannel} target="_blank" rel="noreferrer">Канал центра</a>
          </Reveal>
          <MyBookings />
        </div>
        <motion.div className="phone" style={{ rotate: rot, y }}>
          <div className="phone-notch" />
          <iframe title="Мини-апп МойДетейл" src={APP_URL + '?embed=1&s=' + encodePick(null, cls)} loading="lazy" />
        </motion.div>
      </div>
    </section>
  )
}

/* ───────────── Contacts ───────────── */
function Contacts() {
  const { book } = useSite()
  const d = 0.004
  const bbox = [BIZ.lon - d * 1.6, BIZ.lat - d, BIZ.lon + d * 1.6, BIZ.lat + d].join('%2C')
  return (
    <section className="sec contacts" id="contacts">
      <div className="wrap ct-grid">
        <Reveal className="ct-card">
          <span className="kicker">07 · Контакты</span>
          <h2>Приезжайте</h2>
          <dl>
            <dt>Адрес</dt><dd>{BIZ.address}, {BIZ.city}<br /><small>{BIZ.landmark}</small></dd>
            <dt>Режим</dt><dd>{BIZ.hours}</dd>
            <dt>Телефон</dt><dd><a href={BIZ.phoneHref}>{BIZ.phone}</a></dd>
            <dt>Почта</dt><dd><a href={'mailto:' + BIZ.email}>{BIZ.email}</a></dd>
            <dt>Оплата</dt><dd>{BIZ.pay.join(' · ')}</dd>
          </dl>
          <div className="socials">
            <a href={BIZ.wa} target="_blank" rel="noreferrer">WhatsApp</a>
            <a href={BIZ.tg} target="_blank" rel="noreferrer">Telegram</a>
            <a href={BIZ.vk} target="_blank" rel="noreferrer">ВКонтакте</a>
            <a href={BIZ.gis} target="_blank" rel="noreferrer">2ГИС</a>
          </div>
          <div className="ct-cta">
            <button className="btn" onClick={(e) => book(e)}>Записаться</button>
            <a className="btn btn-ghost" href={BIZ.route} target="_blank" rel="noreferrer">Построить маршрут</a>
          </div>
        </Reveal>
        <Reveal className="map" delay={0.1}>
          <iframe title="Карта: МойДетейл, Южная 5в" loading="lazy"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${BIZ.lat}%2C${BIZ.lon}`} />
          <div className="map-pin"><Wheel size={26} /> МойДетейл · Южная, 5в</div>
          <a className="map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© участники OpenStreetMap</a>
        </Reveal>
      </div>
    </section>
  )
}

function Footer() {
  const { go } = useSite()
  return (
    <footer className="ftr">
      <div className="wrap">
        <div className="ftr-big" onClick={() => go('top')}>Мой<span>Детейл</span></div>
        <div className="ftr-row">
          <span>© {new Date().getFullYear()} {BIZ.legal}</span>
          <span>{BIZ.addressFull}</span>
          <span>Цены — по данным 2ГИС от 07.12.2026, не являются офертой</span>
        </div>
      </div>
    </footer>
  )
}

function MobileBar() {
  const { book } = useSite()
  return (
    <div className="mbar">
      <a href={BIZ.phoneHref} className="mbar-call" aria-label="Позвонить"><PhoneIcon /></a>
      <a href={miniAppLink()} className="mbar-tg" target="_blank" rel="noreferrer" aria-label="Telegram"><TgIcon /></a>
      <button className="btn" onClick={(e) => book(e)}>Записаться</button>
    </div>
  )
}

/* ───────────── App ───────────── */
function Site() {
  useLenis()
  const [intro, setIntro] = useState(false)
  const [wipe, setWipe] = useState(null)
  const [modal, setModal] = useState(null)
  const [cls, setClsState] = useState(getClass)
  const setCls = (c) => { setClsState(c); storeClass(c) }

  useEffect(() => { const t = setTimeout(() => setIntro(true), 1700); return () => clearTimeout(t) }, [])
  useEffect(() => { if (!wipe) return; const t = setTimeout(jump, 560); return () => clearTimeout(t) }, [wipe])
  useEffect(() => { document.documentElement.classList.toggle('lock', !intro || !!modal); lenis && (modal || !intro ? lenis.stop() : lenis.start()) }, [intro, modal])

  const go = useCallback((id) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return document.getElementById(id)?.scrollIntoView()
    setWipe(id)
  }, [])
  const jump = () => {
    const el = document.getElementById(wipe)
    if (!el) return
    const top = el.getBoundingClientRect().top + scrollY - (wipe === 'top' ? 0 : 70)
    lenis ? lenis.scrollTo(top, { immediate: true, force: true }) : scrollTo(0, top)
  }
  const book = useCallback((e, preset = {}) => {
    const x = e?.clientX ?? innerWidth / 2
    const y = e?.clientY ?? innerHeight / 2
    setModal({ x, y, ...preset })
  }, [])

  return (
    <Ctx.Provider value={{ go, book, cls, setCls }}>
      <Intro done={intro} />
      <WheelWipe run={!!wipe} onDone={() => setWipe(null)} />
      <Header />
      <main>
        <Hero />
        <Marquee />
        <Complexes />
        <Services />
        <FilmScene src={img('p5.jpg')} />
        <PolishReveal />
        <Offer />
        <Lounge />
        <Reviews />
        <PriceList />
        <AppSection />
        <Contacts />
      </main>
      <Footer />
      <MobileBar />
      <AnimatePresence>{modal && <BookingModal key="m" origin={modal} cls={cls} setCls={setCls} onClose={() => setModal(null)} />}</AnimatePresence>
    </Ctx.Provider>
  )
}

createRoot(document.getElementById('root')).render(<StrictMode><Site /></StrictMode>)
