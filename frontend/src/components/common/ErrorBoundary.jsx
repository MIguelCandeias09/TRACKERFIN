import { Component } from 'react'

class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary] Caught error:', error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
          <div className="bg-white rounded-xl shadow-lg p-8 max-w-lg w-full border border-red-100">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                <span className="text-red-500 text-xl">⚠</span>
              </div>
              <h2 className="text-lg font-bold text-gray-900">Erro na aplicação</h2>
            </div>
            <p className="text-sm text-gray-600 mb-4">
              Ocorreu um erro inesperado. Tenta voltar ao início.
            </p>
            {/* Stack trace só em desenvolvimento — não expor estrutura interna em produção */}
            {import.meta.env.DEV && (
              <pre className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-700 overflow-auto max-h-48 whitespace-pre-wrap">
                {this.state.error?.message}
                {'\n\n'}
                {this.state.error?.stack?.split('\n').slice(0, 8).join('\n')}
              </pre>
            )}
            <button
              onClick={() => window.location.href = '/'}
              className="mt-4 w-full py-2 bg-cyan-500 text-white rounded-lg text-sm font-medium hover:bg-cyan-600 transition-colors"
            >
              Voltar ao início
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary
