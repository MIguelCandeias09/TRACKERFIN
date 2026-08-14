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

- 🗺️ Seguir a sua localização em tempo real
- 📊 Analisar performance e estatísticas de sessões
- 🚨 Receber alertas automáticos ao entrar numa zona de perigo
- 📈 Monitorizar histórico de sessões

**Público-alvo:** Surfistas casuais, escolas de surf, e profissionais.

---

## ✨ Funcionalidades

### MVP (Fase 1) - Cliente, Nadador-Salvador e Administração

- ✅ Autenticação e perfil de utilizador
- ✅ Dashboard com última sessão
- ✅ Mapa em tempo real com localização da prancha
- ✅ Histórico de sessões com estatísticas
- ✅ Definir zonas de segurança
- ✅ Ver percurso percorrido
- ✅ Distância, velocidade máxima, velocidade média e ondas apanhadas por sessão
- ✅ Gestão de quilhas e emparelhamento com o utilizador
- ✅ Meteorologia do IPMA registada no fim da sessão
- ✅ Interface para Nadadores-Salvadores (com aprovação por administrador)
- ✅ Painel de administração

### Futuras Fases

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
- **Maps:** MapLibre GL JS + tiles OpenStreetMap (sem token)
- **Real-time:** WebSocket (Socket.io)

### Backend
- **Runtime:** Node.js 18+
- **Framework:** Express.js
- **Database:** PostgreSQL 15 + PostGIS 3.3
- **ORM:** Sequelize
- **Migrations:** umzug (schema versionado em `backend/migrations/`)
- **Authentication:** JWT (utilizadores) + API key M2M (ingestão da quilha)
- **Real-time:** Socket.io
- **Validation:** Zod
- **Segurança:** Helmet + rate limiting (express-rate-limit)

### Hardware e Comunicações

Confirmado até à data. O firmware não vive neste repositório.

- **Microcontrolador:** ESP32-S3 (Heltec WiFi LoRa 32 V3, rádio SX1262)
- **Rádio:** LoRa 868 MHz
- **GPS:** Beitian BE-220
- **BLE:** sincronização
- **Armazenamento:** logging local em flash

A arquitetura de receção em terra está **em definição**.

### DevOps & Tools
- Git + GitHub
- Docker + Docker Compose (base de dados, backend e frontend)
- Environment variables com dotenv
- ESLint + Prettier
- Vitest (backend com supertest, frontend em lógica pura)

---

## 📁 Estrutura do Projeto

```
TRACKERFIN_APP/
├── frontend/                          # React Web App
│   ├── public/
│   ├── src/
│   │   ├── components/                # Componentes reutilizáveis
│   │   │   ├── common/                # Header, Sidebar, etc
│   │   │   ├── features/              # Componentes específicos de features
│   │   │   ├── layouts/               # Layouts de páginas
│   │   │   └── ui/                    # Blocos de UI base
│   │   ├── pages/                     # Páginas (rotas)
│   │   ├── stores/                    # Estado global (Zustand)
│   │   ├── styles/                    # Global styles + theme
│   │   ├── hooks/                     # Custom React hooks
│   │   ├── services/                  # API calls (axios) + Socket.io
│   │   ├── config/                    # Configuração do mapa (MapLibre)
│   │   ├── utils/                     # Utility functions
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── Dockerfile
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
│   │   ├── models/                    # Modelos Sequelize
│   │   ├── middleware/                # Express middlewares (auth, rate limit)
│   │   ├── config/                    # Ligação à BD e validação de segredos
│   │   ├── db/                        # Runner das migrations (umzug)
│   │   ├── data/                      # Seeds (admin, zonas)
│   │   ├── utils/                     # Geofencing, notificações
│   │   └── server.js
│   ├── migrations/                    # Schema versionado
│   ├── db/init.sql                    # Ativa a extensão PostGIS
│   ├── tests/                         # Testes de integração (Vitest)
│   ├── Dockerfile
│   ├── MIGRATIONS.md
│   ├── package.json
│   └── .eslintrc.cjs
│
├── docs/                              # Documentação
│   ├── API.md                         # Documentação da API
│   ├── ARCHITECTURE.md                # Arquitetura do projeto
│   ├── DATABASE.md                    # Schema da base de dados
│   ├── SETUP.md                       # Guia de setup
│   ├── QUICKSTART.md                  # Arranque rápido
│   ├── DEVELOPMENT.md                 # Guia de desenvolvimento
│   ├── FRONTEND.md                    # Documentação do frontend
│   ├── PROGRESS.md                    # Checklist de progresso
│   ├── STATUS.md                      # Estado do projeto
│   └── decisoes.md                    # Registo das decisões técnicas
│
├── relatórios_análise/                # Auditorias (BD, backend, segurança, frontend)
├── scripts/                           # Simuladores de GPS e de sessão
├── docker-compose.yaml
├── DIVIDA_TECNICA.md
├── .env.example                       # Lido pelo docker compose (raiz)
├── .gitignore
└── README.md
```

---

## 🚀 Getting Started

### Pré-requisitos
- Docker + Docker Compose
- Node.js 18+ (para correr migrations, testes e scripts a partir do host)
- npm

### 1. Clonar e Setup Inicial

```bash
# Clonar repositório
git clone <repo-url>
cd TRACKERFIN_APP

# Configurar os segredos (o docker compose lê o .env da raiz)
cp .env.example .env
# Editar .env: DB_PASSWORD, JWT_SECRET e M2M_API_KEY são OBRIGATÓRIOS.
# Gerar valores fortes com:
#   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"

# Levantar base de dados, backend e frontend
docker compose up --build
```

O frontend estará em `http://localhost:5173`
O backend estará em `http://localhost:3000`

O compose recusa arrancar se algum dos três segredos estiver em falta. É deliberado: um valor por omissão commitado seria um segredo efetivo.

### 2. Base de Dados

A base de dados é PostgreSQL com PostGIS, levantada pelo compose. O `backend/db/init.sql` ativa a extensão na primeira criação do volume.

Em desenvolvimento as tabelas são criadas automaticamente no arranque do backend. Em produção o schema é gerido **exclusivamente** por migrations, e o servidor recusa arrancar contra uma base sem migrations aplicadas.

```bash
cd backend
npm install

npm run migrate          # aplicar migrations
npm run migrate:status   # ver o que está aplicado
npm run migrate:undo     # reverter a última

# Criar o primeiro administrador (idempotente)
ADMIN_EMAIL=admin@exemplo.pt ADMIN_PASSWORD=umaPassForte npm run seed:admin
```

Detalhes em [backend/MIGRATIONS.md](./backend/MIGRATIONS.md).

### 3. Variáveis de Ambiente

**Raiz (.env)** - lido pelo `docker compose`
```
DB_PASSWORD=            # obrigatório
JWT_SECRET=             # obrigatório, >= 32 caracteres
JWT_EXPIRES_IN=24h
M2M_API_KEY=            # obrigatório, >= 16 caracteres
FRONTEND_URL=http://localhost:5173
NODE_ENV=development
DB_SYNC_ALTER=true
```

**Backend** - recebidas do compose (ou definidas à mão para correr fora do Docker)
```
DB_HOST=db
DB_PORT=5432
DB_USER=postgres
DB_NAME=trackerfin
PORT=3000
```

**Frontend (.env)**
```
VITE_API_URL=http://localhost:3000/api
```

---

## 📚 Documentação

Consulte a pasta `docs/` para:
- [API Documentation](./docs/API.md)
- [Database Schema](./docs/DATABASE.md)
- [Architecture Overview](./docs/ARCHITECTURE.md)
- [Guia de Setup](./docs/SETUP.md)
- [Arranque Rápido](./docs/QUICKSTART.md)
- [Decisões Técnicas](./docs/decisoes.md)

Ver também [MIGRATIONS.md](./backend/MIGRATIONS.md) para o schema versionado e [DIVIDA_TECNICA.md](./DIVIDA_TECNICA.md) para o que ficou por fazer.

---

## 👥 Contribuindo

1. Criar um branch para a funcionalidade (`git checkout -b feature/nome-da-funcionalidade`)
2. Registar as alterações (`git commit -m 'Adiciona a funcionalidade X'`)
3. Enviar o branch (`git push origin feature/nome-da-funcionalidade`)
4. Abrir um Pull Request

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
