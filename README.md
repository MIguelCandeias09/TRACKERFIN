# TrackerFin - Quilha Inteligente para Surf

**Sistema integrado de monitorização em tempo real para segurança e performance no surf.**

![Release](https://img.shields.io/badge/version-0.1.0-beta)
![License](https://img.shields.io/badge/license-MIT-green)

---

## 📋 Índice

- [Sobre](#sobre)
- [Funcionalidades](#funcionalidades)
- [Tech Stack](#tech-stack)
- [Estrutura do Projeto](#estrutura-do-projeto)
- [Getting Started](#getting-started)
- [Documentação](#documentação)

---

## 📱 Sobre

TrackerFin é uma solução inovadora que integra GPS, sensores de desempenho e um sistema de alerta de segurança numa quilha inteligente para pranchas de surf. A plataforma web permite aos utilizadores:

- 🗺️ Rastrear sua localização em tempo real
- 📊 Analisar performance e estatísticas de sessões
- 🚨 Receber alertas automáticos ao sair da zona de segurança
- 📈 Monitorizar histórico de sessões

**Público-alvo:** Surfistas casuais, escolas de surf, e profissionais.

---

## ✨ Funcionalidades

### MVP (Fase 1) - Interface do Cliente

- ✅ Autenticação e perfil de utilizador
- ✅ Dashboard com última sessão
- ✅ Mapa em tempo real com localização da prancha
- ✅ Histórico de sessões com estatísticas
- ✅ Definir zonas de segurança
- ✅ Ver percurso percorrido
- ✅ Tempos em movimento vs parado

### Futuras Fases

- Interface para Nadadores-Salvadores
- Integração com smartwatch
- Alertas por SMS
- Exportação de dados (PDF/CSV)
- API pública para terceiros

---

## 🛠️ Tech Stack

### Frontend
- **Framework:** React 18+
- **Build Tool:** Vite
- **Styling:** Tailwind CSS + Custom Theme
- **State Management:** Zustand + React Query
- **Maps:** Mapbox GL JS
- **Real-time:** WebSocket (Socket.io)

### Backend
- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** MongoDB + Mongoose
- **Authentication:** JWT
- **Real-time:** Socket.io
- **Validation:** Zod

### DevOps & Tools
- Git + GitHub
- Docker (opcional)
- Environment variables com dotenv
- ESLint + Prettier

---

## 📁 Estrutura do Projeto

```
TRACKERFIN_APP/
├── frontend/                          # React Web App
│   ├── public/
│   ├── src/
│   │   ├── components/                # Componentes reutilizáveis
│   │   │   ├── common/                # Header, Navbar, etc
│   │   │   ├── features/              # Componentes específicos de features
│   │   │   └── layouts/               # Layouts de páginas
│   │   ├── pages/                     # Páginas (rotas)
│   │   ├── styles/                    # Global styles + theme
│   │   ├── hooks/                     # Custom React hooks
│   │   ├── services/                  # API calls (axios client)
│   │   ├── utils/                     # Utility functions
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── .env.example
│   └── .eslintrc.cjs
│
├── backend/                           # Node.js + Express API
│   ├── src/
│   │   ├── routes/                    # API endpoints
│   │   ├── controllers/               # Lógica de negócio
│   │   ├── models/                    # Mongoose schemas
│   │   ├── middleware/                # Express middlewares
│   │   ├── config/                    # Configurações (DB, etc)
│   │   └── server.js
│   ├── package.json
│   ├── .env.example
│   └── .eslintrc.cjs
│
├── docs/                              # Documentação
│   ├── API.md                         # Documentação da API
│   ├── DATABASE.md                    # Schema do MongoDB
│   ├── SETUP.md                       # Guia de setup
│   └── ARCHITECTURE.md                # Arquitetura do projeto
│
├── .gitignore
└── README.md
```

---

## 🚀 Getting Started

### Pré-requisitos
- Node.js 18+
- MongoDB 5+ (local ou Atlas)
- npm ou yarn

### 1. Clonar e Setup Inicial

```bash
# Clonar repositório
git clone <repo-url>
cd TRACKERFIN_APP

# Setup Backend
cd backend
npm install
cp .env.example .env
# Editar .env com credenciais MongoDB
npm run dev

# Setup Frontend (outro terminal)
cd frontend
npm install
cp .env.example .env
npm run dev
```

O frontend estará em `http://localhost:5173`
O backend estará em `http://localhost:3000`

### 2. Variáveis de Ambiente

**Backend (.env)**
```
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/trackerfin
JWT_SECRET=seu_secret_aqui
NODE_ENV=development
PORT=3000
FRONTEND_URL=http://localhost:5173
```

**Frontend (.env)**
```
VITE_API_URL=http://localhost:3000/api
VITE_MAPBOX_TOKEN=seu_token_aqui
```

---

## 📚 Documentação

Consulte a pasta `docs/` para:
- [API Documentation](./docs/API.md)
- [Database Schema](./docs/DATABASE.md)
- [Architecture Overview](./docs/ARCHITECTURE.md)

---

## 👥 Contribuindo

1. Create a feature branch (`git checkout -b feature/amazing-feature`)
2. Commit changes (`git commit -m 'Add some amazing feature'`)
3. Push to branch (`git push origin feature/amazing-feature`)
4. Open a Pull Request

---

## 📄 Licença

Este projeto está licenciado sob a MIT License - veja o ficheiro LICENSE para detalhes.

---

## 💬 Contacto

- Email: hello@trackerfin.com
- Instagram: @trackerfin
- Website: trackerfin.com

---

**Made with 🏄 for surfers, by developers.**
