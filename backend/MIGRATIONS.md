# Base de dados e migrations

O schema do TrackerFin é versionado em `backend/migrations/` e aplicado com
[Umzug](https://github.com/sequelize/umzug). O estado fica registado na tabela
`SequelizeMeta`, criada automaticamente.

Escolheu-se Umzug em vez do `sequelize-cli` porque o backend é ESM
(`"type": "module"`): o Umzug carrega as migrations por `import()` dinâmico e
reutiliza a instância Sequelize de `src/config/database.js`, sem duplicar a
configuração de credenciais.

## Comandos

```bash
npm run migrate          # aplica todas as migrations pendentes
npm run migrate:undo     # reverte a última migration aplicada
npm run migrate:status   # lista aplicadas e pendentes
```

Todos leem a ligação das mesmas variáveis de ambiente que o servidor
(`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`), via `.env`.

## Criar a base de dados do zero

Com o Postgres do `docker-compose` a correr (`docker compose up -d db`):

```bash
docker exec trackerfin_db psql -U postgres -c "CREATE DATABASE trackerfin;"
```

Depois, a partir de `backend/`:

```bash
npm run migrate
```

> ### ⚠️ Migra ANTES de arrancar o servidor
>
> Numa base de dados nova, **corre `npm run migrate` antes do primeiro
> `npm run dev`**. Ao contrário, a base fica num estado que as migrations já não
> conseguem aplicar.
>
> **Porquê:** em desenvolvimento o arranque faz `sequelize.sync({ alter })`, que
> cria os índices declarados nos modelos — incluindo os que uma migration ainda
> por aplicar quer criar como *constraint*. O `sync()` não escreve nada na
> tabela `SequelizeMeta`, portanto a migration continua pendente, e quando
> finalmente correr encontra o nome já ocupado por um índice simples.
>
> Foi exatamente o que aconteceu com a `20260812000000` e o
> `tracking_points_session_id_recorded_at_uq`:
>
> ```
> ❌ Migration falhou: relation "tracking_points_session_id_recorded_at_uq" already exists
> ```
>
> **Como sair disso:** largar à mão o objeto que o `sync()` criou e voltar a
> migrar. No caso acima:
>
> ```bash
> docker exec trackerfin_db psql -U postgres -d trackerfin \
>   -c "DROP INDEX tracking_points_session_id_recorded_at_uq;"
> npm run migrate
> ```
>
> Para outro objeto, o princípio é o mesmo: comparar o que a migration quer
> criar com o que o `sync()` já lá pôs (`\di`, `\d+ tabela`), largar o duplicado
> e correr `npm run migrate`. **Nunca editar a migration** — ela está certa; foi
> a base de dados que derivou.
>
> Em produção isto não acontece: o `sync()` nunca corre e o arranque é recusado
> contra uma base sem migrations aplicadas.

A extensão PostGIS é garantida pela própria migration inicial
(`CREATE EXTENSION IF NOT EXISTS postgis`), pelo que não é preciso prepará-la à
mão. O `db/init.sql` do compose continua a fazê-lo no primeiro arranque do
container, mas já não é o único caminho.

Para popular o primeiro administrador:

```bash
npm run seed:admin
```

As zonas de perigo globais (Costa da Caparica) são semeadas automaticamente no
arranque do servidor.

## Desenvolvimento vs produção

| | Desenvolvimento | Produção |
|---|---|---|
| `sequelize.sync()` | corre no arranque; faz `ALTER` se `DB_SYNC_ALTER !== 'false'` | **nunca corre** |
| Evolução do schema | sync + migrations | **só migrations** |
| Arranque sem migrations aplicadas | permitido (o sync cria as tabelas) | **recusado**, com instrução para correr `npm run migrate` |

Em `NODE_ENV=production` o `connectDB()` verifica que existe pelo menos uma
migration aplicada e aborta com mensagem explícita caso contrário
(`src/config/database.js`). Isto evita o cenário em que o servidor arranca
contra uma base de dados vazia e só rebenta na primeira query.

O fluxo de deploy é, portanto:

```bash
npm run migrate && npm start
```

## Escrever uma migration nova

Cria um ficheiro em `migrations/` com prefixo de data ordenável, por exemplo
`20260901120000-add-gist-indexes.js`:

```js
export async function up({ context: { queryInterface, Sequelize } }) {
  await queryInterface.addIndex('tracking_points', ['session_id', 'recorded_at'], {
    name: 'tracking_points_session_id_recorded_at',
  })
}

export async function down({ context: { queryInterface } }) {
  await queryInterface.removeIndex('tracking_points', 'tracking_points_session_id_recorded_at')
}
```

Regras práticas:

- **O `down` tem de desfazer tudo o que o `up` cria**, incluindo tipos que
  sobrevivem ao `DROP TABLE`. Os tipos ENUM do PostgreSQL são o caso clássico:
  sem os largar explicitamente, um ciclo `migrate:undo` → `migrate` falha com
  *"type already exists"*. Ver o fim de `20260811000000-initial-schema.js`.
- Testa sempre o ciclo completo antes de dar por concluída:
  `npm run migrate && npm run migrate:undo && npm run migrate`.
- Depois de alterar o schema, alinha os modelos em `src/models/` — as migrations
  e os modelos têm de descrever a mesma coisa.

## Migration inicial

`20260811000000-initial-schema.js` é uma fotografia fiel do schema que o
`sequelize.sync()` produzia antes de existirem migrations: 6 tabelas, os 4 tipos
ENUM, as colunas PostGIS (`POINT`/`POLYGON`, SRID 4326), as chaves estrangeiras
com as ações `ON DELETE` que o Sequelize gerava, e **apenas** os 4 índices que já
existiam (`users_email`, `fins_fin_uid`, `tracking_points_session_id`,
`tracking_points_recorded_at`).

A fidelidade foi verificada por comparação de `pg_dump --schema-only` entre uma
base de dados criada por `sync()` e outra criada pela migration — os dumps são
idênticos. Para repetir a verificação:

```bash
docker exec trackerfin_db psql -U postgres -c "CREATE DATABASE trackerfin_mig_check;"
DB_NAME=trackerfin_mig_check npm run migrate
docker exec trackerfin_db pg_dump -U postgres --schema-only --no-owner --no-privileges \
  -n public -T spatial_ref_sys -T '"SequelizeMeta"' trackerfin_mig_check
```

Índices espaciais GiST, índices compostos e constraints adicionais são melhorias
identificadas nas auditorias e entram em migrations próprias — não nesta.

## `20260812000000-tracking-points-unique-session-recorded-at`

Acrescenta `UNIQUE (session_id, recorded_at)` a `tracking_points`, o que dá ao
ponto de GPS uma identidade e permite à ingestão deduplicar por identidade em
vez de por cursor temporal (ver `src/controllers/trackingController.js`).

Antes de criar a constraint, o `up` apaga eventuais duplicados pré-existentes,
mantendo a linha de `id` mais baixo de cada par — sem isso a migration falharia
em qualquer base com dados. É uma perda de dados assumida: as linhas apagadas
são redundantes por definição, e o `down` não as repõe.

**Não acrescentar por cima o índice composto `(session_id, recorded_at)` da
Fase 1**: a constraint já cria esse btree, e serve também as queries
`ORDER BY recorded_at DESC` por sessão. Confirmado por `EXPLAIN` contra 600 mil
linhas na Vaga 3 — as três queries quentes desta tabela usam-no. O índice solto
em `recorded_at` ficou redundante e foi removido na `20260813000000`.

## `20260813000000-indices-e-constraints`

Três coisas de uma vez, todas sobre `sessions`, `alerts` e as colunas
geométricas:

1. **Índices** do caminho quente (`sessions (fin_id, status)`,
   `alerts (session_id, type, created_at)`, `alerts (created_at)`), as chaves
   estrangeiras que estavam por indexar, e GiST nas quatro colunas PostGIS.
2. **Índice único parcial** `sessions (fin_id) WHERE status = 'active'`, que
   impede duas sessões ativas na mesma quilha. O `up` fecha eventuais
   duplicados pré-existentes antes de o criar (fica a sessão que começou mais
   tarde; as outras passam a `completed` com `end_time` no último ponto de GPS
   que receberam). Nenhum ponto nem alerta se perde — só muda o `status` — mas o
   `down` não o repõe.
3. **Constraints CHECK**: distâncias e velocidades não negativas, `end_time`
   não anterior a `start_time`, bateria entre 0 e 100.

**Remove** `tracking_points_session_id` e `tracking_points_recorded_at`. O
primeiro é prefixo estrito do composto da constraint UNIQUE; o segundo não serve
query nenhuma. O `down` repõe ambos.

Os GiST **não melhoram nenhum plano hoje** e não foi por engano: o geofencing
resolve a zona pela FK da sessão e testa `ST_Contains` sobre uma linha. Entram
como fundação. Ver `docs/decisoes.md`.

## `20260813000100-on-delete-explicito`

Troca a ação `ON DELETE` de quatro chaves estrangeiras que apagavam histórico:
`alerts.safe_zone_id` para `SET NULL`, e `sessions.user_id`, `sessions.fin_id`
e `alerts.user_id` para `RESTRICT`.

Não toca em `tracking_points.session_id` nem em `alerts.session_id` — **já eram
`CASCADE`** desde a migration inicial.

Não apaga nem altera nenhuma linha: são oito `ALTER TABLE`, dentro de uma
transação. Mas **recria as FKs**, e o `ADD CONSTRAINT` revalida a tabela inteira
sob `ACCESS EXCLUSIVE` lock — com histórico a sério, exige janela de manutenção.

Consequência assumida: apagar um utilizador passa a exigir tratar antes as
sessões dele. Ver `DIVIDA_TECNICA.md`.

**Ao alterar `ON DELETE`, alinhar sempre `src/models/index.js` no mesmo commit.**
O `sequelize.sync({ alter })` de desenvolvimento recria as chaves estrangeiras a
partir das associações; sem o `onDelete` declarado lá, o próximo arranque
reverte a migration em silêncio.

## Testes

Os testes de integração (`npm test`) criam a base de dados efémera
`trackerfin_test` e aplicam-lhe **as migrations**, o que valida na prática que
este caminho produz um schema utilizável. O nome da base de dados alvo tem de
terminar em `_test`; caso contrário o setup aborta antes de qualquer operação
destrutiva. Ver `tests/setup/`.
