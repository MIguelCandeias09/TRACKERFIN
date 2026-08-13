/**
 * Construção de conteúdo de popups do MapLibre a partir de nós DOM.
 *
 * Os popups eram montados por interpolação de strings e injetados com
 * `Popup.setHTML(...)`. Três dos campos interpolados são texto escrito por
 * utilizadores — nomes e descrições de zonas privadas, e sobretudo o
 * `user.name` que o Posto de Vigilância mostra, que vem do registo sem
 * qualquer sanitização. Um nome com `<img src=x onerror=...>` executava no
 * browser de quem está a vigiar a praia.
 *
 * `textContent` não interpreta marcação, ao contrário de `innerHTML`. A regra
 * passa a ser: nenhum dado que não seja constante entra em HTML por string.
 * O `setDOMContent` do MapLibre aceita um nó, que é o que isto devolve.
 */

/**
 * @param {object}   opts
 * @param {string}   opts.title       texto do cabeçalho do popup
 * @param {string[]} [opts.lines]     linhas de detalhe; entradas vazias são ignoradas
 * @param {string}   [opts.titleColor] cor do cabeçalho (constante do chamador)
 * @returns {HTMLElement} nó pronto para `Popup.setDOMContent()`
 */
export function buildPopupContent({ title, lines = [], titleColor = '#0c4a6e' }) {
  const root = document.createElement('div')
  root.style.fontFamily = 'sans-serif'
  root.style.minWidth = '140px'

  const heading = document.createElement('strong')
  heading.style.fontSize = '12px'
  heading.style.color = titleColor
  heading.textContent = title ?? ''
  root.appendChild(heading)

  for (const line of lines) {
    if (!line) continue
    const p = document.createElement('p')
    p.style.fontSize = '11px'
    p.style.color = '#555'
    p.style.margin = '3px 0 0'
    p.textContent = line
    root.appendChild(p)
  }

  return root
}
