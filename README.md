# UniformFlow

Sistema local para gerenciar design, personalização e graduação de uniformes esportivos para malharias.

Persistência 100% no navegador (IndexedDB via Dexie). Sem backend nesta etapa.

## Requisitos

- Node.js 20+ (recomendado 22)
- npm 10+

## Instalação

```bash
npm install
```

## Desenvolvimento

```bash
npm run dev
```

Abra o endereço exibido no terminal (geralmente `http://localhost:5173`).

Rotas usam HashRouter, por exemplo:

- `#/dashboard`
- `#/orders`
- `#/orders/new`
- `#/malharias`
- `#/teams`
- `#/services`
- `#/settings`

## Build de produção

```bash
npm run build
npm run preview
```

## Scripts

| Script | Descrição |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Typecheck + build estático |
| `npm run preview` | Preview do build |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |
| `npm run verify:pricing` | Valida os 5 cálculos padrão |
| `npm run verify:flow` | Valida Malharia → Time → Pedido no IndexedDB |

## O que já está pronto (local)

- Wizard de novo pedido, jogadores/CSV, Kanban, financeiro
- Arquivos/modelo final, checklist, timer, reposição
- Serviços extras (catálogo + no pedido), relatórios, prazos
- Arquivar/restaurar, busca global, tema claro/escuro
- Backup/restore JSON e ZIP

Rotas úteis:

- `#/orders/new` — wizard
- `#/orders/board` — Kanban
- `#/finance` — Financeiro
- `#/reports` — Relatórios
- `#/services` — Serviços e extras
- `#/settings` — Backup, tema, tamanhos, checklist, seed demo

Atalhos: `/` busca · `n` novo pedido · `g` depois `d/o/b/m/t/f/r/s` para navegar

## Arquitetura

```
UI (pages/features/components)
  → hooks
    → services (pricing, validation)
      → repositories (interfaces)
        → IndexedDB (Dexie)
```

A interface não depende diretamente do IndexedDB. Futuramente a implementação Dexie pode ser trocada por Supabase mantendo as mesmas interfaces de repository.

## Persistência

Dados locais no IndexedDB:

- malharias (+ preços personalizados)
- times
- serviços/preços
- pedidos (+ checklist, histórico, tempo, arquivos)
- jogadores/peças
- configurações

No primeiro acesso o sistema cria automaticamente:

- configurações padrão
- os 5 tipos de serviço com preços iniciais
- template de checklist

Os valores de preço **não** ficam hardcoded na regra de negócio. O motor de cálculo lê a configuração salva do serviço (ou override da malharia).

## Deploy no GitHub Pages

1. Publique o repositório no GitHub.
2. Em **Settings → Pages**, selecione a source **GitHub Actions**.
3. Faça push na branch `main`.

O workflow `.github/workflows/deploy.yml` faz o build com:

```text
VITE_BASE_PATH=/{nome-do-repositorio}/
```

Como o app usa `HashRouter`, refresh em rotas profundas funciona sem configuração especial de servidor.

Se o repositório se chamar `KitFlow`, a URL será algo como:

`https://<usuario>.github.io/KitFlow/#/dashboard`

## Fluxo mínimo recomendado

1. Cadastre uma **Malharia**
2. Cadastre um **Time** vinculado
3. (Opcional) ajuste preços em **Serviços e preços**
4. Crie um **Pedido** pelo wizard (`#/orders/new`)
5. No detalhe, adicione jogadores, extras, arquivos e checklist
6. Atualize status (detalhe ou Kanban) e acompanhe o histórico
7. Exporte backup em **Configurações**

## Observações

- Os dados ficam apenas neste navegador.
- Use **Configurações** para backup/restore e seed demo.
- Especificação completa: `PROJECT_SPEC.md`.
- Roadmap: `ROADMAP.md`.
