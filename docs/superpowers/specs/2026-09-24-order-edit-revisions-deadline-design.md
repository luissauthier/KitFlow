# Design: editar pedido, revisões livres e prazo pós-entrega

**Data:** 2026-09-24  
**Status:** aprovado (brainstorming)

## Objetivo

Três melhorias no fluxo de pedidos do KitFlow:

1. Revisões sem cota obrigatória (sem `X/Y` nem aviso de excesso).
2. Edição de dados do pedido (malharia, time, datas, quantidade, etc.) no detalhe e via atalho na lista.
3. Ocultar alerta de prazo na lista quando o pedido estiver **Entregue**.

## Decisões

| Tema | Escolha |
|------|---------|
| Revisões | Opção B — só contagem feita (`N revisões`), sem limite na UX |
| Onde editar | Opção C — detalhe + lápis na lista |
| Abordagem de UI | Opção 1 — formulário no detalhe; lista abre `?edit=1` |
| Preço ao editar | Opção A — recalcular automaticamente ao salvar |

## 1. Revisões livres

### Comportamento

- Continua possível registrar, editar e remover revisões com descrição.
- Badge no detalhe: **“N revisões”** (sem denominador `incluídas`).
- Remover toast de “Revisões excedidas” e tons danger/warning baseados em cota.
- Histórico: `Revisão registrada: …` (sem `2/3`). Mensagens de remoção sem referência a `X/Y`.

### Fora de escopo neste ciclo

- Campo `revisoesIncluidas` permanece no modelo/serviço/pedido (evita migração).
- Tela **Serviços e preços** mantém o campo “Revisões incluídas” por enquanto; deixa de afetar a UX do pedido.

### Critério de sucesso

Qualquer quantidade de revisões é válida; a UI do pedido não sugere limite.

## 2. Editar pedido

### Onde

- **Detalhe:** botão **Editar** alterna o card de dados para formulário.
- **Lista:** ícone lápis na coluna Ações → `/orders/:id?edit=1` (abre já em modo edição).
- **Cancelar:** volta ao modo leitura e remove `edit` da query string se presente.

### Campos editáveis

- Nome do projeto, descrição, malharia, time (filtrado pela malharia), tipo de serviço, quantidade, data do pedido, prazo, prioridade, observações.

### Fora do formulário de edição (já existentes)

- Status e pagamento continuam nos selects atuais do detalhe.

### Recálculo de preço

Ao salvar, se quantidade, serviço ou malharia (override de preço) mudarem:

- Recalcular `valorCalculado` / descontos / acréscimos / `valorFinal` com a **mesma lógica da criação**.
- Manter linhas de extras do pedido e incluí-las no total como hoje.
- Registrar evento de histórico `updated` com resumo do que mudou.

### Validações

- Time deve pertencer à malharia selecionada.
- Quantidade ≥ 1.
- Obrigatórios alinhados à criação: malharia, time, serviço, projeto, data do pedido.

### Critério de sucesso

Dá para corrigir malharia/time/datas/peças após a criação, pela lista ou pelo detalhe, com preço coerente após salvar.

## 3. Alerta de prazo pós-entrega

### Regra

Na lista de Pedidos (`OrdersPage`), o badge de prazo (`≤ 3 dias`, `Atrasado`, `No prazo`) **não é renderizado** se `status === 'entregue'`.

- A data do pedido permanece visível.
- Outros status mantêm o badge como hoje.

### Escopo

- Apenas a lista de pedidos (onde o problema foi reportado).
- Dashboard “próximos prazos” já filtra status ativos; sem mudança.

### Implementação sugerida

```ts
order.prazo && order.status !== 'entregue'
```

### Critério de sucesso

Pedido **Entregue** com prazo próximo/passado não mostra alerta de dias na lista.

## Arquitetura / componentes tocados (previsto)

| Área | Arquivos / pontos |
|------|-------------------|
| Prazo | `src/features/orders/OrdersPage.tsx`, opcionalmente helper em `deadline.ts` |
| Revisões UX | `src/features/orders/OrderDetailPage.tsx` |
| Edição | `OrderDetailPage.tsx` (+ possível extrair formulário reutilizando padrões de `NewOrderPage` / `services/orders`) |
| Lista atalho | `OrdersPage.tsx` (botão lápis → rota com `?edit=1`) |
| Preço | Reutilizar `src/services/orders.ts` (ou equivalente já usado na criação) |

Sem mudança de schema SQLite/IndexedDB neste ciclo.

## Erros e edge cases

- Malharia trocada com time antigo inválido: limpar/forçar novo time antes de salvar.
- Pedido arquivado: edição permitida (mesmas regras), salvo se o produto já bloquear ações em arquivados — seguir comportamento atual de outras ações.
- Falha no recálculo/override: toast de erro; não persistir metade do formulário.

## Fora de escopo

- Remover `revisoesIncluidas` do modelo de dados.
- Edição inline na tabela.
- Modal de edição na lista.
- Alterar dashboard de prazos.
- Cobrança automática por revisão extra.

## Testes manuais sugeridos

1. Pedido entregue com prazo em ≤3 dias → lista sem badge de alerta.
2. Registrar 0, 3 e 5 revisões → badge só “N revisões”, sem aviso de excesso.
3. Na lista, lápis → detalhe em modo edição.
4. Trocar malharia/time/qtd → salvar → valor recalculado e histórico `updated`.
5. Cancelar edição → sem persistir; query `edit` limpa.
