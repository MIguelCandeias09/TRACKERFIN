# Setup & Installation Guide

## Pré-requisitos

- **Node.js** 18+ ([Download](https://nodejs.org/))
- **npm** ou **yarn**
- **MongoDB** 5+ (Local ou [MongoDB Atlas](https://www.mongodb.com/cloud/atlas))
- **Git**
- **VS Code** ou editor de preferência

---

## 1. Setup Inicial do Projeto

### Clone o repositório
```bash
git clone <seu-repo-url>
cd TRACKERFIN_APP
```

### Estrutura criada
```
TRACKERFIN_APP/
├── frontend/              # React App
├── backend/               # Express API
└── docs/                  # Documentação
```

---

## 2. Setup do Backend

### 2.1 Instalação de Dependências

```bash
cd backend
npm install
```

Dependências principais:
- `express` - Framework web
- `mongoose` - MongoDB ODM
- `dotenv` - Variáveis de ambiente
- `jsonwebtoken` - Autenticação
- `bcryptjs` - Hash de passwords
- `cors` - Cross-origin requests
- `socket.io` - Real-time communication

### 2.2 Configurar Variáveis de Ambiente

```bash
cp .env.example .env
```

**Editar `.env`:**
```env
# MongoDB Connection
MONGODB_URI=mongodb://localhost:27017/trackerfin
# Ou com Atlas:
# MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/trackerfin

# JWT Secret (gerar: openssl rand -hex 32)
JWT_SECRET=sua_chave_super_secreta_aqui

# Server
PORT=3000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
```

### 2.3 Iniciar MongoDB (Se local)

**Windows com MongoDB instalado:**
```bash
# Via PowerShell
net start MongoDB

# Ou se tiver MongoDB Community:
mongod --dbpath C:\your\mongodb\path
```

**Ou usar MongoDB Atlas (Cloud):**
- Criar conta em [atlas.mongodb.com](https://www.mongodb.com/cloud/atlas)
- Criar cluster grátis
- Copiar connection string para `.env`

### 2.4 Rodar o Servidor Backend

```bash
npm run dev
```

Esperado:
```
✅ MongoDB Connected
✅ Server running on port 3000
📍 Environment: development
```

**Testar:** Abrir [http://localhost:3000/api/health](http://localhost:3000/api/health)

---

## 3. Setup do Frontend

### 3.1 Instalação de Dependências

```bash
cd frontend
npm install
```

Dependências principais:
- `react` - UI Framework
- `react-router-dom` - Routing
- `axios` - HTTP client
- `zustand` - State management
- `@tanstack/react-query` - Server state
- `socket.io-client` - Real-time
- `mapbox-gl` - Mapas interativos
- `tailwindcss` - CSS Framework
- `date-fns` - Date utilities

### 3.2 Configurar Variáveis de Ambiente

```bash
cp .env.example .env
```

**Editar `.env`:**
```env
VITE_API_URL=http://localhost:3000/api

# Get from https://account.mapbox.com/
VITE_MAPBOX_TOKEN=seu_token_aqui

VITE_ENV=development
```

**Obter Mapbox Token:**
1. Criar conta em [mapbox.com](https://www.mapbox.com/)
2. Ir a Account → Tokens
3. Copiar token padrão

### 3.3 Rodar o Frontend

```bash
npm run dev
```

Esperado:
```
✨ built in 123ms

➜ Local:   http://localhost:5173/
```

---

## 4. Verificar Tudo Está Funcionando

### Terminal 1 - Backend
```bash
cd backend
npm run dev
```
✅ Server rodando em `http://localhost:3000`

### Terminal 2 - Frontend
```bash
cd frontend
npm run dev
```
✅ App rodando em `http://localhost:5173`

### Terminal 3 - MongoDB (se local)
Certificar que MongoDB está a rodar

---

## 5. Comandos Úteis

### Backend
```bash
npm run dev       # Rodar em desenvolvimento
npm start         # Rodar em produção
npm run lint      # Verificar código
npm run lint:fix  # Corrigir problemas
npm run format    # Formatar código
```

### Frontend
```bash
npm run dev       # Rodar em desenvolvimento
npm run build     # Build para produção
npm run preview   # Testar build local
npm run lint      # Verificar código
npm run lint:fix  # Corrigir problemas
npm run format    # Formatar código
```

---

## 6. Estrutura de Pastas

```
frontend/
├── public/                # Assets estáticos
├── src/
│   ├── components/        # Componentes reutilizáveis
│   ├── pages/            # Páginas principais
│   ├── services/         # API calls (axios)
│   ├── hooks/            # Custom hooks
│   ├── utils/            # Funções auxiliares
│   ├── styles/           # CSS global + tema
│   ├── App.jsx
│   └── main.jsx
├── package.json
├── vite.config.js
├── tailwind.config.js
└── .env

backend/
├── src/
│   ├── routes/           # Endpoints da API
│   ├── controllers/       # Lógica de negócio
│   ├── models/           # Mongoose schemas
│   ├── middleware/       # Express middlewares
│   ├── config/           # Configurações
│   └── server.js
├── package.json
└── .env
```

---

## 7. Próximos Passos

1. **Implementar Autenticação**
   - Login/Signup pages
   - JWT middleware
   - Protected routes

2. **Dashboard Principal**
   - Última sessão
   - Estatísticas rápidas
   - Mapa em tempo real

3. **Páginas Principais**
   - Sessions List
   - Session Detail
   - Safe Zones Management

4. **Real-time Updates**
   - WebSocket com Socket.io
   - Notificações push

---

## 8. Troubleshooting

### MongoDB não conecta
```bash
# Verificar se está a rodar
mongod --version

# Se usar Atlas, verificar:
# - Username/password corretos
# - IP na whitelist
# - Connection string correcta
```

### Porta 3000 já em uso
```bash
# Mudar em .env:
PORT=3001
```

### Porta 5173 já em uso
```bash
# Vite vai usar porta próxima automaticamente
```

### CORS Error
- Verificar `FRONTEND_URL` no backend .env
- Deve corresponder ao localhost do frontend

---

## 📞 Suporte

Qualquer dúvida, reach out!
