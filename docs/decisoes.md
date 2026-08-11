# Decisões técnicas

Registo do **porquê** das decisões que não se leem no código. As mensagens de
commit apontam para aqui em vez de carregarem o raciocínio completo — o `git
log` serve para varrer, este ficheiro para perceber.

---

## Vaga 1 — schema versionado e testes dos caminhos críticos

### Porque se abandonou o `sequelize.sync()`

O schema vivia do `sequelize.sync({ alter: true })` no arranque. Três problemas,
por ordem de gravidade:

1. **Não versionado.** Não havia histórico do schema nem forma de saber, olhando
   para o repositório, o que a base de dados tinha em determinado momento.
2. **Não reversível.** O `alter` não tem rollback. Uma alteração má só se desfaz
   à mão, em produção, com a aplicação em baixo.
3. **Não fiável com PostGIS.** Com colunas `GEOMETRY` o `alter` chega a falhar ou
   a duplicar índices, porque o Sequelize tenta inferir a intenção a partir da
   diferença entre modelo e tabela — e com tipos espaciais infere mal.

Em produção o `sync()` deixou de correr de todo, nem sequer sem `alter`, e o
arranque é **recusado** contra uma base sem migrations aplicadas. É deliberado
falhar cedo e alto: o alternativa era arrancar contra uma base vazia e só
rebentar mais tarde, na primeira query, com um erro que não diz o que fazer.

### Porque umzug e não sequelize-cli

O backend é ESM (`"type": "module"`). O `sequelize-cli` espera CommonJS e uma
configuração de credenciais própria (`config/config.json`), que seria uma
segunda fonte de verdade a divergir da `src/config/database.js`. O umzug carrega
as migrations por `import()` dinâmico e aceita a instância Sequelize já
construída, portanto há um só sítio onde as credenciais são lidas. O estado fica
na tabela `SequelizeMeta` — a mesma que o sequelize-cli usaria, o que mantém a
porta aberta para trocar de ferramenta.

### Porque a migration inicial não traz melhorias

A migration inicial é uma **fotografia fiel** do que o `sync()` produzia: mesmos
tipos, mesmos ENUM, mesmas chaves estrangeiras, e apenas os quatro índices que
já existiam. Os índices GiST em falta, os índices compostos e as constraints
novas eram tentadores de incluir logo — e teriam sido um erro.

Se a migration inicial trouxesse melhorias, deixaria de ser possível distinguir
"o que já era" de "o que mudámos", e uma regressão em produção não teria
suspeito óbvio. A fidelidade foi verificada por diff de `pg_dump --schema-only`
entre uma base criada por `sync()` e outra criada pela migration.

### Porque os testes correm contra migrations e não contra sync()

A base de dados de teste é criada do zero e recebe **as migrations**, não um
`sync()`. Custa alguns segundos por corrida e paga-se sozinho: valida em cada
`npm test` que o caminho de deploy real produz um schema utilizável. Um teste
que corresse contra `sync()` estaria a testar um schema que produção nunca vê.

O nome da base alvo tem de terminar em `_test`, com uma guarda que aborta antes
de qualquer operação destrutiva. O `globalSetup` faz `DROP DATABASE` e o
`beforeEach` faz `TRUNCATE` — um `.env` mal carregado apontado a `trackerfin`
destruiria os dados de desenvolvimento sem aviso.

### Porque há testes em `it.skip`

Alguns casos documentam comportamento **errado** que a Vaga 1 não corrigiu, com
o comportamento pretendido escrito ao lado, em `it.skip`. É deliberado: um bug
conhecido e registado num teste que não corre é infinitamente melhor do que um
bug conhecido e não escrito em lado nenhum. O `skip` é uma dívida com endereço.
