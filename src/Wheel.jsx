// Колесо: шина + диск со спицами. Используется в интро, в переходах и как декор.
export default function Wheel({ size = 160, className = '', style }) {
  const spokes = Array.from({ length: 10 })
  return (
    <svg className={className} style={style} width={size} height={size} viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <radialGradient id="tyre" cx="50%" cy="50%" r="50%">
          <stop offset="78%" stopColor="#15191b" />
          <stop offset="92%" stopColor="#0a0c0d" />
          <stop offset="100%" stopColor="#1d2225" />
        </radialGradient>
        <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e9f3f1" />
          <stop offset="45%" stopColor="#8a9a98" />
          <stop offset="100%" stopColor="#dfe9e7" />
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="98" fill="url(#tyre)" />
      {Array.from({ length: 36 }).map((_, i) => (
        <rect key={i} x="98" y="3" width="4" height="9" rx="1.5" fill="#262c2f" transform={`rotate(${i * 10} 100 100)`} />
      ))}
      <circle cx="100" cy="100" r="70" fill="#0d1011" stroke="url(#rim)" strokeWidth="5" />
      {spokes.map((_, i) => (
        <path
          key={i}
          d="M100 100 L95 36 Q100 32 105 36 Z"
          fill="url(#rim)"
          opacity="0.95"
          transform={`rotate(${i * 36} 100 100)`}
        />
      ))}
      <circle cx="100" cy="100" r="62" fill="none" stroke="#3fe0c5" strokeWidth="1.5" opacity="0.55" />
      <circle cx="100" cy="100" r="18" fill="#101415" stroke="url(#rim)" strokeWidth="4" />
      {Array.from({ length: 5 }).map((_, i) => (
        <circle key={i} cx="100" cy="88" r="2.6" fill="#c9d6d4" transform={`rotate(${i * 72} 100 100)`} />
      ))}
      <circle cx="100" cy="100" r="6" fill="#3fe0c5" />
    </svg>
  )
}
