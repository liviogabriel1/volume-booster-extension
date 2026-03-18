# 🔊 Volume Booster — Extensão para Chrome

Extensão para Chrome que permite aumentar o volume do navegador **além de 100%**, chegando até **600%**. Usa a [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) para interceptar elementos de áudio e vídeo e aplicar um ganho de volume diretamente no navegador, sem modificar o site.

---

## Funcionalidades

- Slider de volume de **10% a 600%** com step de 0.5
- Presets rápidos: 50%, 100%, 200%, 400%, 600%
- **Toggle liga/desliga** — desativa o boost sem perder o nível salvo
- Volume salvo **por aba** — cada aba tem seu próprio nível
- Funciona com YouTube, Twitch, Spotify Web, e qualquer site com `<audio>` ou `<video>`
- Detecta elementos de mídia adicionados dinamicamente (SPAs, players lazy-loaded)
- Indicador de status no popup: informa se a página é compatível e quantos elementos foram detectados

---

## Instalação

### 1. Gerar os ícones (opcional)

Abra o arquivo `tools/create-icons.html` no Chrome, baixe os três ícones e salve-os na pasta `icons/` da extensão.

> Sem ícones, o Chrome exibe o ícone padrão de quebra-cabeça. A extensão funciona normalmente.

### 2. Carregar a extensão no Chrome

1. Acesse `chrome://extensions/` na barra de endereços
2. Ative o **Modo do desenvolvedor** (toggle no canto superior direito)
3. Clique em **"Carregar sem compactação"**
4. Selecione esta pasta (`volume-booster-extension`)

A extensão aparecerá na barra de ferramentas. Clique no ícone para abrir o popup.

---

## Como funciona

```
Popup ──────────────────────────────────────────────► Content Script
  │  SET_STATE { volume, enabled }                         │
  │◄─────────────────────────────────────────────────────  │
  │  GET_STATUS { detectedCount, boostedCount, enabled }   │
  │                                                         │
  └──► Background Service Worker                            │
            │  GET_TAB_ID                                   │
            └─────────────────────────────────────────────► │
```

1. **`content.js`** é injetado em páginas `http`/`https` após o DOM carregar (`document_idle`).
2. Ao detectar um `<audio>` ou `<video>`, cria um `AudioContext` compartilhado (criado dentro do primeiro gesto do usuário, respeitando a política de autoplay do Chrome) e conecta um `GainNode`.
3. O **popup** lê o volume salvo para a aba atual e atualiza a UI. Quando o usuário move o slider, envia `SET_STATE` para o content script com debounce de 80ms.
4. O **background service worker** expõe o tab ID ao content script e limpa o storage quando uma aba é fechada.
5. O volume é salvo por aba em `chrome.storage.local` com chaves no formato `volumeBooster.volume.{tabId}`.

---

## Estrutura

```
volume-booster-extension/
├── manifest.json        # Configuração da extensão (Manifest V3)
├── background.js        # Service worker — broker de tab ID e limpeza de storage
├── content.js           # Injetado nas páginas — gerencia AudioContext e GainNode
├── popup.html           # Interface do popup
├── popup.js             # Lógica do popup
├── _locales/
│   ├── pt_BR/messages.json
│   └── en/messages.json
├── tools/
│   └── create-icons.html  # Utilitário para gerar os ícones (uso único)
└── README.md
```

---

## Limitações conhecidas

- **DRM / MSE** — Sites como Netflix e Disney+ usam pipelines de áudio protegidos. O boost não funciona nessas páginas; o popup exibe "Nenhum elemento detectado".
- **Páginas do Chrome** — `chrome://`, `about:`, extensões e PDFs não aceitam content scripts. O popup indica "Não disponível nesta página".
- **Distorção** — Volumes muito acima de 100% podem causar clipping dependendo da fonte de áudio.

---

## Aviso

Volumes acima de 100% podem distorcer o áudio. Use com moderação.
