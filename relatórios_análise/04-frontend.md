# FASE 4 — Auditoria do Frontend · TrackerFin

> ## ⚠️ AVISO — este relatório correu contra uma árvore desatualizada
>
> Verificado durante a Vaga 4: a análise descreve o commit **`85be021`**, não o
> tip do branch. O estado real do frontend era `bb46351`, que já tinha corrigido
> vários dos achados. Os números de linha citados (ex.: `Dashboard.jsx:193`,
> `:196`) batem certo em `85be021` e em mais lado nenhum — há quatro worktrees
> paradas nesse commit, e a análise foi aberta numa delas.
>
> **Já não se aplicavam quando a Vaga 4 começou:** M1 (Rules of Hooks),
> F5 (code splitting), metade do M2 (o interceptor já excluía `/auth/`) e quase
> todo o F6 (as ações de admin já estavam ligadas ao backend).
>
> É a terceira auditoria deste projeto com o mesmo defeito de método (ver
> `docs/decisoes.md`, Vagas 2, 3 e 4). O relatório fica em vez de ser apagado:
> o erro de método vale mais registado do que escondido, e **uma auditoria deve
> declarar o commit contra o qual correu**. O resto dos achados foi verificado
> um a um contra o código real antes de ser corrigido.

> Data: 2026-08-11
> Âmbito: camada de apresentação (`frontend/`). Análise estática do repositório — sem execução, sem alterações de código.
> Metodologia: mapeamento completo da stack e do fluxo de dados → análise de arquitetura, gestão de estado, visualização geoespacial, desempenho, comunicação com a API, acessibilidade/responsividade e qualidade geral.

---

## 0. Mapa do frontend (base para a análise)

**Stack**
- **Framework**: React 18 + Vite 5 ([frontend/package.json:14-38](frontend/package.json)).
- **Routing**: `react-router-dom` 6 ([frontend/src/App.jsx](frontend/src/App.jsx)).
- **Estado de servidor (server state)**: TanStack React Query 5 ([frontend/src/main.jsx:7-15](frontend/src/main.jsx)) — cache de dados da API.
- **Estado de cliente (client state)**: Zustand — 5 stores (`useAuthStore`, `useSessionStore`, `useSocketStore`, `useAlertStore`, `useUIStore`).
- **HTTP**: Axios com interceptors ([frontend/src/services/api.js](frontend/src/services/api.js)).
- **Tempo real**: `socket.io-client` encapsulado em [socketService.js](frontend/src/services/socketService.js), ligado no [MainLayout.jsx](frontend/src/components/layouts/MainLayout.jsx).
- **Mapas**: MapLibre GL 4 + `@mapbox/mapbox-gl-draw` (desenho de polígonos), com `mapbox-gl` aliasado para `maplibre-gl` no [vite.config.js:6-10](frontend/vite.config.js). Tiles OSM raster, sem API key ([mapConfig.js](frontend/src/config/mapConfig.js)).
- **Gráficos**: SVG puro, sem biblioteca ([SpeedChart.jsx](frontend/src/components/features/Charts/SpeedChart.jsx) e barras inline em [Statistics.jsx](frontend/src/pages/Statistics.jsx)).
- **Estilos**: Tailwind CSS 3 + CSS global ([globals.css](frontend/src/styles/globals.css)); fontes Google (Plus Jakarta Sans / JetBrains Mono) via [index.html:13](frontend/index.html).

**Estrutura de pastas** (organização por tipo + feature)
```
src/
  pages/            11 páginas-rota (Landing, Login, Register, Dashboard, Sessions,
                    SessionDetail, SafeZones, Fins, Statistics, Profile, AdminDashboard)
  components/
    auth/           ProtectedRoute, RoleRoute
    common/         Header, Sidebar, NotificationToast, ErrorBoundary, Skeleton, SharedComponents
    layouts/        MainLayout
    features/
      Maps/         MapContainer, SessionRouteMap, LiveTrackingMiniMap, ZoneMapEditor
      Charts/       SpeedChart
      Dashboard/    StatsCard
  services/         api, authService, sessionService, finService, zoneService, socketService
  stores/           useAuthStore, useSessionStore, useSocketStore, useAlertStore, useUIStore
  hooks/            useAuth, useCountUp
  config/           mapConfig
  utils/            formatters
  styles/           globals.css, theme.js
```

**Como as camadas comunicam**
```
Página → useQuery/useMutation → service (axios) → REST /api/*
                                     ↕ token (localStorage) via interceptor
MainLayout → socketService (socket.io) → useSessionStore/useAlertStore → UI em tempo real
```
O estado de servidor vive no cache do React Query; o estado de sessão ativa/posição/trilho e os alertas vivem em stores Zustand; o socket é ligado uma vez no `MainLayout` e persiste através da navegação.

**O que está BEM feito (para dar crédito):**
- **Separação server state / client state** correta: React Query para dados da API, Zustand para estado efémero. Padrão maduro.
- **Socket ligado no layout, não nas páginas** ([MainLayout.jsx:19-79](frontend/src/components/layouts/MainLayout.jsx)) — o tracking acumula-se mesmo navegando entre páginas, e há *cleanup* correto dos listeners (`unsubTracking`, `unsubAlert`).
- **Downsampling do gráfico de velocidade** por média de *buckets* para máx. 120 pontos ([SpeedChart.jsx:6,17-40](frontend/src/components/features/Charts/SpeedChart.jsx)) — decisão de desempenho acertada.
- **ErrorBoundary** no topo da árvore ([App.jsx:34](frontend/src/App.jsx), [ErrorBoundary.jsx](frontend/src/components/common/ErrorBoundary.jsx)).
- **Cleanup dos mapas** (`map.remove()`) no *unmount* de todos os componentes de mapa — sem *leaks* de instâncias WebGL.
- **MapLibre + OSM sem token** — evita a dependência de chave Mapbox (ao contrário do `MapContainer` legado).
- **Modal com tecla Escape e clique fora** ([SharedComponents.jsx:61-91](frontend/src/components/common/SharedComponents.jsx)); *dropdowns* com *click-outside* ([SessionDetail.jsx:29-37](frontend/src/pages/SessionDetail.jsx)).
- **Skeletons de carregamento** consistentes (embora inline — ver M6/M10).

---

# O QUE FALTA
*(não existe e devia existir)*

### F1 — Sem tratamento de erro nas queries: falha de rede parece "sem dados" · **ALTO**
Quase nenhuma página trata o estado `isError` do React Query. Só o [SessionDetail.jsx:86-95](frontend/src/pages/SessionDetail.jsx) tem ramo de erro. Nos restantes, um erro de rede/servidor cai no *fallback* de vazio:
- [Dashboard.jsx:214-227](frontend/src/pages/Dashboard.jsx): `fins`, `zones`, `sessions` — se a API falhar, mostra "Sem quilhas registadas" / "Ainda não tens sessões".
- [Sessions.jsx:15-22](frontend/src/pages/Sessions.jsx): falha → "Sem sessões".
- [Statistics.jsx:18-21](frontend/src/pages/Statistics.jsx): falha → "Ainda não tens sessões para analisar".
- [AdminDashboard.jsx:205-211,339-345,454-461](frontend/src/pages/AdminDashboard.jsx): falha → "Nenhum utilizador/quilha/zona encontrada".
- **Impacto**: um *outage* do backend é indistinguível de conta vazia. No painel de **administração de uma app de segurança**, ver "0 sessões ativas" quando na verdade a API está em baixo é perigoso — dá falsa sensação de calma. O utilizador não sabe que deve tentar novamente.
- **Recomendação**: tratar `isError` em todas as queries com um estado de erro explícito ("Não foi possível carregar — tentar novamente") e botão de *retry* (`refetch()`). Considerar um *error toast* global a partir do `QueryClient` (`queryCache.onError`).

### F2 — Sem indicação de perda de ligação em tempo real · **ALTO**
O `socketService` só regista o estado no *console* ([socketService.js:35-45](frontend/src/services/socketService.js)); o `useSocketStore.isConnected` existe ([useSocketStore.js:5,15,18](frontend/src/stores/useSocketStore.js)) mas **nunca é mostrado na UI**. O `LiveTrackingMiniMap` continua a exibir o *badge* "Em direto" ([LiveTrackingMiniMap.jsx:163-166](frontend/src/components/features/Maps/LiveTrackingMiniMap.jsx)) mesmo com o socket caído — o mapa congela na última posição sem qualquer aviso.
- **Impacto**: numa funcionalidade de *live tracking* orientada à segurança, uma ligação perdida silenciosa é o pior modo de falha: o nadador-salvador julga estar a ver a posição atual quando está a ver dados velhos.
- **Recomendação**: expor `isConnected` (e um *timestamp* da última atualização) na UI — trocar o "Em direto" por "Ligação perdida · última posição há Xs" quando o socket cai ou quando não chegam `tracking:update` há N segundos. O socket.io já reconecta sozinho; falta apenas refletir o estado.

### F3 — Zero testes automatizados · **MÉDIO**
Não há ficheiros de teste nem *runner* configurado ([package.json:6-13](frontend/package.json) não tem `test`, Vitest/Jest ausentes; `find` por `*.test.*`/`*.spec.*` = 0 resultados).
- **Impacto**: lógica com risco real não tem rede de segurança — geofencing/conversões de coordenadas, `formatDuration` (reimplementado 3×, ver M10), o *downsampling* do `SpeedChart`, o cálculo de estatísticas. Numa app de segurança, um erro silencioso de unidades (m vs km, m/s vs km/h) passa despercebido.
- **Recomendação**: adicionar Vitest + React Testing Library. Prioridade a testes unitários das funções puras ([formatters.js](frontend/src/utils/formatters.js), *bucketing* do `SpeedChart`, `polyCenter` do admin) e a *smoke tests* de render das páginas com dados *mock*.

### F4 — Acessibilidade: botões só-ícone sem rótulo, sem *focus trap*, sem *live regions* · **MÉDIO**
Vários controlos interativos são apenas ícones sem `aria-label`:
- Sino de notificações ([Header.jsx:47-54](frontend/src/components/common/Header.jsx)), menu mobile ([Header.jsx:30-35](frontend/src/components/common/Header.jsx)), menu "⋮" ([SessionDetail.jsx:164-173](frontend/src/pages/SessionDetail.jsx), [AdminDashboard.jsx:91-96](frontend/src/pages/AdminDashboard.jsx)), fecho do modal com `&times;` ([SharedComponents.jsx:81-86](frontend/src/components/common/SharedComponents.jsx)).
- O `Modal` não faz *focus trap* nem devolve o foco ao elemento de origem ao fechar ([SharedComponents.jsx:61-91](frontend/src/components/common/SharedComponents.jsx)).
- Os *toasts* de alerta ([NotificationToast.jsx](frontend/src/components/common/NotificationToast.jsx)) e o *badge* "Em direto" não usam `aria-live` — um leitor de ecrã não anuncia um alerta de saída de zona.
- **Impacto**: numa app cuja função é **segurança**, os alertas serem inacessíveis a tecnologias de apoio é grave; e a navegação por teclado no modal é frágil.
- **Recomendação**: `aria-label` em todos os botões só-ícone; `role="alert"`/`aria-live="assertive"` no contentor de *toasts*; *focus trap* + `Escape` + devolução de foco no modal (ou usar Radix/Headless UI). Verificar contraste do texto `text-gray-400` sobre branco (usado em muitas legendas — provavelmente abaixo de 4.5:1).

### F5 — Sem *code splitting* / *lazy loading* de rotas · **MÉDIO**
Todas as páginas e ambas as bibliotecas de mapa são importadas estaticamente no topo do [App.jsx:14-24](frontend/src/App.jsx). MapLibre GL + `mapbox-gl-draw` são pesados (~200 KB+ *gzip*) e entram no *bundle* inicial — a **LandingPage e o Login carregam o motor de mapas** que nunca usam.
- **Impacto**: *time-to-interactive* penalizado no primeiro carregamento e no ecrã de *login*, sobretudo em rede móvel na praia (o cenário-alvo).
- **Recomendação**: `React.lazy()` + `Suspense` para as rotas, e em especial isolar os componentes de mapa num *chunk* dinâmico carregado só quando uma página de mapa é aberta. Configurar `manualChunks` no Vite para separar `maplibre-gl`.

### F6 — Funcionalidades de administração por implementar, apresentadas como reais · **MÉDIO**
No painel admin há UI funcional a apontar para ações inexistentes:
- "Ver perfil" e "Ativar/Desativar conta" apenas fazem `console.log` ([AdminDashboard.jsx:100-118](frontend/src/pages/AdminDashboard.jsx)) — o admin clica em "Desativar conta" e **não acontece nada**, sem *feedback*.
- Abas "Infraestrutura" e "Alertas" são *placeholders* "Em desenvolvimento" ([AdminDashboard.jsx:572-573](frontend/src/pages/AdminDashboard.jsx)).
- O sino de notificações no `Header` não abre nada (não há *dropdown* de alertas — só o contador).
- **Impacto**: funcionalidade-fantasma. Um admin julga ter suspendido um utilizador quando não suspendeu. É pior do que não ter o botão.
- **Recomendação**: ligar as ações ao backend (há `/admin/users` a listar; falta o `PUT`/`PATCH` de estado) ou, no mínimo, desativar visualmente os botões e marcá-los como "brevemente", coerente com as abas em *placeholder*.

---

# O QUE PODE MELHORAR
*(existe mas está fraco/frágil/mal feito)*

### M1 — `Dashboard` viola as *Rules of Hooks* (return antes de hooks) · **ALTO**
O `Dashboard` faz `const { user } = useAuthStore()` ([Dashboard.jsx:193](frontend/src/pages/Dashboard.jsx)) e **retorna cedo** para admins na linha [196](frontend/src/pages/Dashboard.jsx) (`if (user?.role === 'admin') return <AdminDashboardOverview/>`), **antes** de chamar `useSessionStore`, `useState`, `useEffect` e três `useQuery` ([Dashboard.jsx:198-262](frontend/src/pages/Dashboard.jsx)).
- **Vetor**: o número de hooks chamados passa a depender do `role`. Enquanto o `ProtectedRoute` garante que o `user` já está carregado no *mount* (o que mascara o problema hoje), qualquer *refetch* de perfil que altere o `role` do componente montado dispara o erro do React "*Rendered fewer hooks than expected*" → crash apanhado pelo `ErrorBoundary`. É também uma violação garantida da regra `react-hooks/rules-of-hooks` do ESLint configurado ([.eslintrc.cjs:10,20](frontend/.eslintrc.cjs)).
- **Recomendação**: extrair a vista de admin para outra rota/componente (renderizada pelo router), ou chamar **todos** os hooks incondicionalmente no topo e só depois decidir o que renderizar. Nunca `return` antes de hooks.

### M2 — Interceptor 401 faz *hard redirect* e engole o erro do login · **ALTO**
O interceptor de resposta reage a **qualquer** 401 apagando o token e fazendo `window.location.href = '/login'` ([api.js:24-30](frontend/src/services/api.js)). Isto dispara também no próprio pedido de *login* com credenciais erradas (o backend responde 401 — confirmado no relatório da Fase 3).
- **Vetor**: `POST /auth/login` com password errada → 401 → interceptor força recarga da página `/login`, descartando o estado React, incluindo o `error` que o [Login.jsx:21-25](frontend/src/pages/Login.jsx) tinha acabado de definir no `catch`. O utilizador vê a página a "piscar"/recarregar **sem mensagem de erro**. Além disso, o `window.location.href` faz um *full reload* (perde o SPA) em vez de usar o `navigate` do router.
- **Recomendação**: no interceptor, **excluir os endpoints de auth** (`/auth/login`, `/auth/register`) do *redirect* automático; e substituir o *hard redirect* por um mecanismo integrado no router (ex.: limpar o `useAuthStore` e deixar o `ProtectedRoute` redirecionar). Assim o erro de credenciais chega à UI.

### M3 — Trilho GPS cresce ilimitado e é copiado em O(n) a cada ponto · **MÉDIO** (desempenho geoespacial)
Cada atualização de posição faz `trailCoords: [...state.trailCoords, [pos.lng, pos.lat]]` ([useSessionStore.js:28-31](frontend/src/stores/useSessionStore.js)) — cópia do *array* inteiro por *tick*. Em paralelo, o `LiveTrackingMiniMap` também empurra para `trailRef` e chama `src.setData({...coordinates: [...trail]})` com o *array* completo a cada atualização ([LiveTrackingMiniMap.jsx:124-142](frontend/src/components/features/Maps/LiveTrackingMiniMap.jsx)).
- **Vetor**: numa sessão longa (ex.: 2 h a ~1 Hz ≈ 7 200 pontos), cada nova posição implica copiar milhares de coordenadas **duas vezes** (store + mapa) e reserializar o GeoJSON — custo que cresce linearmente com a duração da sessão. O trilho nunca é *decimado*.
- **Impacto**: degradação progressiva do desempenho durante a sessão em direto — precisamente quando a fluidez importa — e memória a crescer sem limite.
- **Recomendação**: manter o trilho com *append* eficiente (ou limitar a um comprimento máximo com *thinning*/Douglas-Peucker acima de N pontos); atualizar a *source* do mapa via `setData` incremental. Considerar mover o trilho para uma `ref` fora do estado reativo do Zustand, já que só o mapa o consome.

### M4 — Estilo do mapa sem `glyphs` → rótulos das zonas nunca renderizam · **MÉDIO**
O `TILE_STYLE` só define `sources` e uma *layer* raster, **sem `glyphs`** ([mapConfig.js:10-23](frontend/src/config/mapConfig.js)). Porém há *layers* `symbol` com `text-field`/`text-font: ['Open Sans Regular']` em [SessionRouteMap.jsx:66-81](frontend/src/components/features/Maps/SessionRouteMap.jsx), [ZoneMapEditor.jsx:103-119,139-155](frontend/src/components/features/Maps/ZoneMapEditor.jsx).
- **Vetor**: o MapLibre precisa de um URL de `glyphs` no estilo para renderizar texto em *layers* `symbol`. Sem ele, o carregamento das *glyphs* falha (erro na consola) e **os nomes das zonas nunca aparecem no mapa** — só a legenda lateral os mostra.
- **Impacto**: funcionalidade visual partida silenciosamente; o utilizador vê polígonos sem etiqueta.
- **Recomendação**: adicionar `glyphs: 'https://…/{fontstack}/{range}.pbf'` ao estilo (ex.: *demotiles* do MapLibre ou *self-hosted*) e confirmar que o `text-font` corresponde a uma *fontstack* disponível; ou remover as *layers* de texto e desenhar os rótulos como *markers* HTML (como já se faz para Início/Fim).

### M5 — `SessionRouteMap` não reage a mudanças de *props* (mapa efetivamente estático) · **MÉDIO**
O `useEffect` de inicialização tem *deps* `[]` e desenha rota/alertas/zona **uma só vez** no *mount* ([SessionRouteMap.jsx:22-212](frontend/src/components/features/Maps/SessionRouteMap.jsx)). Funciona hoje porque o `SessionDetail` só o renderiza após a query resolver ([SessionDetail.jsx:78-95,255-260](frontend/src/pages/SessionDetail.jsx)), mas:
- **Vetor**: um *background refetch* do React Query (`staleTime` expira, refoco de janela) que traga novos `trackingPoints` **não** atualiza o mapa; e ao ver uma sessão **ativa** em detalhe, a rota não cresce em direto. Ao contrário do `ZoneMapEditor`, que atualiza a *source* em `useEffect` reativos ([ZoneMapEditor.jsx:191-213](frontend/src/components/features/Maps/ZoneMapEditor.jsx)).
- **Recomendação**: separar init (uma vez) de atualização de dados (reativa a `trackingPoints`/`alerts`/`safeZone`), como o `ZoneMapEditor` já faz — atualizar as *sources* via `getSource().setData()` em efeitos dependentes das *props*.

### M6 — Código morto significativo (7 ficheiros + 2 dependências) · **MÉDIO**
Confirmado por pesquisa de importações (sem qualquer *import* fora da própria definição):
- [components/features/Maps/MapContainer.jsx](frontend/src/components/features/Maps/MapContainer.jsx) — **e ainda por cima está partido**: usa `mapbox://styles/...` e um token Mapbox falso *hardcoded* ([MapContainer.jsx:13-22](frontend/src/components/features/Maps/MapContainer.jsx)) que não funcionam com o *alias* MapLibre. Nunca é importado.
- [components/features/Dashboard/StatsCard.jsx](frontend/src/components/features/Dashboard/StatsCard.jsx), [components/common/Skeleton.jsx](frontend/src/components/common/Skeleton.jsx), [hooks/useAuth.js](frontend/src/hooks/useAuth.js), [hooks/useCountUp.js](frontend/src/hooks/useCountUp.js), [utils/formatters.js](frontend/src/utils/formatters.js), [styles/theme.js](frontend/src/styles/theme.js) — nenhum é importado.
- `Badge` e `Alert` em [SharedComponents.jsx:21-56](frontend/src/components/common/SharedComponents.jsx) — não usados (só `LoadingSpinner` e `Modal`).
- **Dependências mortas**: `react-hook-form` e `react-map-gl` estão no [package.json:22,24](frontend/package.json) e no `optimizeDeps` do [vite.config.js:34-35](frontend/vite.config.js), mas **não há um único *import*** delas em `src/` (os mapas usam `maplibregl` diretamente).
- **Impacto**: confusão (qual é o componente de mapa "a sério"?), *bundle*/instalação inchados, e o `theme.js` até contradiz o tema real (declara `Inter/Roboto`, a app usa Plus Jakarta Sans).
- **Recomendação**: eliminar os ficheiros e as duas dependências. Se `Skeleton`/`useCountUp` forem para usar, adotá-los de facto (ver M10).

### M7 — XSS latente via `setHTML`/`innerHTML` em *popups* e *markers* · **MÉDIO**
Os *popups* e *markers* são construídos por interpolação de *strings* em HTML:
- [SessionRouteMap.jsx:197-203](frontend/src/components/features/Maps/SessionRouteMap.jsx): `Popup().setHTML(...${alert.message}...)` — `alert.message` vem do backend.
- [ZoneMapEditor.jsx:170-173](frontend/src/components/features/Maps/ZoneMapEditor.jsx): `setHTML(...${props.name}...${props.description}...)` para *templates* de zona.
- **Vetor**: se qualquer um destes campos vier a conter conteúdo controlado por utilizador (nomes/descrições de zonas criadas por utilizadores, mensagens de alerta com dados do utilizador), há *DOM XSS*. Hoje as zonas são *templates* do sistema, mas o padrão é frágil e o backend permite zonas privadas.
- **Recomendação**: escapar/normalizar antes de injetar, ou construir os *popups* com nós DOM (`textContent`) em vez de `setHTML`. Regra: nunca `setHTML`/`innerHTML` com dados que não sejam constantes.

### M8 — *Tiles* OSM servidos diretamente de `tile.openstreetmap.org` · **MÉDIO**
Todos os mapas apontam para `https://tile.openstreetmap.org/{z}/{x}/{y}.png` ([mapConfig.js:16](frontend/src/config/mapConfig.js)).
- **Vetor**: a *Tile Usage Policy* da OSM proíbe uso "pesado"/produção a partir dos seus *tiles* públicos; uma app com *tracking* contínuo e *pan/zoom* frequente pode ser bloqueada por *user-agent*/volume.
- **Recomendação**: usar um fornecedor com plano adequado (MapTiler, Stadia, Protomaps *self-hosted*) para produção. Manter OSM só em desenvolvimento.

### M9 — Responsividade: `SafeZones` não empilha em ecrãs pequenos · **MÉDIO**
O *layout* do `SafeZones` é `flex gap-4` com uma *sidebar* de largura fixa `w-72` ao lado do mapa, **sem** variante `flex-col` em *breakpoint* pequeno ([SafeZones.jsx:52-67](frontend/src/pages/SafeZones.jsx)).
- **Vetor**: em telemóvel (o dispositivo provável na praia), o mapa fica espremido ao lado de uma coluna de 288 px em vez de ocupar a largura e empilhar por cima da lista.
- **Impacto**: a página mais "cartográfica" é a menos usável no ecrã mais provável.
- **Recomendação**: `flex-col lg:flex-row` e *sidebar* `w-full lg:w-72`. Rever também as tabelas do admin (já têm `overflow-x-auto`, o que é bom) e o `grid-cols-3` fixo dos cartões de meteorologia ([Dashboard.jsx:362](frontend/src/pages/Dashboard.jsx)), que em ecrã muito estreito comprime o texto.

### M10 — `formatDuration` reimplementado 3× com contratos diferentes · **BAIXO**
Existem quatro implementações incoerentes: [Sessions.jsx:24-31](frontend/src/pages/Sessions.jsx) e [SessionDetail.jsx:39-46](frontend/src/pages/SessionDetail.jsx) recebem `(start, end)`; [Statistics.jsx:6-11](frontend/src/pages/Statistics.jsx) recebe `ms`; [formatters.js:8-16](frontend/src/utils/formatters.js) recebe **segundos** (e está morto). Divergem no comportamento (`Xm` vs `Xm Ys`).
- **Impacto**: risco de inconsistência visual e de manutenção; sintoma da não-adoção do `utils/`.
- **Recomendação**: uma única fonte em [utils/formatters.js](frontend/src/utils/formatters.js) (junto de `formatDistance`/`formatSpeed`, também mortos) e importar em todo o lado.

### M11 — Estado de autenticação duplicado e *getters* partidos nas *stores* · **BAIXO**
Há duas implementações de auth: o `useAuthStore` (Zustand, o usado) e o hook `useAuth` ([hooks/useAuth.js](frontend/src/hooks/useAuth.js)) com o seu próprio `useState`/`useEffect` — morto, mas é uma segunda fonte de verdade à espera de ser usada por engano. Além disso, os *getters* computados `get isAuthenticated()` ([useAuthStore.js:9-11](frontend/src/stores/useAuthStore.js)) e `get isSessionActive()` que usa `this.activeSession` ([useSessionStore.js:9-11](frontend/src/stores/useSessionStore.js)) não são o padrão do Zustand — o segundo referencia `this` (indefinido no contexto da *store*) e nenhum é reativo; ambos estão por usar.
- **Recomendação**: apagar o hook `useAuth`; remover os *getters* ou substituí-los por *selectors* derivados no componente.

### M12 — Estatísticas calculadas só sobre as primeiras 100 sessões, rotuladas como "total" · **BAIXO/MÉDIO**
O `Statistics` busca `limit: 100` ([Statistics.jsx:20](frontend/src/pages/Statistics.jsx)) e apresenta os agregados como "Distância Total Percorrida" / "Tempo Total na Água" / "histórico completo" ([Statistics.jsx:93,101](frontend/src/pages/Statistics.jsx)).
- **Vetor**: para um utilizador com >100 sessões, os totais ficam truncados mas rotulados como completos; e toda a agregação é feita no cliente.
- **Recomendação**: ou paginar/acumular todas as sessões, ou (melhor) expor um *endpoint* de estatísticas agregadas no backend e mostrar os valores reais; entretanto, ajustar os rótulos ("últimas 100 sessões").

### M13 — Paginação de `Sessions` pode abrir página vazia · **BAIXO**
O botão "Seguinte" só é desativado quando `sessions.length < PAGE_SIZE` ([Sessions.jsx:131-137](frontend/src/pages/Sessions.jsx)). Se a última página tiver exatamente `PAGE_SIZE` itens, o utilizador avança para uma página vazia. Não há contagem total.
- **Recomendação**: devolver `total`/`hasMore` na resposta de `/sessions` e desativar "Seguinte" com base nisso.

---

## Resumo por prioridade

| # | Achado | Categoria | Prioridade |
|---|--------|-----------|------------|
| F1 | Sem tratamento de erro nas queries (falha = "sem dados") | Falta | **Alto** |
| F2 | Sem indicação de perda de ligação em tempo real | Falta | **Alto** |
| M1 | `Dashboard` viola Rules of Hooks (return antes de hooks) | Melhorar | **Alto** |
| M2 | Interceptor 401 faz *hard redirect* e engole erro de login | Melhorar | **Alto** |
| F3 | Zero testes automatizados | Falta | Médio |
| F4 | Acessibilidade (rótulos, *focus trap*, `aria-live`) | Falta | Médio |
| F5 | Sem *code splitting* / *lazy loading* | Falta | Médio |
| F6 | Ações de admin não implementadas mas visíveis | Falta | Médio |
| M3 | Trilho GPS ilimitado e copiado em O(n) por *tick* | Melhorar | Médio |
| M4 | Estilo do mapa sem `glyphs` → rótulos não renderizam | Melhorar | Médio |
| M5 | `SessionRouteMap` não reage a mudanças de *props* | Melhorar | Médio |
| M6 | Código morto (7 ficheiros + 2 deps) | Melhorar | Médio |
| M7 | XSS latente via `setHTML` em *popups* | Melhorar | Médio |
| M8 | *Tiles* OSM diretos (política de uso) | Melhorar | Médio |
| M9 | `SafeZones` não empilha em mobile | Melhorar | Médio |
| M10 | `formatDuration` reimplementado 3× | Melhorar | Baixo |
| M11 | Auth duplicado + *getters* partidos | Melhorar | Baixo |
| M12 | Estatísticas só sobre 100 sessões, rotuladas "total" | Melhorar | Baixo/Médio |
| M13 | Paginação pode abrir página vazia | Melhorar | Baixo |

---

## Nota final e incertezas

- **Os 4 achados de topo (F1, F2, M1, M2)** são os que recomendo atacar primeiro: dois são defeitos concretos de código (M1 latente, M2 reproduzível no *login*) e dois são lacunas de robustez que, numa app de segurança, mudam a perceção de fiabilidade (erro parecer vazio; ligação perdida parecer viva).
- **Ponto forte real**: a arquitetura de estado (React Query + Zustand, socket no layout) e o *downsampling* do gráfico mostram bom critério. O problema geoespacial de desempenho **não** é o número de pontos na rota (uma `LineString` aguenta), mas sim o **crescimento ilimitado do trilho em direto** (M3).
- **O que NÃO consegui confirmar / assunções**:
  - **M2** assume que o backend responde `401` ao *login* com credenciais erradas (coerente com a Fase 3, mas não reexecutei o *login* para observar). Se o backend usar `400`/`422`, o *hard redirect* não dispara e o achado desce de prioridade — **confirmar** com um teste de *login* falhado.
  - **M4** (glyphs): não executei a app; a conclusão baseia-se em o `TILE_STYLE` não ter `glyphs` e existirem *layers* `symbol` com texto. Uma verificação no browser (procurar erro de *glyphs* na consola e ausência dos rótulos de zona) confirma-o em segundos.
  - **F2/M3**: o comportamento em direto depende da cadência real dos `tracking:update` do backend/dispositivo (ver contrato GPS em batch da Fase 1) — os números que dei (≈1 Hz, 7 200 pontos) são ilustrativos.
- Este relatório é de análise apenas; **não foram feitas alterações de código**, conforme pedido.
