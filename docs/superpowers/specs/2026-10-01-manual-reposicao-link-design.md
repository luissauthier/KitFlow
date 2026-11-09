# Design: vínculo manual de reposição

**Data:** 2026-10-01
**Status:** aprovado (brainstorming)

## Objetivo

Permitir associar (e limpar) um pedido como **reposição de** outro pedido na **criação** e na **edição**, sem depender só do botão **Nova reposição**. O banner “Reposição / derivado do pedido …” continua baseado em `pedidoOriginalId`.

## Decisões

| Tema | Escolha |
|------|---------|
| Onde | Criação e edição |
| Como escolher | Busca/autocomplete + aceitar código colado |
| Ao vincular | Sugerir campos no estilo do botão Nova reposição (editável) |
| UI | Campo opcional “Reposição de…” (abordagem 1) |

## Comportamento do campo

- Label: **Reposição de…** (opcional).
- Digitar código (`PED-0002`) ou trecho do nome do projeto → sugestões (código + projeto).
- Aceitar colar código e confirmar (escolher na lista, Enter, ou blur com match único).
- Limpar (×) remove só o vínculo (`pedidoOriginalId`).
- Não pode apontar para o próprio pedido.
- Pedido inexistente → erro ao salvar.
- Pedidos arquivados entram na busca.

## Sugestões ao escolher o original

Alinhado ao botão **Nova reposição** (`duplicateOrder` com `asReposicao`):

| Campo | Sugestão |
|-------|----------|
| Nome do projeto | `Reposição — {nomeProjeto do original}` |
| Descrição | `Reposição do pedido {codigoPedido}.` |
| Serviço | tipo com `slug === 'reposicao'` se existir no catálogo ativo |
| Quantidade | `min(quantidade do original, 5)` |

- Aplicar na **criação** e na **edição** ao escolher / trocar o original.
- Campos permanecem editáveis depois.
- **Não** copiar automaticamente malharia, time, peças ou extras (o pedido já está sendo montado ou já existe).
- Limpar o vínculo **não** reverte nome / descrição / serviço / quantidade.
- Trocar o original **reaplica** as sugestões acima.

## Persistência

- Reutilizar `Order.pedidoOriginalId` (sem migração de schema).
- **Criação:** passar `pedidoOriginalId` no `create`.
- **Edição:** incluir `pedidoOriginalId?: string` em `OrderEditableFields` / `updateOrderFields` (`undefined` limpa o vínculo).
- Histórico (`updated`): “Vínculo de reposição: PED-XXXX” / “Vínculo de reposição removido” / “Vínculo de reposição alterado: … → …”.
- Botão **Nova reposição** permanece inalterado.

## Componentes previstos

| Peça | Papel |
|------|--------|
| `OrderOriginalPicker` (novo) | Busca + seleção + limpar; reutilizado no wizard e no editar |
| `NewOrderPage` | Campo na etapa inicial; aplica sugestões; salva `pedidoOriginalId` |
| `OrderDetailPage` | Campo no modo edição; aplica sugestões; salva via `updateOrderFields` |
| `services/orders.ts` | Aceitar `pedidoOriginalId` em `updateOrderFields` |

## Critérios de sucesso

1. Criar pedido “na mão”, vincular a `PED-0002`, ver banner com link após salvar.
2. Editar pedido sem vínculo, escolher original → sugestões + banner após salvar.
3. Limpar vínculo na edição → banner some; nome/serviço permanecem.
4. Código inválido ou auto-referência → erro claro, sem salvar.

## Fora de escopo

- Alterar o fluxo do botão **Nova reposição**.
- Copiar peças/extras ao vincular manualmente.
- Cadeia de reposição (A→B→C) com UI especial — só um `pedidoOriginalId`.
- Impedir vincular a outro pedido que já é reposição.
