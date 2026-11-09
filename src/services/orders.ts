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
  camisetasQty?: number;
  calcoesQty?: number;
  moldesAdicionaisQty?: number;
  moldesAdicionaisDescricao?: string;
  calcoesOnly?: boolean;
  isReposicao?: boolean;
  tipoServicoId: string;
  prioridade: Priority;
  observacoes?: string;
  /** `undefined` limpa o vínculo de reposição */
  pedidoOriginalId?: string;
};

export type ReposicaoSuggestions = {
  nomeProjeto: string;
  descricao: string;
  quantidade: number;
  tipoServicoId?: string;
};

export function buildPricingAdjustments(input: {
  quantidade: number;
  camisetasQty?: number;
  calcoesQty?: number;
  moldesAdicionaisQty?: number;
  moldesAdicionaisDescricao?: string;
  calcoesOnly?: boolean;
  isReposicao?: boolean;
}): {
  camisetasQty: number;
  calcoesQty: number;
  moldesAdicionaisQty: number;
  moldesAdicionaisDescricao: string;
  calcoesOnly: boolean;
  isReposicao: boolean;
} {
  const shirts = Number.isFinite(input.camisetasQty) ? Math.max(0, Number(input.camisetasQty)) : Math.max(0, input.quantidade);
  const shorts = Number.isFinite(input.calcoesQty) ? Math.max(0, Number(input.calcoesQty)) : 0;
  const molds = Number.isFinite(input.moldesAdicionaisQty) ? Math.max(0, Number(input.moldesAdicionaisQty)) : 0;
  const moldsDescription = input.moldesAdicionaisDescricao?.trim() ?? '';
  const calcoesOnly = Boolean(input.calcoesOnly) || (shirts === 0 && shorts > 0);

  return {
    camisetasQty: shirts,
    calcoesQty: shorts,
    moldesAdicionaisQty: molds,
    moldesAdicionaisDescricao: moldsDescription,
    calcoesOnly,
    isReposicao: Boolean(input.isReposicao),
  };
}

/** Sugestões alinhadas ao botão Nova reposição (editáveis pelo usuário). */
export function buildReposicaoSuggestions(
  original: Order,
  services: ServiceType[],
): ReposicaoSuggestions {
  const reposicao = services.find((s) => s.slug === 'reposicao' && s.ativo);
  return {
    nomeProjeto: `Reposição — ${original.nomeProjeto}`,
    descricao: `Reposição do pedido ${original.codigoPedido}.`,
    quantidade: Math.min(original.camisetasQty ?? original.quantidade, 5),
    tipoServicoId: reposicao?.id,
  };
}

export function canCreateReplacement(order: Pick<Order, 'status'>): boolean {
  return order.status === 'entregue';
}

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

  const shirtsQty = Number(fields.camisetasQty ?? fields.quantidade ?? 0);
  const shortsQty = Number(fields.calcoesQty ?? 0);
  const hasOrderQty = shirtsQty > 0 || shortsQty > 0 || Boolean(fields.calcoesOnly);
  if (!Number.isFinite(fields.quantidade) || fields.quantidade < 0 || !hasOrderQty) {
    throw new Error('Informe pelo menos uma camiseta ou calção.');
  }

  if (fields.pedidoOriginalId) {
    if (fields.pedidoOriginalId === order.id) {
      throw new Error('Um pedido não pode ser reposição de si mesmo.');
    }
    const original = await repositories.orders.getById(fields.pedidoOriginalId);
    if (!original) throw new Error('Pedido original da reposição não encontrado.');
    if (fields.pedidoOriginalId !== order.pedidoOriginalId && !canCreateReplacement(original)) {
      throw new Error('Reposições só podem ser vinculadas a pedidos entregues.');
    }
  }

  const team = await repositories.teams.getById(fields.timeId);
  if (!team) throw new Error('Time não encontrado.');
  if (team.malhariaId !== fields.malhariaId) {
    throw new Error('O time selecionado não pertence à malharia.');
  }

  const serviceEntity = await repositories.serviceTypes.getById(fields.tipoServicoId);
  if (!serviceEntity) throw new Error('Serviço não encontrado.');
  if (
    serviceEntity.slug === 'reposicao' &&
    fields.tipoServicoId !== order.tipoServicoId &&
    !fields.pedidoOriginalId
  ) {
    throw new Error('Selecione um pedido entregue para criar uma reposição.');
  }
  const originalServiceEntity =
    fields.tipoServicoId === order.tipoServicoId
      ? serviceEntity
      : await repositories.serviceTypes.getById(order.tipoServicoId);

  const effectiveShirtsQty = Math.max(0, Number(fields.camisetasQty ?? fields.quantidade ?? 0));
  const effectiveShortsQty = Math.max(0, Number(fields.calcoesQty ?? 0));
  const effectiveMoldesQty = Math.max(0, Number(fields.moldesAdicionaisQty ?? order.moldesAdicionaisQty ?? 0));
  const effectiveMoldesDescricao =
    fields.moldesAdicionaisDescricao?.trim() ?? order.moldesAdicionaisDescricao ?? '';
  const effectiveIsReposicao = Boolean(
    fields.isReposicao || fields.pedidoOriginalId || serviceEntity.slug === 'reposicao',
  );
  const currentIsReposicao = Boolean(
    order.isReposicao || order.pedidoOriginalId || originalServiceEntity?.slug === 'reposicao',
  );
  const pricingDriversChanged =
    fields.malhariaId !== order.malhariaId ||
    fields.tipoServicoId !== order.tipoServicoId ||
    fields.quantidade !== order.quantidade ||
    effectiveShirtsQty !== (order.camisetasQty ?? order.quantidade) ||
    effectiveShortsQty !== (order.calcoesQty ?? 0) ||
    effectiveMoldesQty !== (order.moldesAdicionaisQty ?? 0) ||
    effectiveMoldesDescricao !== (order.moldesAdicionaisDescricao ?? '') ||
    Boolean(fields.calcoesOnly) !== Boolean(order.calcoesOnly) ||
    effectiveIsReposicao !== currentIsReposicao;

  const payload: Partial<OrderInput> = {
    malhariaId: fields.malhariaId,
    timeId: fields.timeId,
    nomeProjeto,
    descricao: fields.descricao?.trim() || undefined,
    dataPedido: fields.dataPedido,
    prazo: fields.prazo || undefined,
    quantidade: Math.max(0, fields.quantidade),
    camisetasQty: effectiveShirtsQty,
    calcoesQty: effectiveShortsQty,
    moldesAdicionaisQty: effectiveMoldesQty,
    moldesAdicionaisDescricao: effectiveMoldesDescricao || undefined,
    calcoesOnly: Boolean(fields.calcoesOnly),
    isReposicao: effectiveIsReposicao,
    tipoServicoId: fields.tipoServicoId,
    prioridade: fields.prioridade,
    observacoes: fields.observacoes?.trim() || undefined,
    revisoesIncluidas: serviceEntity.revisoesIncluidas,
    pedidoOriginalId: fields.pedidoOriginalId,
  };

  if (pricingDriversChanged) {
    const [override, extras, appSettings] = await Promise.all([
      repositories.malhariaPrices.getOverride(fields.malhariaId, fields.tipoServicoId),
      repositories.orderExtras.getByOrder(order.id),
      repositories.settings.get(),
    ]);
    const extrasForCalc = extras.map((item) => ({
      label: `${item.nome} × ${item.quantidade}`,
      amount: item.valorUnitario * item.quantidade,
    }));
    const calc = calculateOrderPriceForClient(serviceEntity, fields.quantidade, override, {
      ...buildPricingAdjustments({
        quantidade: fields.quantidade,
        camisetasQty: effectiveShirtsQty,
        calcoesQty: effectiveShortsQty,
        moldesAdicionaisQty: effectiveMoldesQty,
        moldesAdicionaisDescricao: effectiveMoldesDescricao,
        calcoesOnly: Boolean(fields.calcoesOnly),
        isReposicao: effectiveIsReposicao,
      }),
      descontoValor: order.descontoValor,
      descontoPercent: order.descontoPercent,
      acrescimos: order.acrescimos,
      valorManual: order.motivoAjuste ? order.valorFinal : null,
      extras: extrasForCalc,
      orderPricing: appSettings.orderPricing,
    });
    payload.valorCalculado = calc.valorCalculado;
    payload.linhasPreco = calc.lines;
    payload.valorFinal = calc.valorFinal;
  }

  return repositories.orders.update(order.id, payload);
}

export async function duplicateOrder(
  source: Order,
  options: { copyPlayers?: boolean; asReposicao?: boolean } = {},
): Promise<Order> {
  if (options.asReposicao && !canCreateReplacement(source)) {
    throw new Error('O pedido precisa estar entregue para criar uma reposição.');
  }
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

  const [override, appSettings, sourceExtras] = await Promise.all([
    repositories.malhariaPrices.getOverride(source.malhariaId, tipoServicoId),
    repositories.settings.get(),
    options.asReposicao ? Promise.resolve([]) : repositories.orderExtras.getByOrder(source.id),
  ]);
  const extrasForCalc = sourceExtras.map((item) => ({
    label: `${item.nome} × ${item.quantidade}`,
    amount: item.valorUnitario * item.quantidade,
  }));
  const baseShirtsQty = source.camisetasQty ?? source.quantidade;
  const sourcePricing = buildPricingAdjustments({
    quantidade: source.quantidade,
    camisetasQty: baseShirtsQty,
    calcoesQty: source.calcoesQty ?? 0,
    moldesAdicionaisQty: source.moldesAdicionaisQty ?? 0,
    moldesAdicionaisDescricao: source.moldesAdicionaisDescricao,
    calcoesOnly: Boolean(source.calcoesOnly),
    isReposicao: Boolean(source.isReposicao || serviceEntity.slug === 'reposicao'),
  });
  const calc = calculateOrderPriceForClient(serviceEntity, source.quantidade, override, {
    ...sourcePricing,
    extras: extrasForCalc,
    orderPricing: appSettings.orderPricing,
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
    quantidade: options.asReposicao ? Math.min(baseShirtsQty, 5) : source.quantidade,
    camisetasQty: options.asReposicao ? Math.min(baseShirtsQty, 5) : baseShirtsQty,
    calcoesQty: sourcePricing.calcoesQty,
    moldesAdicionaisQty: sourcePricing.moldesAdicionaisQty,
    moldesAdicionaisDescricao: source.moldesAdicionaisDescricao,
    calcoesOnly: sourcePricing.calcoesOnly,
    isReposicao: Boolean(serviceEntity.slug === 'reposicao'),
    tipoServicoId,
    status: 'novo',
    prioridade: source.prioridade,
    valorCalculado: calc.valorCalculado,
    linhasPreco: calc.lines,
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
    const again = calculateOrderPriceForClient(serviceEntity, input.quantidade, override, {
      ...buildPricingAdjustments({
        quantidade: input.quantidade,
        camisetasQty: input.camisetasQty ?? input.quantidade,
        calcoesQty: input.calcoesQty ?? 0,
        moldesAdicionaisQty: input.moldesAdicionaisQty ?? 0,
        calcoesOnly: Boolean(input.calcoesOnly),
        isReposicao: Boolean(input.isReposicao),
      }),
      orderPricing: appSettings.orderPricing,
    });
    input.valorCalculado = again.valorCalculado;
    input.linhasPreco = again.lines;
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
