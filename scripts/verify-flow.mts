import 'fake-indexeddb/auto';
import { ensureDatabaseSeeded } from '../src/db/seed';
import { repositories } from '../src/repositories';
import { calculateOrderPrice } from '../src/services/pricing';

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

  const order = await repositories.orders.create({
    malhariaId: malharia.id,
    timeId: team.id,
    nomeProjeto: 'Uniforme Azul 2026',
    dataPedido: new Date().toISOString().slice(0, 10),
    quantidade: 17,
    tipoServicoId: adaptacao.id,
    status: 'novo',
    prioridade: 'normal',
    valorCalculado: calc.valorCalculado,
    descontoValor: 0,
    descontoPercent: 0,
    acrescimos: 0,
    valorFinal: calc.valorFinal,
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
      { maxQty: 10, price: 200 },
      { maxQty: 20, price: 250 },
    ],
    baseQty: 20,
    basePrice: 250,
    extraUnitPrice: 4,
  });

  const updatedService = await repositories.serviceTypes.getById(adaptacao.id);
  if (!updatedService) throw new Error('Serviço não encontrado após update');

  const newCalc = calculateOrderPrice(updatedService, 17);
  if (newCalc.valorFinal !== 250) {
    throw new Error(`Após alterar preço, esperado 250, obtido ${newCalc.valorFinal}`);
  }

  console.log('OK  Malharia → Time → Pedido → Cálculo → Salvamento');
  console.log(`OK  ${order.codigoPedido} · ${detail.nomeProjeto} · R$ ${detail.valorFinal}`);
  console.log(`OK  ${pieces.length} peças · ${history.length} evento(s)`);
  console.log('OK  Preço reconfigurável refletido no motor de cálculo');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
