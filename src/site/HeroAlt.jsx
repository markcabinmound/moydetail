import { useRef } from 'react'
import { motion, useScroll, useTransform } from 'motion/react'
import Wheel from '../Wheel.jsx'
import { BIZ } from '../data.js'

const ease = [0.22, 1, 0.36, 1]
const img = (f) => import.meta.env.BASE_URL + 'img/' + f

// Вариант 2: «Колесо». Типографика + большое векторное колесо, которое крутится и катится при скролле.
export function HeroWheel({ book, tgLink, Arrow, TgIcon }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const rot = useTransform(scrollYProgress, [0, 1], [0, 540])
  const x = useTransform(scrollYProgress, [0, 1], ['0vw', '-40vw'])
  return (
    <section className="hw" id="top" ref={ref}>
      <div className="hw-lines" />
      <motion.div className="hw-wheel" style={{ rotate: rot, x }} initial={{ x: '60vw', rotate: 400, opacity: 0 }} animate={{ x: '0vw', rotate: 0, opacity: 1 }} transition={{ delay: 1.6, duration: 1.6, ease }}>
        <Wheel size={900} />
      </motion.div>
      <div className="hw-in">
        <motion.div className="hero-badge" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.9 }}><span className="dot" /> {BIZ.award}</motion.div>
        <h1 className="hw-h" aria-label="МойДетейл — детейлинг-центр в Нижнекамске">
          <span className="wmask"><motion.span className="w" initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ delay: 1.7, duration: 0.9, ease }}>Мой</motion.span></span><br />
          <span className="wmask"><motion.span className="w shine" initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ delay: 1.8, duration: 0.9, ease }}>Детейл</motion.span></span>
        </h1>
        <motion.p className="hw-p" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.2 }}>
          {BIZ.slogan} Детейлинг-центр в Нижнекамске: мойка, полировка, бронеплёнка, химчистка, шумоизоляция.
        </motion.p>
        <motion.div className="hero-cta" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.35 }}>
          <button className="btn btn-lg" onClick={(e) => book(e)}>Записаться онлайн <Arrow /></button>
          <a className="btn btn-ghost btn-lg" href={tgLink} target="_blank" rel="noreferrer"><TgIcon /> Запись в Telegram</a>
        </motion.div>
        <motion.div className="hw-meta" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.5 }}>
          <span><b>4,9</b> ★ 2ГИС</span><span><b>08–22</b> ежедневно</span><span><b>Южная, 5в</b></span>
        </motion.div>
      </div>
    </section>
  )
}

// Вариант 3: «Открытие кадра». Крупный текст, в центре маленькое окно, которое при скролле раскрывается в полный экран.
export function HeroReveal({ book, tgLink, Arrow, TgIcon }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const inset = useTransform(scrollYProgress, [0, 0.75], [30, 0])
  const radius = useTransform(scrollYProgress, [0, 0.75], [32, 0])
  const clip = useTransform([inset, radius], ([i, r]) => `inset(${i}% ${i * 1.1}% ${i}% ${i * 1.1}% round ${r}px)`)
  const imgScale = useTransform(scrollYProgress, [0, 0.75], [1.25, 1])
  const textOp = useTransform(scrollYProgress, [0, 0.35], [1, 0])
  const textY = useTransform(scrollYProgress, [0, 0.35], ['0%', '-30%'])
  const capOp = useTransform(scrollYProgress, [0.55, 0.8], [0, 1])
  return (
    <section className="hr" id="top" ref={ref}>
      <div className="hr-sticky">
        <motion.div className="hr-frame" style={{ clipPath: clip }} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.6, duration: 1.1, ease }}>
          <motion.img style={{ scale: imgScale }} src={img('p5.jpg')} alt="Чёрный BMW X7 в боксе МойДетейл" fetchPriority="high" />
          <motion.div className="hr-cap" style={{ opacity: capOp }}>
            <h2>{BIZ.slogan}</h2>
            <div className="hero-cta">
              <button className="btn btn-lg" onClick={(e) => book(e)}>Записаться онлайн <Arrow /></button>
              <a className="btn btn-ghost btn-lg" href={tgLink} target="_blank" rel="noreferrer"><TgIcon /> Telegram</a>
            </div>
          </motion.div>
        </motion.div>
        <motion.div className="hr-text" style={{ opacity: textOp, y: textY }}>
          <motion.div className="hr-top" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.8, duration: 0.9, ease }}>
            <span className="hr-big">Мой</span><span className="hr-big acc">Детейл</span>
          </motion.div>
          <motion.div className="hr-bottom" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.2 }}>
            <span>Детейлинг-центр · Нижнекамск</span>
            <span>★ 4,9 · {BIZ.award}</span>
            <span className="hr-scroll">Листайте ↓</span>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}

export function HeroSwitch({ v }) {
  if (!['localhost', '127.0.0.1'].includes(location.hostname) && !new URLSearchParams(location.search).has('pick')) return null
  const set = (n) => { const u = new URL(location.href); u.searchParams.set('hero', n); location.href = u.toString() }
  return (
    <div className="hswitch">
      <span>Обложка:</span>
      {[['1', 'Рамка'], ['2', 'Колесо'], ['3', 'Раскрытие']].map(([n, t]) => (
        <button key={n} className={v === n ? 'on' : ''} onClick={() => set(n)}>{n}. {t}</button>
      ))}
    </div>
  )
}
