# Google IA Overview Blocker

Extensão para **Chrome** e **Safari** que oculta os resultados e recursos de IA das
páginas de busca do Google:

- **AI Overview / Resumo de IA** — bloco completo, títulos soltos e rótulos "órfãos"
  sobre conteúdo não-IA;
- **"Pessoas também perguntaram"** — cujas respostas expandem AI Overviews;
- Seções de IA em **"Coisas para saber"** (Things to know);
- **Aba e botões do AI Mode**, incluindo o botão **"+"** na caixa de busca.

O script injeta um `MutationObserver`, então funciona com o carregamento progressivo
das buscas (inclusive quando o Google reescreve a página em novo client-side
navigation). Blocos que acabem envolvendo resultados reais são restaurados
automaticamente — a extensão nunca esconde os resultados orgânicos.

Baseado no script de referência [`content.js` do
Google_AI_Overviews_Blocker](https://github.com/zbarnz/Google_AI_Overviews_Blocker)
(MIT, © 2026 Zach B), com acréscimos para rótulos em português e empacotamento
Chrome/Safari.

## Estrutura

```
manifest.json   # Manifest V3 (funciona no Chrome e no Safari)
content.js      # script de conteúdo injetado nas buscas do Google
icons/          # ícones 16/32/48/128 px
Makefile        # gera os pacotes (zip do Chrome e projeto Xcode do Safari)
tools/          # gerador dos ícones (Python puro)
```

## Gerar as versões da extensão

```sh
make            # ícones + zip do Chrome + projeto Xcode do Safari (se houver Xcode)
make icons      # regenera os ícones PNG
make chrome     # gera dist/google-ia-overview-blocker-chrome-<versão>.zip
make safari     # empacota para Safari no macOS via xcrun (requer macOS + Xcode)
make safari-ios # empacota para Safari no iOS via xcrun (requer macOS + Xcode)
make clean      # remove dist/, build/ e icons/
```

A versão do pacote vem de `manifest.json`. O zip do Chrome pode ser carregado em
`chrome://extensions`; os projetos gerados em `build/safari` (macOS) e
`build/safari-ios` (iOS) são abertos no Xcode — clique em **Run** para instalar a
extensão no Safari.

## Instalação no Chrome

1. Abra `chrome://extensions`.
2. Ative o **Modo de desenvolvedor** (canto superior direito).
3. Clique em **Carregar sem compactação** e selecione esta pasta do projeto
   (a que contém `manifest.json`), ou o zip gerado por `make chrome`.
4. Faça uma busca no Google — os blocos de IA somem.

## Instalação no Safari

### Opção A — instalação temporária (sem Xcode, macOS)

1. Vá em **Safari > Configurações > Desenvolvedor** (ative antes
   "Mostrar recursos para desenvolvedores web" em Configurações > Avançado, se preciso).
2. Marque **Permitir extensões não assinadas** (redefinido ao fechar o Safari).
3. Clique em **Adicionar Extensão Temporária…** e selecione esta pasta do projeto
   (ou o zip de `dist/`).
4. A extensão aparece na aba **Extensões** das Configurações; ative-a.

> Extensões temporárias são removidas após 24 h ou ao sair do Safari. Para uso
> permanente, use a Opção B.

### Opção B — pacote permanente via Xcode (macOS)

No Mac, com o Xcode instalado:

```sh
make safari
```

O tool cria um projeto Xcode que empacota esta extensão num app contêiner; abra o
projeto gerado e clique em **Run** para instalá-la no Safari. Para distribuir, é
necessário fazer parte do Apple Developer Program e publicar via App Store Connect.

### Opção C — iPhone/iPad (iOS)

```sh
make safari-ios
```

1. Abra o projeto gerado em `build/safari-ios` no Xcode.
2. Selecione um iPhone (ou simulador) como destino e clique em **Run**. Para usar um
   dispositivo físico, configure um Apple ID nas *Signing & Capabilities* do Xcode
   (conta gratuita basta; o provisioning expira em 7 dias).
3. O app contêiner precisa abrir uma vez para a extensão ser registrada no Safari —
   depois pode fechá-lo.
4. No iPhone, vá em **Ajustes > Safari > Extensões** e habilite **Google IA Overview
   Blocker**.
5. Faça uma busca no Google — os blocos de IA somem.

## Personalização

- **Idiomas**: adicione padrões de rótulo do AI Overview em `AI_OVERVIEW_PATTERNS`
  (`content.js`). Já incluídos: en, de, es, fr, pt-BR, ro, ja, ru, zh-TW, nl, da, cz.
- **Mais domínios TLD**: acrescente entradas em `content_scripts[].matches`
  (`manifest.json`) — o padrão cobre `google.com`, `google.com.br` e ~20 outros TLDs.

## Limitações conhecidas

- A detecção por texto depende dos rótulos traduzidos; seletores estruturais
  (`folsrch`, `aimc`) cobrem a maioria dos layouts atuais do Google.
- O Google altera layout com frequência; ajustes podem ser necessários com o tempo.

## Licença

MIT — ver [LICENSE](LICENSE). Contém código derivado de
[zbarnz/Google_AI_Overviews_Blocker](https://github.com/zbarnz/Google_AI_Overviews_Blocker)
(© 2026 Zach B).