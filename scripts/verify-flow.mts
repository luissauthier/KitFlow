import 'fake-indexeddb/auto';
import { ensureDatabaseSeeded } from '../src/db/seed';
import { repositories } from '../src/repositories';
import { calculateOrderPrice } from '../src/services/pricing';
import { canCreateReplacement, updateOrderFields } from '../src/services/orders';

async function main() {
  await ensureDatabaseSeeded();

  const malharia = await repositories.malharias.create({
    nome: 'Malharia Central',
    ativo: true,
  });

  const team = await repositories.teams.create({
    malhariaId: malharia.id,
    nome: 'Atlético FC',
  });

  const services = await repositories.serviceTypes.getActive();
  const adaptacao = services.find((s) => s.slug === 'adaptacao');
  if (!adaptacao) throw new Error('Serviço adaptação não encontrado no seed');

  const calc = calculateOrderPrice(adaptacao, 17);
  if (calc.valorFinal !== 150) {
    throw new Error(`Cálculo esperado 150, obtido ${calc.valorFinal}`);
  }
  const orderCalc = calculateOrderPrice(adaptacao, 17, {
    calcoesQty: 4,
    moldesAdicionaisQty: 2,
    moldesAdicionaisDescricao: 'Feminino raglan, regata basquete',
  });

  const order = await repositories.orders.create({
    malhariaId: malharia.id,
    timeId: team.id,
    nomeProjeto: 'Uniforme Azul 2026',
    dataPedido: new Date().toISOString().slice(0, 10),
    quantidade: 17,
    tipoServicoId: adaptacao.id,
    status: 'novo',
    prioridade: 'normal',
    valorCalculado: orderCalc.valorCalculado,
    linhasPreco: orderCalc.lines,
    descontoValor: 0,
    descontoPercent: 0,
    acrescimos: 0,
    valorFinal: 175,
    camisetasQty: 17,
    calcoesQty: 4,
    moldesAdicionaisQty: 2,
    moldesAdicionaisDescricao: 'Feminino raglan, regata basquete',
    calcoesOnly: false,
    isReposicao: false,
    motivoAjuste: 'Valor negociado com a malharia.',
    valorPago: 0,
    situacaoPagamento: 'pendente',
    revisoesIncluidas: adaptacao.revisoesIncluidas,
    revisoesUtilizadas: 0,
  });

  if (order.codigoPedido !== 'PED-0001') {
    throw new Error(`Código esperado PED-0001, obtido ${order.codigoPedido}`);
  }

  const listed = await repositories.orders.getAll();
  const detail = await repositories.orders.getById(order.id);

  if (listed.length !== 1 || !detail) {
    throw new Error('Pedido não persistiu corretamente');
  }
  if (
    detail.camisetasQty !== 17 ||
    detail.calcoesQty !== 4 ||
    detail.moldesAdicionaisQty !== 2 ||
    detail.valorFinal !== 175
  ) {
    throw new Error('Quantidades, modelagens ou preço negociado não persistiram');
  }

  const edited = await updateOrderFields(order, {
    malhariaId: order.malhariaId,
    timeId: order.timeId,
    nomeProjeto: order.nomeProjeto,
    dataPedido: order.dataPedido,
    quantidade: 18,
    camisetasQty: 18,
    calcoesQty: 4,
    moldesAdicionaisQty: 2,
    moldesAdicionaisDescricao: 'Feminino raglan, regata basquete',
    calcoesOnly: false,
    isReposicao: false,
    tipoServicoId: order.tipoServicoId,
    prioridade: order.prioridade,
  });
  const reopened = await repositories.orders.getById(order.id);
  if (
    edited.valorFinal !== 175 ||
    edited.motivoAjuste !== 'Valor negociado com a malharia.' ||
    reopened?.camisetasQty !== 18 ||
    reopened.calcoesQty !== 4 ||
    reopened.moldesAdicionaisQty !== 2 ||
    reopened.moldesAdicionaisDescricao !== 'Feminino raglan, regata basquete' ||
    reopened.valorFinal !== 175
  ) {
    throw new Error('Edição/reabertura alterou o preço negociado ou perdeu campos de precificação');
  }

  await repositories.playerPieces.replaceForOrder(order.id, [
    { nome: 'João', numero: '10', tamanho: 'M', quantidade: 1, ordem: 0 },
    { nome: 'Pedro', numero: '7', tamanho: 'G', quantidade: 1, ordem: 1 },
  ]);
  await repositories.orderHistory.add({
    pedidoId: order.id,
    tipo: 'created',
    mensagem: `Pedido ${order.codigoPedido} criado.`,
  });

  const pieces = await repositories.playerPieces.getByOrder(order.id);
  const history = await repositories.orderHistory.getByOrder(order.id);
  if (pieces.length !== 2 || history.length !== 1) {
    throw new Error('Peças ou histórico não persistiram');
  }

  // Atualizar preço do serviço e garantir que pedidos futuros usam o novo valor
  await repositories.serviceTypes.update(adaptacao.id, {
    tiers: [
      { maxQty: 12, price: 200 },
      { maxQty: 18, price: 250 },
    ],
    baseQty: 18,
    basePrice: 250,
    extraUnitPrice: 4,
  });

  const updatedService = await repositories.serviceTypes.getById(adaptacao.id);
  if (!updatedService) throw new Error('Serviço não encontrado após update');

  const newCalc = calculateOrderPrice(updatedService, 17);
  if (newCalc.valorFinal !== 250) {
    throw new Error(`Após alterar preço, esperado 250, obtido ${newCalc.valorFinal}`);
  }
  const limitBefore = calculateOrderPrice(updatedService, 12);
  const limitAfter = calculateOrderPrice(updatedService, 13);
  if (
    limitBefore.valorFinal !== 200 ||
    limitAfter.valorFinal !== 250 ||
    updatedService.tiers?.[0]?.maxQty !== 12 ||
    updatedService.tiers?.[1]?.maxQty !== 18
  ) {
    throw new Error('Novos limites de faixa não persistiram ou não foram aplicados ao cálculo');
  }
  const historicalOrder = await repositories.orders.getById(order.id);
  if (
    historicalOrder?.valorFinal !== 175 ||
    JSON.stringify(historicalOrder.linhasPreco) !== JSON.stringify(edited.linhasPreco) ||
    historicalOrder.camisetasQty !== 18 ||
    historicalOrder.calcoesQty !== 4 ||
    historicalOrder.moldesAdicionaisQty !== 2
  ) {
    throw new Error('Alterar a tabela do serviço modificou valores/campos do pedido histórico');
  }

  const currentSettings = await repositories.settings.get();
  const customPricing = { ...currentSettings.orderPricing, moldeAdicional: 33 };
  await repositories.settings.update({ orderPricing: customPricing });
  const savedSettings = await repositories.settings.get();
  const configuredCalc = calculateOrderPrice(updatedService, 17, {
    moldesAdicionaisQty: 1,
    orderPricing: savedSettings.orderPricing,
  });
  if (savedSettings.orderPricing.moldeAdicional !== 33 || configuredCalc.valorFinal !== 283) {
    throw new Error('Preços complementares não persistiram ou não foram aplicados ao cálculo');
  }
  if (canCreateReplacement(order) || !canCreateReplacement({ ...order, status: 'entregue' })) {
    throw new Error('A disponibilidade de reposição não respeita o status de entrega');
  }

  console.log('OK  Malharia → Time → Pedido → Cálculo → Salvamento → Edição → Reabertura');
  console.log(`OK  ${order.codigoPedido} · ${detail.nomeProjeto} · R$ ${detail.valorFinal}`);
  console.log(`OK  ${pieces.length} peças · ${history.length} evento(s)`);
  console.log('OK  Preço reconfigurável refletido no motor de cálculo');
  console.log('OK  Preços complementares persistidos e aplicados ao cálculo');
  console.log('OK  Limites personalizados persistidos e utilizados em novos pedidos');
  console.log('OK  Reposição disponível somente após entrega');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
