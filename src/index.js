// Oculta os recursos de IA das páginas de resultados de busca do Google:
// - AI Overview (Resumo de IA), inclusive títulos soltos e rótulos órfãos
// - "Pessoas também perguntaram" (cujas respostas são geradas por IA)
// - Seções de "Coisas para saber" geradas por IA
// - Aba e botões do "AI Mode", além do botão "+" na caixa de busca
//
// Baseado no script content.js do projeto Google_AI_Overviews_Blocker (MIT, Zach B):
// https://github.com/zbarnz/Google_AI_Overviews_Blocker

/* global Node, MutationObserver, getComputedStyle */

// Padrões de texto do AI Overview em vários idiomas
const AI_OVERVIEW_PATTERNS = [
  /übersicht mit ki/i, // de
  /ai overview/i, // en
  /prezentare generală generată de ai/i, // ro
  /AI による概要/, // ja
  /Обзор от ИИ/, // ru
  /AI 摘要/, // zh-TW
  /AI-overzicht/i, // nl
  /AI-oversigt/i, // da
  /Vista creada con IA/i, // es
  /Přehled od AI/i, // cz
  /Aperçu IA/i, // fr
  /résumé généré par ia/i, // fr
  /resumo de ia/i, // pt-BR
  /resumo da ia/i, // pt-BR
  /visão geral com ia/i, // pt
  /visão geral de ia/i, // pt
  /visão geral criada por ia/i // pt-BR
]

// Seletores DOM principais
const DOM_SELECTORS = {
  MAIN_BODY: 'div#rcnt',
  MAIN_BODY_MOBILE: 'div#center_col',
  HEADER_TABS: 'div#hdtb-sc > div',
  MAIN_ELEMENT: '[role="main"]',
  TABS_LIST: '[role="list"]',
  // Links de títulos dos resultados e links de correção ortográfica:
  // "Você quis dizer" e "Estes são resultados para" com spell=1,
  // "Pesquisar exatamente por" com nfpr=1
  NON_AI_CONTENT: 'a[href] h3, a[href*="spell=1"], a[href*="nfpr=1"]',
  // Seção "Pessoas também perguntaram" (data-initq guarda a busca) e suas perguntas
  PEOPLE_ALSO_ASK: '[data-initq], div.related-question-pair',
  // Toda seção "Coisas para saber" tem um título, mas só as não-IA têm conteúdo
  THINGS_TO_KNOW_TITLE: '[data-attrid^="lab/title/"], [data-attrid^="lab/cluster/title/"]',
  THINGS_TO_KNOW_CONTENT: '[data-attrid^="lab/content/"], [data-attrid^="lab/cluster/content/"]'
}

// Valores de CSS
const CSS_VALUES = {
  HIDDEN: 'none',
  HEADER_PADDING: '12px',
  MAIN_MARGIN: '24px'
}

// Marca blocos de IA ocultados por esta extensão para poder mostrá-los novamente
const HIDDEN_ATTR = 'data-aiob-hidden'
// Marca wrappers de resultado ocultos porque tudo dentro deles está oculto (ver syncResultWrapper)
const EMPTY_WRAPPER_ATTR = 'data-aiob-empty'

// Padrões de abas
const TAB_PATTERNS = {
  AI_MODE: /^AI Mode$/i
}

// O AI Mode é a vertical de busca udm=50 em qualquer idioma, então sua aba é
// encontrada pelo destino do link, não pelo rótulo ou posição
const AI_MODE_SELECTORS = {
  LINK: 'a[href*="udm="]',
  TAB: '[role="listitem"]'
}
const AI_MODE_UDM = '50'

// Controles de IA na caixa de busca: o botão do AI Mode e o botão "+" (adicionar
// arquivos, ferramentas, escolher modelo), o único controle ali que abre um menu
const SEARCH_BOX_SELECTORS = {
  FORM: 'form[role="search"]',
  AI_MODE_BUTTON: 'button',
  MENU_BUTTON: '[role="button"][aria-expanded][aria-controls]',
  SEARCH_FIELD: '[role="combobox"], textarea[name="q"], input[name="q"]',
  CONTROL: 'a[href], button, [role="button"]'
}

// O Google reescreve os estilos inline dos controles da caixa de busca conforme o
// usuário digita, o que desfaria um display: none inline; por isso eles são
// marcados e ocultados por uma regra de folha de estilo
const HIDDEN_CONTROL_ATTR = 'data-aiob-hidden-control'
// O slot do botão "+" no início da caixa de busca; quando presente, o Google elimina
// o padding interno de 20px habitual da caixa, então o slot é esvaziado e mantido
// como aquele padding
const PLUS_SLOT_ATTR = 'data-aiob-plus-slot'
const hiddenControlStyle = document.createElement('style')
hiddenControlStyle.textContent = `
  [${HIDDEN_CONTROL_ATTR}], [${PLUS_SLOT_ATTR}] > * { display: none !important; }
  [${PLUS_SLOT_ATTR}] { display: block !important; flex: none !important; width: 20px !important; }
`;
(document.head || document.documentElement).appendChild(hiddenControlStyle)

// Coluna de resultados: nunca ocultar isto nem nada que o contenha
const RESULTS_AREA_SELECTOR = '#center_col, #search, #rso'

const hidesResults = (el) => {
  return el.matches(RESULTS_AREA_SELECTOR) || !!el.querySelector(RESULTS_AREA_SELECTOR)
}

// Para cada título correspondente, verifica os dois possíveis contêineres div
function getAiContainerParent (startEl) {
  let el = startEl

  while (el && el.parentElement) {
    const parent = el.parentElement

    if (parent.id === 'rso') {
      // contêiner de resultados da busca
      return el
    }

    if (parent.id === 'rcnt') {
      // contêiner do banner tradicional
      return el
    }

    // Às vezes o Google envolve o AI Overview junto com conteúdo não-IA (a área de
    // resultados, cujos títulos podem ainda não ter carregado, ou a correção
    // ortográfica "Você quis dizer"), então para abaixo de qualquer pai que também
    // guarde conteúdo não-IA
    const nonAiContent = `${RESULTS_AREA_SELECTOR}, ${DOM_SELECTORS.NON_AI_CONTENT}`
    const holdsNonAiContent = [...parent.children].some((child) => {
      return child !== el && (child.matches(nonAiContent) || child.querySelector(nonAiContent))
    })
    if (holdsNonAiContent) {
      return el
    }

    el = parent
  }

  return startEl
}

function getResultBlock (startEl) {
  let el = startEl

  while (el && el.parentElement) {
    const parent = el.parentElement

    if (parent.parentElement?.id === 'rso') {
      return el
    }

    el = parent
  }
}

const getAiOverview = (mainBody) => {
  if (!mainBody) {
    return null
  }

  // O Overview geralmente carrega separadamente (folsrch), mas algumas páginas
  // (ex.: busca integrada do Firefox, client=firefox-b-*) o renderizam inline,
  // então também procura nós de conteúdo próprios dele
  const inner =
    mainBody.querySelector('[data-async-type="folsrch"]') ||
    mainBody.querySelector('[id^="folsrch"]') ||
    mainBody.querySelector('[data-subtree="aimc"]')

  if (inner) {
    const block = getAiContainerParent(inner)
    if (block) {
      return block
    }
  }

  // Fallback por padrões de texto do AI Overview em idiomas específicos: os
  // blocos com títulos correspondentes, acima dos resultados e sem resultados
  // dentro, já são ocultados por getAiOverviewTitleBlocks() no observer.
  return null
}

// Em algumas buscas o título do AI Overview fica numa caixa própria acima dos
// resultados, separado de seu corpo. Cobre também cabeçalhos "soltos" (h1–h3)
// cujo texto é exatamente um rótulo de AI Overview
const getAiOverviewTitleBlocks = (mainBody) => {
  if (!mainBody) {
    return []
  }

  return [...mainBody.querySelectorAll("h1, h2, h3, [role='heading']")]
    .filter((heading) => {
      return AI_OVERVIEW_PATTERNS.some((pattern) => {
        return pattern.test(heading.textContent.trim())
      })
    })
    .map(getAiContainerParent)
    // Somente caixas acima dos resultados: nunca #rso nem nada que o contenha
    .filter((block) => {
      return block.parentElement?.id === 'rcnt' && !hidesResults(block)
    })
}

// Alguns painéis trazem um rótulo "AI Overview" sobre conteúdo não-IA (ex.: o
// painel de página inteira de lugares), então nenhuma caixa pode ser ocultada sem
// levar o conteúdo junto; oculta apenas o rótulo, junto com seu ícone (qualquer
// coisa ao redor sem texto próprio). Apenas títulos que são exatamente o rótulo,
// nunca os que apenas o mencionam
const getStrayAiOverviewLabels = (mainBody) => {
  if (!mainBody) {
    return []
  }

  return [...mainBody.querySelectorAll("h1, h2, h3, [role='heading']")]
    .filter((heading) => {
      if (heading.closest(`[${HIDDEN_ATTR}]`)) {
        return false
      }
      const label = heading.textContent.trim()
      return AI_OVERVIEW_PATTERNS.some((pattern) => {
        return pattern.test(label) && label.replace(pattern, '').trim() === ''
      })
    })
    .map((heading) => {
      const label = heading.textContent.trim()
      let el = heading
      while (
        el.parentElement &&
        el.parentElement !== mainBody &&
        el.parentElement.textContent.trim() === label
      ) {
        el = el.parentElement
      }
      return el
    })
}

// Salva o display inline original para poder restaurá-lo (alguns wrappers usam
// display: contents)
const hideAiBlock = (el) => {
  if (!el.hasAttribute(HIDDEN_ATTR)) {
    el.setAttribute(HIDDEN_ATTR, el.style.display)
  }
  el.style.display = CSS_VALUES.HIDDEN
}

// O wrapper de um bloco de resultado (filho direto de #rso) mantém sua margem
// mesmo com tudo dentro oculto, o que empurra os resultados para baixo; oculta o
// wrapper enquanto não guardar nada visível e o mostra de volta quando guardar
const syncResultWrapper = (block) => {
  const wrapper = block.parentElement
  if (wrapper?.parentElement?.id !== 'rso') {
    return
  }

  const isEmpty = [...wrapper.children].every((child) => {
    return getComputedStyle(child).display === CSS_VALUES.HIDDEN
  })
  if (isEmpty && !wrapper.hasAttribute(EMPTY_WRAPPER_ATTR)) {
    wrapper.setAttribute(EMPTY_WRAPPER_ATTR, wrapper.style.display)
    wrapper.style.display = CSS_VALUES.HIDDEN
  } else if (!isEmpty && wrapper.hasAttribute(EMPTY_WRAPPER_ATTR)) {
    wrapper.style.display = wrapper.getAttribute(EMPTY_WRAPPER_ATTR)
    wrapper.removeAttribute(EMPTY_WRAPPER_ATTR)
  }
}

// A página carrega em pedaços, então um bloco ocultado antes dos resultados
// chegarem pode acabar os envolvendo; mostre-o de novo e deixe esta passada
// escolher um bloco menor
const restoreBlocksWithResults = () => {
  document.querySelectorAll(`[${HIDDEN_ATTR}]`).forEach((el) => {
    if (hidesResults(el) || el.querySelector('a[href] h3')) {
      el.style.display = el.getAttribute(HIDDEN_ATTR)
      el.removeAttribute(HIDDEN_ATTR)
    }
  })
}

const getThingsToKnow = () => {
  const thingsToKnow = document.querySelectorAll(DOM_SELECTORS.THINGS_TO_KNOW_TITLE)
  for (const el of thingsToKnow) {
    const block = getResultBlock(el)
    if (block) {
      return block
    }
  }
}

// Cada seção é o filho do elemento mais próximo que contém todos os títulos das seções
const getThingsToKnowSections = (titles) => {
  let list = titles[0].parentElement
  while (!titles.every((title) => {
    return list.contains(title)
  })) {
    list = list.parentElement
  }
  return titles.map((title) => {
    return [...list.children].find((child) => {
      return child.contains(title)
    })
  })
}

// Oculta as seções de IA, ou o bloco inteiro (incluindo o cabeçalho) se todas
// forem de IA
const hideThingsToKnow = (block) => {
  const titles = [...block.querySelectorAll(DOM_SELECTORS.THINGS_TO_KNOW_TITLE)]
  const sections = titles.length > 1 ? getThingsToKnowSections(titles) : [block]
  const aiSections = sections.filter((section) => {
    return !section.querySelector(DOM_SELECTORS.THINGS_TO_KNOW_CONTENT)
  })

  if (aiSections.length === sections.length) {
    block.style.display = CSS_VALUES.HIDDEN
    return
  }

  // Re-executado a cada mutação, então qualquer coisa ocultada antes de seu
  // conteúdo carregar é mostrada de novo
  block.style.display = ''
  sections.forEach((section) => {
    section.style.display = aiSections.includes(section) ? CSS_VALUES.HIDDEN : ''
  })
}

const isAiModeLink = (link) => {
  try {
    return new URL(link.href).searchParams.get('udm') === AI_MODE_UDM
  } catch {
    return false
  }
}

const getAiModeTabs = () => {
  const tabs = new Set()

  for (const link of document.querySelectorAll(AI_MODE_SELECTORS.LINK)) {
    if (isAiModeLink(link)) {
      tabs.add(link.closest(AI_MODE_SELECTORS.TAB) || link)
    }
  }

  // Fallback pelo rótulo em inglês, caso o destino do link mude
  const tabsList = document.querySelector(DOM_SELECTORS.TABS_LIST)?.children
  for (const tab of tabsList || []) {
    if (TAB_PATTERNS.AI_MODE.test(tab.innerText.trim())) {
      tabs.add(tab)
    }
  }

  return [...tabs]
}

const isAiModePage = () => {
  return new URLSearchParams(window.location.search).get('udm') === AI_MODE_UDM
}

// O botão do AI Mode na caixa de busca não tem destino de link, então é casado pelo
// rótulo. As abas do AI Mode trazem o rótulo no idioma da página, com o inglês
// como reserva
const getSearchBoxAiModeButtons = (form) => {
  const aiModeLabels = new Set()
  for (const link of document.querySelectorAll(AI_MODE_SELECTORS.LINK)) {
    const label = link.textContent.trim()
    if (label && isAiModeLink(link)) {
      aiModeLabels.add(label)
    }
  }

  return [...form.querySelectorAll(SEARCH_BOX_SELECTORS.AI_MODE_BUTTON)].filter((button) => {
    const label = (button.getAttribute('aria-label') || button.textContent).trim()
    return aiModeLabels.has(label) || TAB_PATTERNS.AI_MODE.test(label)
  })
}

// O botão "+": somente quando exatamente um controle na caixa de busca abre um menu
// e ele fica antes do campo de busca, para que outros botões pop-up nunca sejam
// tomados por ele
const getPlusButton = (form) => {
  const candidates = form.querySelectorAll(SEARCH_BOX_SELECTORS.MENU_BUTTON)
  const field = form.querySelector(SEARCH_BOX_SELECTORS.SEARCH_FIELD)
  if (candidates.length !== 1 || !field) {
    return null
  }

  const [plusButton] = candidates
  const isBeforeField = plusButton.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING
  return isBeforeField ? plusButton : null
}

// O slot inteiro do botão "+": o maior wrapper abaixo da linha que guarda o campo
// de busca. Somente se não guardar nada além do botão e seu menu; caso contrário, null
const getPlusSlot = (plusButton, form) => {
  let slot = plusButton
  while (
    slot.parentElement &&
    slot.parentElement !== form &&
    !slot.parentElement.querySelector(SEARCH_BOX_SELECTORS.SEARCH_FIELD)
  ) {
    slot = slot.parentElement
  }
  if (slot === plusButton || slot.parentElement === form) {
    return null
  }

  const menu = document.getElementById(plusButton.getAttribute('aria-controls'))
  const holdsOtherControls = [...slot.querySelectorAll(SEARCH_BOX_SELECTORS.CONTROL)].some(
    (control) => {
      return !plusButton.contains(control) && !menu?.contains(control)
    }
  )
  return holdsOtherControls ? null : slot
}

// Re-verificado a cada passada: marcas em qualquer coisa que não se qualifique mais
// são removidas, então uma mudança no layout do Google mostra os controles de novo
// em vez de ocultá-los para sempre
const hideSearchBoxAi = () => {
  const form = document.querySelector(SEARCH_BOX_SELECTORS.FORM)
  // Deixa a própria caixa de busca do AI Mode em paz quando o usuário está no AI Mode
  if (!form || isAiModePage()) {
    return
  }

  const plusButton = getPlusButton(form)
  const plusSlot = plusButton && getPlusSlot(plusButton, form)
  const hidden = new Set([...getSearchBoxAiModeButtons(form), plusButton].filter(Boolean))

  form.querySelectorAll(`[${HIDDEN_CONTROL_ATTR}]`).forEach((el) => {
    if (!hidden.has(el)) {
      el.removeAttribute(HIDDEN_CONTROL_ATTR)
    }
  })
  form.querySelectorAll(`[${PLUS_SLOT_ATTR}]`).forEach((el) => {
    if (el !== plusSlot) {
      el.removeAttribute(PLUS_SLOT_ATTR)
    }
  })

  hidden.forEach((el) => {
    el.setAttribute(HIDDEN_CONTROL_ATTR, '')
  })
  plusSlot?.setAttribute(PLUS_SLOT_ATTR, '')
}

const observer = new MutationObserver(() => {
  // A cada mutação no documento, verifica se há um AI Overview para ocultar
  const mainBody =
    document.querySelector(DOM_SELECTORS.MAIN_BODY) ||
    document.querySelector(DOM_SELECTORS.MAIN_BODY_MOBILE)

  restoreBlocksWithResults()

  const aiOverview = getAiOverview(mainBody)

  // Oculta o AI Overview
  if (aiOverview && !hidesResults(aiOverview)) {
    hideAiBlock(aiOverview)
  }
  getAiOverviewTitleBlocks(mainBody).forEach(hideAiBlock)
  getStrayAiOverviewLabels(mainBody).forEach(hideAiBlock)

  // Restaura o padding após as abas do cabeçalho
  const headerTabs = document.querySelector(DOM_SELECTORS.HEADER_TABS)
  if (headerTabs) {
    headerTabs.style.paddingBottom = CSS_VALUES.HEADER_PADDING
  }

  const mainElement = document.querySelector(DOM_SELECTORS.MAIN_ELEMENT)
  if (mainElement) {
    mainElement.style.marginTop = CSS_VALUES.MAIN_MARGIN
  }

  // Oculta "Pessoas também perguntaram"; suas respostas são AI Overviews
  document.querySelectorAll(DOM_SELECTORS.PEOPLE_ALSO_ASK).forEach((el) => {
    const block = getResultBlock(el) || el
    block.style.display = CSS_VALUES.HIDDEN
    syncResultWrapper(block)
  })

  // Oculta "Coisas para saber"
  const thingsToKnow = getThingsToKnow()
  if (thingsToKnow) {
    hideThingsToKnow(thingsToKnow)
    syncResultWrapper(thingsToKnow)
  }

  // Oculta a aba do AI Mode
  getAiModeTabs().forEach((tab) => {
    tab.style.display = CSS_VALUES.HIDDEN
  })

  // Oculta os botões de IA (AI Mode e "+") na caixa de busca
  hideSearchBoxAi()
})

observer.observe(document, {
  childList: true,
  subtree: true
})
