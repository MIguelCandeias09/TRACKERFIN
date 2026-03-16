# TrackerFin Frontend - Quick Start

## 🚀 Instalação e Setup

### 1. Instalar Dependências

```bash
cd frontend
npm install
```

### 2. Configurar Variáveis de Ambiente

```bash
cp .env.example .env
```

Editar `.env`:
```env
VITE_API_URL=http://localhost:3000/api
VITE_MAPBOX_TOKEN=pk.seu_token_aqui
VITE_ENV=development
```

**Para obter Mapbox Token:**
1. Ir a https://account.mapbox.com/
2. Criar conta (é grátis)
3. Copiar "Default public token"
4. Colar em `.env`

### 3. Rodar o Servidor

```bash
npm run dev
```

Acessar em: http://localhost:5173

---

## 📁 Estrutura de Componentes

```
src/
├── components/
│   ├── common/          # Componentes básicos (Header, Sidebar, etc)
│   ├── features/        # Componentes específicos de features
│   │   ├── Dashboard/
│   │   ├── Maps/
│   │   └── ...
│   └── layouts/         # Layouts (MainLayout, AuthLayout)
│
├── pages/               # Páginas principais (Dashboard, Sessions, etc)
├── services/            # Chamadas de API
├── hooks/               # Custom React hooks
├── utils/               # Funções auxiliares
└── styles/              # CSS global
```

---

## 🎨 Componentes Disponíveis

### Common Components
- **Header** - Barra superior com notificações e perfil
- **Sidebar** - Menu lateral com navegação
- **LoadingSpinner** - Componente de carregamento
- **Alert** - Alertas (info, success, warning, error)
- **Badge** - Badges para status
- **Modal** - Modal genérico

### Feature Components
- **MapContainer** - Mapa Mapbox com controles
- **StatsCard** - Card de estatísticas
- **SessionsList** - Lista de sessões

---

## 🔧 Comandos Úteis

```bash
# Desenvolvimento
npm run dev              # Rodar dev server

# Build
npm run build            # Build para produção
npm run preview          # Testar build local

# Code Quality
npm run lint             # Verificar código
npm run lint:fix         # Corrigir problemas
npm run format           # Formatar com Prettier
```

---

## 🗺️ Rotas Disponíveis

| URL | Página | Descrição |
|-----|--------|-----------|
| `/` | Dashboard | Página principal com mapa |
| `/sessions` | Sessões | Histórico de sessões |
| `/sessions/:id` | Detalhe Sessão | Análise de uma sessão |
| `/zones` | Zonas Seguras | Gerenciamento de zonas |
| `/profile` | Perfil | Informações do utilizador |
| `/login` | Login | Autenticação |

---

## 📝 Próximos Passos

1. **Conectar Backend** - Implementar chamadas de API reais
2. **Autenticação** - Login funcional com JWT
3. **Real-time Updates** - Socket.io para tracking de sessão
4. **Notificações** - Sistema de alertas
5. **Mapbox Avançado** - Camadas personalizadas e geofencing

---

## 🎨 Design System

### Cores
- Primary: `#0a1628` (Azul escuro)
- Accent: `#00b4d8` (Cyan)
- Neutral: Escala de cinzas

### Tipografia
- Font: Inter, Roboto, sans-serif
- Tamanhos: 12px → 36px

### Spacing
- xs: 4px, sm: 8px, md: 16px, lg: 24px, xl: 32px

---

## 🐛 Troubleshooting

### Mapbox não aparece
- Verificar VITE_MAPBOX_TOKEN em `.env`
- Abrir DevTools → Console para erros

### Componentes não carregam
- Verificar caminhos de import (case-sensitive)
- Limpar `node_modules` e reinstalar: `rm -rf node_modules && npm install`

### API retorna erro 401
- Token expirado ou inválido
- Fazer login novamente em `/login`

---

## 📞 Suporte

Qualquer dúvida sobre frontend, contactar!
