/**
 * Configuração ESLint do backend (CommonJS — daí a extensão .cjs, porque o
 * package.json declara "type": "module").
 *
 * Este ficheiro esteve inválido desde sempre: a primeira linha era o literal
 * `.eslintrc.cjs` e o corpo era JSON puro, sem `module.exports`. O ESLint
 * rebentava a carregá-lo, portanto `npm run lint` nunca correu de facto.
 */
module.exports = {
  root: true,
  env: {
    node: true,
    es2021: true,
  },
  extends: ['eslint:recommended', 'prettier'],
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
  rules: {
    'no-console': 'off',
  },
}
