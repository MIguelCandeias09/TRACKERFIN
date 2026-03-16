# TrackerFin - Arquitetura do Projeto

## 🏗️ Visão Geral

TrackerFin é uma aplicação full-stack composta por:
- **Frontend Web** (React + Vite + Tailwind)
- **Backend API** (Node.js + Express + MongoDB)
- **Real-time Communication** (Socket.io)

```
┌─────────────────────────────────────────────────────────┐
│                    CLIENT LAYER                          │
│  ┌────────────────────────────────────────────────────┐ │
│  │          React Web Application (Port 5173)         │ │
│  │  • Pages: Dashboard, Sessions, Profile, Zones     │ │
│  │  • Components: Maps, Charts, Forms                │ │
│  │  • State: Zustand + React Query                   │ │
│  │  • Styling: Tailwind CSS + Custom Theme           │ │
│  └────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────┘
                          ↕ (Axios + WebSocket)
┌─────────────────────────────────────────────────────────┐
│                   API LAYER                              │
│  ┌────────────────────────────────────────────────────┐ │
│  │      Express.js Backend (Port 3000)                │ │
│  │  • Routes: /auth, /sessions, /users, /zones       │ │
│  │  • Controllers: Business Logic                    │ │
│  │  • Middleware: Auth, Validation, Error Handler   │ │
│  │  • Real-time: Socket.io para tracking             │ │
│  └────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────┘
                          ↕ (Mongoose ODM)
┌─────────────────────────────────────────────────────────┐
│                 DATABASE LAYER                           │
│  ┌────────────────────────────────────────────────────┐ │
│  │     MongoDB (Local ou Atlas)                       │ │
│  │  Collections:                                      │ │
│  │  • Users (Utilizadores)                           │ │
│  │  • Sessions (Sessões de Surf)                     │ │
│  │  • SafeZones (Zonas Seguras)                      │ │
│  │  • Alerts (Alertas)                               │ │
│  └────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────┘
```

---

## 📁 Estrutura de Ficheiros

### Frontend (`/frontend`)

```
frontend/
├── public/                          # Assets estáticos
│   └── favicon.svg
│
├── src/
│   ├── components/
│   │   ├── common/
│   │   │   ├── Header.jsx          # Navbar principal
│   │   │   ├── Footer.jsx          # Footer
│   │   │   └── SidebarNav.jsx      # Navegação lateral
│   │   │
│   │   ├── features/
│   │   │   ├── Dashboard/
│   │   │   │   ├── StatsCard.jsx
│   │   │   │   ├── QuickActions.jsx
│   │   │   │   └── RecentSessions.jsx
│   │   │   ├── Sessions/
│   │   │   │   ├── SessionList.jsx
│   │   │   │   ├── SessionCard.jsx
│   │   │   │   └── SessionDetail.jsx
│   │   │   ├── Maps/
│   │   │   │   ├── MapContainer.jsx
│   │   │   │   ├── MapControls.jsx
│   │   │   │   └── TrackingOverlay.jsx
│   │   │   └── SafeZones/
│   │   │       ├── ZoneList.jsx
│   │   │       ├── ZoneForm.jsx
│   │   │       └── ZoneMap.jsx
│   │   │
│   │   └── layouts/
│   │       ├── MainLayout.jsx      # Layout com navbar/sidebar
│   │       └── AuthLayout.jsx      # Layout para login/signup
│   │
│   ├── pages/
│   │   ├── Dashboard.jsx           # Dashboard principal
│   │   ├── Login.jsx               # Página de login
│   │   ├── Register.jsx            # Página de registro
│   │   ├── Profile.jsx             # Perfil do utilizador
│   │   ├── Sessions.jsx            # Listagem de sessões
│   │   ├── SessionDetail.jsx       # Detalhes de sessão
│   │   └── SafeZones.jsx           # Gerenciamento de zonas
│   │
│   ├── services/
│   │   ├── api.js                  # Instância axios configurada
│   │   ├── authService.js          # Auth endpoints
│   │   ├── sessionService.js       # Session endpoints
│   │   ├── userService.js          # User endpoints
│   │   ├── zoneService.js          # Zone endpoints
│   │   └── socketService.js        # Socket.io setup
│   │
│   ├── hooks/
│   │   ├── useAuth.js              # Hook para autenticação
│   │   ├── useSession.js           # Hook para sessões
│   │   ├── useLocation.js          # Hook para geolocalização
│   │   └── useRealtime.js          # Hook para Socket.io
│   │
│   ├── utils/
│   │   ├── formatters.js           # Formatação de dados
│   │   ├── validators.js           # Validações
│   │   ├── constants.js            # Constantes do app
│   │   └── helpers.js              # Funções auxiliares
│   │
│   ├── styles/
│   │   ├── globals.css             # Estilos globais
│   │   └── theme.js                # Design tokens
│   │
│   ├── App.jsx                     # Componente raiz
│   └── main.jsx                    # Entry point
│
├── index.html                      # HTML principal
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── .eslintrc.cjs
└── .env.example
```

### Backend (`/backend`)

```
backend/
├── src/
│   ├── routes/
│   │   ├── auth.js                 # POST /register, /login
│   │   ├── users.js                # GET/PUT /users/:id
│   │   ├── sessions.js             # CRUD para sessions
│   │   └── zones.js                # CRUD para safe zones
│   │
│   ├── controllers/
│   │   ├── authController.js       # Lógica de auth
│   │   ├── userController.js       # Lógica de users
│   │   ├── sessionController.js    # Lógica de sessions
│   │   └── zoneController.js       # Lógica de zones
│   │
│   ├── models/
│   │   ├── User.js                 # Schema de User
│   │   ├── Session.js              # Schema de Session
│   │   └── SafeZone.js             # Schema de SafeZone
│   │
│   ├── middleware/
│   │   ├── auth.js                 # JWT middleware
│   │   ├── errorHandler.js         # Error handling
│   │   └── validation.js           # Validação de dados
│   │
│   ├── config/
│   │   └── database.js             # MongoDB connection
│   │
│   └── server.js                   # Arquivo principal
│
├── package.json
├── .env.example
├── .eslintrc.cjs
└── .gitignore
```

### Documentação (`/docs`)

```
docs/
├── SETUP.md                        # Guia de instalação
├── API.md                          # Documentação de API
├── DATABASE.md                     # Schema do MongoDB
└── ARCHITECTURE.md                 # Este arquivo
```

---

## 🔄 Fluxo de Dados

### 1. Autenticação
```
User inputs credentials
    ↓
Frontend: POST /api/auth/login
    ↓
Backend: Validates email/password
    ↓
Backend: Generates JWT token
    ↓
Frontend: Stores token in localStorage
    ↓
Frontend: Redirects to Dashboard
```

### 2. Tracking Session
```
User starts session
    ↓
Frontend: POST /api/sessions (cria sessão)
    ↓
Backend: Creates session doc
    ↓
Frontend: Conecta ao Socket.io room
    ↓
Quilha: Envia GPS data a cada 10s
    ↓
Backend: Recebe via Socket.io
    ↓
Backend: Atualiza Session document
    ↓
Frontend: Recebe update via Socket.io
    ↓
Frontend: Atualiza mapa em tempo real
```

### 3. Safety Alert
```
GPS point sai da zona segura
    ↓
Backend: Detecta usando geospatial query
    ↓
Backend: Emite alert via Socket.io
    ↓
Frontend: Recebe alert
    ↓
Frontend: Mostra notificação ao User
    ↓
Sistema: Envia notificação a emergência
```

---

## 🔐 Segurança

### Autenticação
- **JWT (JSON Web Tokens)** para sessões
- Passwords hasheadas com **bcryptjs**
- CORS configurado para frontend apenas

### Validação
- Schema validation com **Zod** (Backend)
- Form validation com **React Hook Form** (Frontend)

### Proteção de Dados
- Variáveis sensíveis em `.env`
- MongoDB credentials nunca em código
- Tokens guardados no localStorage (frontend)

---

## 🚀 Deployment

### Frontend
- Build: `npm run build` → pasta `dist/`
- Deploy em: Vercel, Netlify, GitHub Pages

### Backend
- Engine: Node.js 18+
- Deploy em: Render, Railway, Heroku
- Database: MongoDB Atlas

---

## 🛠️ Tech Stack Justificado

| Camada | Tecnologia | Razão |
|--------|------------|-------|
| Frontend | React + Vite | Fast refresh, moderno |
| Styling | Tailwind CSS | Utility-first, rápido |
| State | Zustand + React Query | Lightweight, simples |
| Maps | Mapbox GL | Real-time, geolocalização |
| Backend | Express.js | Leve, rápido, popular |
| Database | MongoDB | Flexível, escalável |
| Real-time | Socket.io | Duas vias, confiável |
| Auth | JWT + bcrypt | Seguro, stateless |

---

## 📈 Escalabilidade

### Curto Prazo
- Aumentar workers de API (clustering)
- Cache com Redis
- CDN para assets

### Médio Prazo
- Replicação MongoDB
- Load balancer (Nginx)
- API gateway

### Longo Prazo
- Microserviços
- Kubernetes
- Event streaming (Kafka)

---

## 🐛 Debugging

### Frontend
- React DevTools (extensão Chrome)
- Vite debug: `npm run dev`
- Network tab para API calls

### Backend
- Logs no console durante `npm run dev`
- MongoDB Compass para inspeccionar BD
- Postman/Thunder Client para testar endpoints

---

## 📞 Suporte

Para questões sobre arquitectura, contacta!

---

Última Actualização: Março 2024
