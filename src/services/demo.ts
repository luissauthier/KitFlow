import { DEFAULT_SERVICES, ensureDatabaseSeeded } from '@/db';
import { dataBackend, repositories } from '@/repositories';
import { apiJson } from '@/repositories/http/client';
import { calculateOrderPrice } from '@/services/pricing';
import { clearAllData } from '@/services/backup';

export async function loadDemoData(): Promise<void> {
  if (dataBackend === 'http') {
    await apiJson('/seed/ensure', { method: 'POST' });
  } else {
    await ensureDatabaseSeeded();
  }

  const existingMalharias = await repositories.malharias.getAll();
  if (existingMalharias.some((m) => m.nome === 'Malharia Central')) {
    throw new Error('Dados de demonstração já parecem estar carregados (Malharia Central).');
  }

  const malharia = await repositories.malharias.create({
    nome: 'Malharia Central',
    nomeFantasia: 'Central Sublimação',
    responsavel: 'Ana Souza',
    telefone: '(11) 98888-0000',
    cidade: 'São Paulo',
    estado: 'SP',
    ativo: true,
  });

  const team = await repositories.teams.create({
    malhariaId: malharia.id,
    nome: 'Atlético FC',
    cidade: 'São Paulo',
    responsavel: 'Carlos',
  });

  let service = (await repositories.serviceTypes.getActive()).find((s) => s.slug === 'adaptacao');
  if (!service) {
    const fallback = DEFAULT_SERVICES.find((s) => s.slug === 'adaptacao');
    if (!fallback) throw new Error('Serviço de adaptação não encontrado.');
    service = await repositories.serviceTypes.create(fallback);
  }

  const calc = calculateOrderPrice(service, 17);

  const order = await repositories.orders.create({
    malhariaId: malharia.id,
    timeId: team.id,
    nomeProjeto: 'Uniforme Azul 2026',
    descricao: 'Pedido de demonstração — adaptação com 17 peças.',
    dataPedido: new Date().toISOString().slice(0, 10),
    prazo: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    quantidade: 17,
    tipoServicoId: service.id,
    status: 'aguardando_aprovacao',
    prioridade: 'normal',
    valorCalculado: calc.valorCalculado,
    descontoValor: 0,
    descontoPercent: 0,
    acrescimos: 0,
    valorFinal: calc.valorFinal,
    valorPago: 0,
    situacaoPagamento: 'pendente',
    revisoesIncluidas: service.revisoesIncluidas,
    revisoesUtilizadas: 0,
  });

  await repositories.orderChecklist.ensureForOrder(order.id);
  await repositories.playerPieces.replaceForOrder(order.id, [
    { nome: 'João', numero: '10', tamanho: 'M', quantidade: 1, ordem: 0 },
    { nome: 'Pedro', numero: '7', tamanho: 'G', quantidade: 1, ordem: 1 },
    { nome: 'Carlos', numero: '23', tamanho: 'P', quantidade: 1, ordem: 2 },
    { nome: '', numero: '', tamanho: 'M', quantidade: 5, ordem: 3 },
    { nome: '', numero: '', tamanho: 'G', quantidade: 6, ordem: 4 },
    { nome: '', numero: '', tamanho: 'GG', quantidade: 3, ordem: 5 },
  ]);

  await repositories.orderHistory.add({
    pedidoId: order.id,
    tipo: 'created',
    mensagem: 'Pedido de demonstração criado.',
  });
  await repositories.orderHistory.add({
    pedidoId: order.id,
    tipo: 'status_changed',
    mensagem: 'Status alterado: Novo → Aguardando aprovação.',
    de: 'novo',
    para: 'aguardando_aprovacao',
  });
}

export async function resetAndReseed(): Promise<void> {
  await clearAllData();
  if (dataBackend === 'http') {
    await apiJson('/seed/ensure', { method: 'POST' });
    return;
  }
  await ensureDatabaseSeeded();
}
