import { Link } from 'react-router-dom'
import { FiMapPin, FiShield, FiActivity, FiBell, FiRadio, FiWifi, FiSmartphone, FiArrowRight } from 'react-icons/fi'

const FEATURES = [
  {
    icon: FiMapPin,
    title: 'GPS em Tempo Real',
    description: 'Acompanha a tua posição no mar com precisão via LoRa e GPS integrados na quilha.',
  },
  {
    icon: FiShield,
    title: 'Zonas de Perigo',
    description: 'Zonas geofenced ao longo da costa — alerta imediato quando um surfista entra numa área de risco.',
  },
  {
    icon: FiActivity,
    title: 'Métricas de Performance',
    description: 'Velocidade máxima, distância percorrida e ondas apanhadas em cada sessão.',
  },
  {
    icon: FiBell,
    title: 'Alertas Inteligentes',
    description: 'Notificações instantâneas para ti, para os nadadores salvadores e para o teu contacto de emergência.',
  },
]

const STEPS = [
  {
    icon: FiRadio,
    step: '01',
    title: 'A quilha transmite',
    description: 'GPS + ESP32 com LoRa embutidos na quilha enviam a tua posição em contínuo, sem precisares de telemóvel na água.',
  },
  {
    icon: FiWifi,
    step: '02',
    title: 'O recetor na praia capta',
    description: 'Um recetor LoRa na praia recebe as coordenadas a quilómetros de distância e reencaminha-as para a plataforma.',
  },
  {
    icon: FiSmartphone,
    step: '03',
    title: 'A app vigia por ti',
    description: 'Geofencing verifica cada ponto: se entrares numa zona de perigo, os alertas disparam em segundos.',
  },
]

// ---------------------------------------------------------------------------
// Quilha 3D — stack de camadas SVG em preserve-3d a girar (sem libs externas)
// ---------------------------------------------------------------------------
const FIN_PATH = 'M14 188 C8 120 26 44 118 6 C96 60 92 124 110 188 Z'
const LAYERS = 18

function Fin3D() {
  return (
    <div className="fin3d-scene relative w-[280px] h-[300px] sm:w-[340px] sm:h-[360px] mx-auto">
      {/* Anéis de sonar atrás */}
      <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="sonar-ring w-64 h-64 sm:w-80 sm:h-80"
            style={{ animationDelay: `${i * 1.3}s` }}
          />
        ))}
      </div>

      <div className="animate-float absolute inset-0">
        <div className="fin3d w-full h-full">
          {Array.from({ length: LAYERS }).map((_, i) => {
            const z = (i - (LAYERS - 1) / 2) * 2.2
            const isFace = i === 0 || i === LAYERS - 1
            // Camadas interiores mais escuras dão a ilusão de espessura/extrusão
            const fill = isFace ? 'url(#finGrad)' : `rgba(2, 60, 82, ${0.85 - Math.abs(z) * 0.01})`
            return (
              <svg
                key={i}
                className="fin3d-layer"
                viewBox="0 0 130 195"
                style={{ transform: `translateZ(${z}px)` }}
                aria-hidden="true"
              >
                {i === LAYERS - 1 && (
                  <defs>
                    <linearGradient id="finGrad" x1="0%" y1="100%" x2="85%" y2="0%">
                      <stop offset="0%" stopColor="#0e7490" />
                      <stop offset="45%" stopColor="#00b4d8" />
                      <stop offset="100%" stopColor="#67e8f9" />
                    </linearGradient>
                  </defs>
                )}
                <path d={FIN_PATH} fill={fill} />
                {isFace && (
                  <path
                    d={FIN_PATH}
                    fill="none"
                    stroke="rgba(165, 243, 252, 0.5)"
                    strokeWidth="1.5"
                  />
                )}
              </svg>
            )
          })}
        </div>
      </div>

      {/* Sombra aquática */}
      <div
        className="fin3d-shadow absolute -bottom-2 left-1/2 -translate-x-1/2 w-44 h-7 rounded-[50%] bg-cyan-400/30 blur-xl"
        aria-hidden="true"
      />
    </div>
  )
}

function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#050d1a]">
      {/* ───────────────── Navbar ───────────────── */}
      <nav className="absolute top-0 inset-x-0 z-20 px-6 py-5">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center" aria-label="TrackerFin — Início">
            <img src="/logo-wordmark.png" alt="TrackerFin" className="h-8 sm:h-9 w-auto" />
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/login"
              className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors"
            >
              Entrar
            </Link>
            <Link
              to="/register"
              className="px-4 sm:px-5 py-2 text-sm font-semibold bg-cyan-500 text-white rounded-full hover:bg-cyan-400 hover:shadow-[0_0_24px_rgba(0,180,216,0.45)] transition-all"
            >
              Registar
            </Link>
          </div>
        </div>
      </nav>

      {/* ───────────────── Hero ───────────────── */}
      <section className="ocean-hero grain pt-32 pb-0 px-6">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-10 lg:gap-6 items-center pb-8">
          {/* Texto */}
          <div className="text-center lg:text-left relative z-10">
            <div className="animate-heroRise inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-cyan-400/30 bg-cyan-400/10 text-cyan-300 text-xs font-semibold mb-6">
              <span className="live-dot w-1.5 h-1.5 rounded-full bg-cyan-300" />
              Monitorização em tempo real · Costa da Caparica
            </div>

            <h1 className="animate-heroRise delay-1 font-display text-4xl sm:text-5xl lg:text-6xl font-black text-white leading-[1.05] mb-6">
              A quilha que
              <br />
              <span className="text-ocean-gradient">olha por ti</span>
              <span className="text-cyan-400">.</span>
            </h1>

            <p className="animate-heroRise delay-2 text-base sm:text-lg text-slate-300/90 mb-9 max-w-xl mx-auto lg:mx-0 leading-relaxed">
              GPS e LoRa embutidos na tua quilha de surf. Performance medida onda a onda,
              alertas automáticos para nadadores salvadores e contactos de emergência —
              mesmo sem telemóvel na água.
            </p>

            <div className="animate-heroRise delay-3 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4">
              <Link
                to="/register"
                className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-cyan-500 text-white font-semibold rounded-full hover:bg-cyan-400 hover:shadow-[0_0_32px_rgba(0,180,216,0.5)] transition-all"
              >
                Começar Agora
                <FiArrowRight className="transition-transform group-hover:translate-x-1" size={17} />
              </Link>
              <Link
                to="/login"
                className="w-full sm:w-auto px-8 py-3.5 border border-slate-600 text-slate-200 font-semibold rounded-full hover:border-cyan-400/60 hover:text-white transition-colors text-center"
              >
                Já tenho conta
              </Link>
            </div>

            {/* Mini-stats */}
            <div className="animate-heroRise delay-4 mt-12 grid grid-cols-3 gap-4 max-w-md mx-auto lg:mx-0">
              {[
                { value: '+2 km', label: 'alcance LoRa' },
                { value: '< 5 s', label: 'latência de alerta' },
                { value: '0', label: 'telemóveis na água' },
              ].map(({ value, label }) => (
                <div key={label} className="text-center lg:text-left border-l border-cyan-400/20 pl-4 first:border-l-0 first:pl-0 lg:first:border-l lg:first:pl-4">
                  <p className="font-display text-2xl font-bold text-white">{value}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Quilha 3D */}
          <div className="animate-heroRise delay-2 relative z-10 py-6 lg:py-12">
            <Fin3D />
          </div>
        </div>

        {/* Onda divisória */}
        <div className="relative -mx-6" aria-hidden="true">
          <svg viewBox="0 0 1440 110" className="w-full block" preserveAspectRatio="none">
            <path
              d="M0,60 C240,110 480,10 720,40 C960,70 1200,20 1440,55 L1440,110 L0,110 Z"
              fill="#f8fafc"
            />
          </svg>
        </div>
      </section>

      {/* ───────────────── Como funciona ───────────────── */}
      <section className="py-16 sm:py-24 px-6 bg-[#f8fafc]">
        <div className="max-w-6xl mx-auto">
          <p className="text-center text-cyan-600 text-sm font-bold uppercase tracking-[0.2em] mb-3">
            Como funciona
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-gray-900 text-center mb-14">
            Da onda ao alerta em três passos
          </h2>

          <div className="grid md:grid-cols-3 gap-6 relative">
            {/* linha de ligação entre passos (desktop) */}
            <div className="hidden md:block absolute top-12 left-[18%] right-[18%] border-t-2 border-dashed border-cyan-200" aria-hidden="true" />
            {STEPS.map(({ icon: Icon, step, title, description }) => (
              <div key={step} className="relative text-center px-4">
                <div className="relative w-24 h-24 mx-auto mb-5 bg-white rounded-2xl border border-cyan-100 shadow-[0_8px_30px_-12px_rgba(0,180,216,0.35)] flex items-center justify-center">
                  <Icon size={32} className="text-cyan-500" />
                  <span className="absolute -top-2.5 -right-2.5 w-8 h-8 bg-[#0a1628] text-cyan-300 text-xs font-bold rounded-full flex items-center justify-center font-mono">
                    {step}
                  </span>
                </div>
                <h3 className="font-display font-bold text-gray-900 text-lg mb-2">{title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────────── Features ───────────────── */}
      <section className="py-16 sm:py-24 px-6 bg-white">
        <div className="max-w-6xl mx-auto">
          <p className="text-center text-cyan-600 text-sm font-bold uppercase tracking-[0.2em] mb-3">
            Funcionalidades
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-gray-900 text-center mb-4">
            Tudo o que precisas para surfar em segurança
          </h2>
          <p className="text-gray-500 text-center mb-14 max-w-xl mx-auto">
            A tecnologia TrackerFin combina GPS, LoRa e geofencing para te proteger no mar.
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="feature-card p-6 rounded-2xl border border-gray-100 bg-white"
              >
                <div className="w-12 h-12 bg-gradient-to-br from-cyan-400 to-cyan-600 text-white rounded-xl flex items-center justify-center mb-4 shadow-[0_6px_16px_-6px_rgba(0,180,216,0.5)]">
                  <Icon size={22} />
                </div>
                <h3 className="font-display font-bold text-gray-900 mb-2">{title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────────── CTA ───────────────── */}
      <section className="ocean-hero grain py-20 sm:py-24 px-6">
        <div className="max-w-2xl mx-auto text-center relative z-10">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mb-4">
            Pronto para surfar com
            <span className="text-ocean-gradient"> mais segurança</span>?
          </h2>
          <p className="text-slate-300/90 mb-9">
            Regista-te gratuitamente e começa a monitorizar as tuas sessões hoje.
          </p>
          <Link
            to="/register"
            className="group inline-flex items-center gap-2 px-9 py-3.5 bg-cyan-500 text-white font-semibold rounded-full hover:bg-cyan-400 hover:shadow-[0_0_32px_rgba(0,180,216,0.5)] transition-all"
          >
            Criar Conta Grátis
            <FiArrowRight className="transition-transform group-hover:translate-x-1" size={17} />
          </Link>
        </div>
      </section>

      {/* ───────────────── Footer ───────────────── */}
      <footer className="bg-[#050d1a] border-t border-white/5 py-8 px-6 mt-auto">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <Link to="/" aria-label="TrackerFin — Início">
            <img src="/logo-wordmark.png" alt="TrackerFin" className="h-6 w-auto opacity-90" />
          </Link>
          <p className="text-slate-500 text-sm">
            &copy; {new Date().getFullYear()} TrackerFin. Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </div>
  )
}

export default LandingPage
