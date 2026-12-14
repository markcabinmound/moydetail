import { useEffect, useRef } from 'react'
import { useScroll, useMotionValueEvent } from 'motion/react'

// WebGL-сцена: по скроллу на кузов «натягивается» хамелеон-плёнка с интерференционным переливом,
// а за курсором (или пальцем) по лаку бежит блик, как при проверке полировки фонарём.
const VERT = `attribute vec2 p; varying vec2 v; void main(){ v = p*.5+.5; v.y = 1.-v.y; gl_Position = vec4(p,0.,1.); }`
const FRAG = `precision highp float;
varying vec2 v;
uniform sampler2D t; uniform vec2 res, ires, m; uniform float prog, time;
vec3 irid(float x){ return .5+.5*cos(6.2831*(vec3(0.,.33,.67)+x)); }
void main(){
  float ra = res.x/res.y, ia = ires.x/ires.y;
  vec2 uv = v;
  if (ra > ia) { uv.y = (uv.y-.5)*ia/ra+.5; } else { uv.x = (uv.x-.5)*ra/ia+.5; }
  uv.y = uv.y*.92 + .05;
  vec3 c = texture2D(t, uv).rgb;
  float l = dot(c, vec3(.299,.587,.114));
  // волна плёнки: изогнутый фронт, слегка колышется
  float edge = prog*1.5 - .25 + .06*sin(v.y*5.5 + time*1.2) + .04*sin(v.y*13. - time*.7);
  float inside = smoothstep(edge+.015, edge-.015, v.x);
  // «до»: матовый, тусклый лак
  vec3 dull = mix(vec3(l), c, .35) * .62;
  // «после»: плёнка-хамелеон + глянец
  float k = l*1.6 + v.x*.55 + v.y*.35 + time*.04 + m.x*.35;
  vec2 q = (uv - vec2(.47,.64)) / vec2(.44,.30);
  float car = smoothstep(1.05, .7, length(q));
  vec3 film = c*.55 + irid(k) * (.08 + min(pow(l, 1.2), .55)*1.05);
  film = mix(c*1.08, film, car);
  float d = distance(v*vec2(ra,1.), m*vec2(ra,1.));
  float spec = exp(-d*d*14.) * (.18 + l*1.2) * (.35 + car*.65);
  film += spec * mix(vec3(1.), irid(k+.2), .35);
  vec3 col = mix(dull, film, inside);
  // светящийся край плёнки
  float g = exp(-abs(v.x-edge)*90.) * (1.-step(1.2, prog*1.5));
  col += g * vec3(.25,.9,.8) * .9;
  // виньетка
  col *= 1. - .35*pow(distance(v, vec2(.5)), 2.2);
  gl_FragColor = vec4(col, 1.);
}`

export default function FilmScene({ src, hero = false, delay = 2.4 }) {
  const sec = useRef(null)
  const cv = useRef(null)
  const st = useRef({ prog: 0, mx: 0.7, my: 0.35, tx: 0.7, ty: 0.35, touched: false })
  const { scrollYProgress } = useScroll({ target: sec, offset: ['start start', 'end end'] })
  useMotionValueEvent(scrollYProgress, 'change', (p) => { if (hero) return; st.current.prog = Math.min(1, Math.max(0, (p - 0.05) / 0.8)) })

  useEffect(() => {
    const c = cv.current
    const gl = c.getContext('webgl', { antialias: false, premultipliedAlpha: false })
    if (!gl) { c.parentElement.classList.add('nogl'); return }
    const sh = (type, s) => { const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); return o }
    const pr = gl.createProgram()
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr)
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const U = (n) => gl.getUniformLocation(pr, n)
    const tex = gl.createTexture()
    let ready = false, iw = 1, ih = 1
    const im = new Image()
    im.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      iw = im.naturalWidth; ih = im.naturalHeight; ready = true
    }
    im.src = src
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      c.width = c.clientWidth * dpr; c.height = c.clientHeight * dpr
      gl.viewport(0, 0, c.width, c.height)
    }
    size(); addEventListener('resize', size)
    let raf, visible = false
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    io.observe(c)
    const t0 = performance.now()
    const loop = () => {
      raf = requestAnimationFrame(loop)
      if (!visible || !ready) return
      const s = st.current, t = (performance.now() - t0) / 1000
      if (hero) s.prog = Math.min(1, Math.max(0, (t - delay) / 2.4))
      if (!s.touched) { s.tx = 0.5 + 0.32 * Math.sin(t * 0.6); s.ty = 0.4 + 0.12 * Math.cos(t * 0.9) }
      s.mx += (s.tx - s.mx) * 0.08; s.my += (s.ty - s.my) * 0.08
      gl.uniform2f(U('res'), c.width, c.height); gl.uniform2f(U('ires'), iw, ih)
      gl.uniform2f(U('m'), s.mx, s.my); gl.uniform1f(U('prog'), s.prog); gl.uniform1f(U('time'), t)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    loop()
    const move = (x, y) => { const r = c.getBoundingClientRect(); st.current.tx = (x - r.left) / r.width; st.current.ty = (y - r.top) / r.height; st.current.touched = true }
    const mm = (e) => move(e.clientX, e.clientY)
    const tm = (e) => e.touches[0] && move(e.touches[0].clientX, e.touches[0].clientY)
    const leave = () => { st.current.touched = false }
    c.addEventListener('mousemove', mm); c.addEventListener('touchmove', tm, { passive: true }); c.addEventListener('mouseleave', leave)
    return () => { cancelAnimationFrame(raf); io.disconnect(); removeEventListener('resize', size); c.removeEventListener('mousemove', mm); c.removeEventListener('touchmove', tm); c.removeEventListener('mouseleave', leave) }
  }, [src])

  if (hero) return (
    <div className="hero-film" ref={sec}>
      <canvas ref={cv} className="film-cv" />
      <div className="hero-film-hint">Проведите по машине — блик по лаку</div>
    </div>
  )
  return (
    <section className="film" ref={sec}>
      <div className="film-sticky">
        <canvas ref={cv} className="film-cv" />
        <img className="film-fallback" src={src} alt="Автомобиль в боксе МойДетейл" />
        <div className="film-ui wrap">
          <span className="kicker">Оклейка и полировка</span>
          <h2>Листайте —<br />и кузов оживёт</h2>
          <p>Визуализация: плёнка-хамелеон ложится на кузов, а блик бежит за курсором, как при проверке лака фонарём.</p>
        </div>
        <div className="film-hint">Ведите мышью или пальцем по машине</div>
      </div>
    </section>
  )
}
