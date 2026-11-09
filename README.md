# KitFlow

Sistema local para gerenciar design, personalização e graduação de uniformes esportivos para malharias.

## Persistência

| Ambiente | Backend |
| --- | --- |
| **Local (`npm run dev`)** | API Node + **SQLite** em `server/data/kitflow.sqlite` |
| **GitHub Pages** | IndexedDB no navegador (sem servidor) |

Arquivos de pedido no modo local ficam em `server/data/files/`.

## Requisitos

- Node.js 20+ (recomendado 22)
- npm 10+

## Instalação

```bash
npm install
```

## Desenvolvimento (recomendado)

### Atalho (Windows)

Dê dois cliques em:

- `KitFlow.bat` — sobe API + UI e abre o navegador (mostra o log; feche a janela para encerrar)
- `KitFlow-silent.vbs` — mesma coisa, sem janela preta (para ver erros, use o `.bat`)

Pode criar um atalho na área de trabalho apontando para o `.bat` ou o `.vbs`.

### Pelo terminal

```bash
npm run dev
```

Sobe juntos:

- API em `http://localhost:8787`
- UI em `http://localhost:5173` (proxy `/api` → API)

A sidebar mostra **Persistência local · SQLite**.

### Migrar dados do Pages para o local

1. No Pages: **Configurações → Exportar backup** (JSON).
2. No local (`npm run dev`): **Configurações → Importar backup**.
3. Continue trabalhando no local; o arquivo `server/data/kitflow.sqlite` é a fonte da verdade (copie/backup desse arquivo também).

### Só UI com IndexedDB (legado)

```bash
npm run dev:indexeddb
```

Force com `VITE_DATA_BACKEND=indexeddb`.

## Build / Pages

```bash
npm run build
```

O build de produção usa IndexedDB (`.env.production`). O workflow do GitHub Pages continua igual.

## Scripts

| Script | Descrição |
| --- | --- |
| `npm run dev` | API SQLite + Vite |
| `npm run dev:api` | Só a API |
| `npm run dev:web` | Só o Vite (precisa da API no ar) |
| `npm run dev:indexeddb` | Vite sem API (IndexedDB) |
| `npm run build` | Typecheck + build estático |
| `npm run preview` | Preview do build |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |
| `npm run verify:pricing` | Valida os 5 cálculos padrão |
| `npm run verify:flow` | Valida fluxo no IndexedDB |

## Arquitetura

```
UI (pages/features/components)
  → hooks / services
    → repositories (interfaces)
      → http/*  → API local → SQLite
      → indexeddb/* → Dexie (Pages)
```

## Fluxo mínimo recomendado

1. Cadastre uma **Malharia**
2. Cadastre um **Time** vinculado
3. (Opcional) ajuste preços em **Serviços e preços**
4. Crie um **Pedido** pelo wizard (`#/orders/new`)
5. No detalhe, adicione jogadores, extras, arquivos e checklist
6. Atualize status e exporte backup em **Configurações**

## Observações

- No local, limpar cache do navegador **não** apaga o SQLite.
- Faça backup do `.sqlite` ou exporte JSON com frequência.
- Spec: `PROJECT_SPEC.md` · Roadmap: `ROADMAP.md`.
