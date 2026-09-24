import { repositories } from '@/repositories';
import { calculateOrderPriceForClient } from '@/services/pricingResolve';
import type { Order, OrderInput, Priority, ServiceType } from '@/types';
import { todayDateInput } from '@/utils';

export type OrderEditableFields = {
  malhariaId: string;
  timeId: string;
  nomeProjeto: string;
  descricao?: string;
  dataPedido: string;
  prazo?: string;
  quantidade: number;
  tipoServicoId: string;
  prioridade: Priority;
  observacoes?: string;
};

export async function updateOrderFields(
  order: Order,
  fields: OrderEditableFields,
): Promise<Order> {
  const nomeProjeto = fields.nomeProjeto.trim();
  if (!fields.malhariaId) throw new Error('Malharia é obrigatória.');
  if (!fields.timeId) throw new Error('Time é obrigatório.');
  if (!nomeProjeto) throw new Error('Nome do projeto é obrigatório.');
  if (!fields.dataPedido) throw new Error('Data do pedido é obrigatória.');
  if (!fields.tipoServicoId) throw new Error('Serviço é obrigatório.');
  if (!Number.isFinite(fields.quantidade) || fields.quantidade < 1) {
    throw new Error('Quantidade deve ser pelo menos 1.');
  }

  const team = await repositories.teams.getById(fields.timeId);
  if (!team) throw new Error('Time não encontrado.');
  if (team.malhariaId !== fields.malhariaId) {
    throw new Error('O time selecionado não pertence à malharia.');
  }

  const serviceEntity = await repositories.serviceTypes.getById(fields.tipoServicoId);
  if (!serviceEntity) throw new Error('Serviço não encontrado.');

  const pricingDriversChanged =
    fields.malhariaId !== order.malhariaId ||
    fields.tipoServicoId !== order.tipoServicoId ||
    fields.quantidade !== order.quantidade;

  const payload: Partial<OrderInput> = {
    malhariaId: fields.malhariaId,
    timeId: fields.timeId,
    nomeProjeto,
    descricao: fields.descricao?.trim() || undefined,
    dataPedido: fields.dataPedido,
    prazo: fields.prazo || undefined,
    quantidade: fields.quantidade,
    tipoServicoId: fields.tipoServicoId,
    prioridade: fields.prioridade,
    observacoes: fields.observacoes?.trim() || undefined,
    revisoesIncluidas: serviceEntity.revisoesIncluidas,
  };

  if (pricingDriversChanged) {
    const [override, extras] = await Promise.all([
      repositories.malhariaPrices.getOverride(fields.malhariaId, fields.tipoServicoId),
      repositories.orderExtras.getByOrder(order.id),
    ]);
    const extrasForCalc = extras.map((item) => ({
      label: `${item.nome} × ${item.quantidade}`,
      amount: item.valorUnitario * item.quantidade,
    }));
    const calc = calculateOrderPriceForClient(serviceEntity, fields.quantidade, override, {
      descontoValor: order.descontoValor,
      descontoPercent: order.descontoPercent,
      acrescimos: order.acrescimos,
      extras: extrasForCalc,
    });
    payload.valorCalculado = calc.valorCalculado;
    payload.valorFinal = calc.valorFinal;
    if (order.motivoAjuste) {
      payload.motivoAjuste = undefined;
    }
  }

  return repositories.orders.update(order.id, payload);
}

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
