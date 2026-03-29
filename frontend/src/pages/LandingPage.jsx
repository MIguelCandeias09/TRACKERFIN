import { Link } from 'react-router-dom'
import { FiMapPin, FiShield, FiActivity, FiBell } from 'react-icons/fi'

const FEATURES = [
  {
    icon: FiMapPin,
    title: 'GPS em Tempo Real',
    description: 'Acompanha a tua posição no mar com precisão via LoRa e GPS integrados na quilha.',
  },
  {
    icon: FiShield,
    title: 'Zonas Seguras',
    description: 'Define zonas de segurança e recebe alertas automáticos quando saíres dos limites.',
  },
  {
    icon: FiActivity,
    title: 'Métricas de Performance',
    description: 'Velocidade máxima, distância percorrida e ondas apanhadas em cada sessão.',
  },
  {
    icon: FiBell,
    title: 'Alertas Inteligentes',
    description: 'Notificações instantâneas para ti e para os nadadores salvadores na praia.',
  },
]

function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Navbar */}
      <nav className="bg-[#0a1628] px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <img src="/logo.png" alt="TrackerFin" className="w-10 h-10 object-contain logo-white" />
            <span className="text-white font-bold text-lg">TrackerFin</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors"
            >
              Entrar
            </Link>
            <Link
              to="/register"
              className="px-4 py-2 text-sm font-medium bg-cyan-500 text-white rounded-lg hover:bg-cyan-600 transition-colors"
            >
              Registar
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="hero-gradient py-20 sm:py-28 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-3xl sm:text-5xl font-bold text-white mb-6 leading-tight">
            Surf smarter.{' '}
            <span className="text-gradient">Surf safer.</span>
          </h1>
          <p className="text-lg sm:text-xl text-slate-300 mb-10 max-w-2xl mx-auto">
            A quilha inteligente que monitoriza a tua sessão em tempo real, define zonas seguras
            e envia alertas automáticos quando precisas.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/register"
              className="w-full sm:w-auto px-8 py-3 bg-cyan-500 text-white font-semibold rounded-lg hover:bg-cyan-600 transition-colors text-center"
            >
              Começar Agora
            </Link>
            <Link
              to="/login"
              className="w-full sm:w-auto px-8 py-3 border border-slate-500 text-slate-300 font-semibold rounded-lg hover:border-white hover:text-white transition-colors text-center"
            >
              Já tenho conta
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-16 sm:py-20 px-6 bg-white">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 text-center mb-4">
            Tudo o que precisas para surfar em segurança
          </h2>
          <p className="text-gray-500 text-center mb-12 max-w-xl mx-auto">
            A tecnologia TrackerFin combina GPS, LoRa e geofencing para te proteger no mar.
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="p-6 rounded-xl border border-gray-100 hover:shadow-md transition-shadow"
              >
                <div className="w-12 h-12 bg-cyan-50 text-cyan-500 rounded-lg flex items-center justify-center mb-4">
                  <Icon size={24} />
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">{title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 px-6 bg-[#f8fafc]">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-4">
            Pronto para surfar com mais segurança?
          </h2>
          <p className="text-gray-500 mb-8">
            Regista-te gratuitamente e começa a monitorizar as tuas sessões hoje.
          </p>
          <Link
            to="/register"
            className="inline-block px-8 py-3 bg-cyan-500 text-white font-semibold rounded-lg hover:bg-cyan-600 transition-colors"
          >
            Criar Conta Grátis
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#0a1628] py-8 px-6 mt-auto">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <img src="/logo.png" alt="TrackerFin" className="w-6 h-6 object-contain logo-white" />
            <span className="text-white font-semibold text-sm">TrackerFin</span>
          </div>
          <p className="text-slate-400 text-sm">
            &copy; {new Date().getFullYear()} TrackerFin. Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </div>
  )
}

export default LandingPage
