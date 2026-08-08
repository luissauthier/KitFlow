import { repositories } from '@/repositories';
import { calculateOrderPriceForClient } from '@/services/pricingResolve';
import type { Order, OrderInput, ServiceType } from '@/types';
import { todayDateInput } from '@/utils';

export async function duplicateOrder(
  source: Order,
  options: { copyPlayers?: boolean; asReposicao?: boolean } = {},
): Promise<Order> {
  const service = await repositories.serviceTypes.getById(source.tipoServicoId);
  let tipoServicoId = source.tipoServicoId;
  let serviceEntity: ServiceType | undefined = service;

  if (options.asReposicao) {
    const reposicao = (await repositories.serviceTypes.getActive()).find(
      (s) => s.slug === 'reposicao',
    );
    if (reposicao) {
      tipoServicoId = reposicao.id;
      serviceEntity = reposicao;
    }
  }

  if (!serviceEntity) throw new Error('Serviço do pedido original não encontrado.');

  const override = await repositories.malhariaPrices.getOverride(
    source.malhariaId,
    tipoServicoId,
  );
  const sourceExtras = options.asReposicao
    ? []
    : await repositories.orderExtras.getByOrder(source.id);
  const extrasForCalc = sourceExtras.map((item) => ({
    label: `${item.nome} × ${item.quantidade}`,
    amount: item.valorUnitario * item.quantidade,
  }));
  const calc = calculateOrderPriceForClient(serviceEntity, source.quantidade, override, {
    extras: extrasForCalc,
  });

  const input: OrderInput = {
    malhariaId: source.malhariaId,
    timeId: source.timeId,
    nomeProjeto: options.asReposicao
      ? `Reposição — ${source.nomeProjeto}`
      : `${source.nomeProjeto} (cópia)`,
    descricao: options.asReposicao
      ? `Reposição do pedido ${source.codigoPedido}.`
      : source.descricao,
    dataPedido: todayDateInput(),
    prazo: undefined,
    quantidade: options.asReposicao ? Math.min(source.quantidade, 5) : source.quantidade,
    tipoServicoId,
    status: 'novo',
    prioridade: source.prioridade,
    valorCalculado: calc.valorCalculado,
    descontoValor: 0,
    descontoPercent: 0,
    acrescimos: 0,
    valorFinal: calc.valorFinal,
    valorPago: 0,
    situacaoPagamento: 'pendente',
    observacoes: source.observacoes,
    pedidoOriginalId: source.id,
    revisoesIncluidas: serviceEntity.revisoesIncluidas,
    revisoesUtilizadas: 0,
  };

  // Recalculate if reposicao qty changed
  if (options.asReposicao) {
    const again = calculateOrderPriceForClient(serviceEntity, input.quantidade, override);
    input.valorCalculado = again.valorCalculado;
    input.valorFinal = again.valorFinal;
  }

  const created = await repositories.orders.create(input);

  await repositories.orderChecklist.ensureForOrder(created.id);

  if (options.copyPlayers) {
    const pieces = await repositories.playerPieces.getByOrder(source.id);
    if (pieces.length > 0) {
      await repositories.playerPieces.replaceForOrder(
        created.id,
        pieces.map(({ nome, numero, tamanho, quantidade, observacao, ordem }) => ({
          nome,
          numero,
          tamanho,
          quantidade,
          observacao,
          ordem,
        })),
      );
    }
  }

  if (!options.asReposicao && sourceExtras.length > 0) {
    await repositories.orderExtras.replaceForOrder(
      created.id,
      sourceExtras.map(({ extraId, nome, valorUnitario, quantidade, ordem }) => ({
        extraId,
        nome,
        valorUnitario,
        quantidade,
        ordem,
      })),
    );
  }

  await repositories.orderHistory.add({
    pedidoId: created.id,
    tipo: 'created',
    mensagem: options.asReposicao
      ? `Reposição criada a partir de ${source.codigoPedido}.`
      : `Pedido duplicado a partir de ${source.codigoPedido}.`,
  });

  return created;
}
