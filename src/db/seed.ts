import type { AppSettings, ServiceType } from '@/types';
import { DEFAULT_CHECKLIST_TEMPLATE, DEFAULT_SERVICE_EXTRAS } from '@/types';
import { DEFAULT_ORDER_PRICING } from '@/services/orderPricingSettings';
import { SCHEMA_VERSION, db } from './database';

export const DEFAULT_SIZES = ['PP', 'P', 'M', 'G', 'GG', 'XG', 'XGG'];

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app',
  schemaVersion: SCHEMA_VERSION,
  systemName: 'KitFlow',
  profile: {},
  sizes: DEFAULT_SIZES,
  nextOrderSequence: 1,
  checklistTemplate: DEFAULT_CHECKLIST_TEMPLATE,
  orderPricing: DEFAULT_ORDER_PRICING,
  theme: 'light',
};

export const DEFAULT_SERVICES: ServiceType[] = [
  {
    id: 'svc-somente-arte',
    slug: 'somente-arte',
    nome: 'Somente Arte',
    descricao:
      'Criação da arte do uniforme sem graduação e sem personalização individual.',
    inclui: [
      'criação visual',
      'frente',
      'costas',
      'mangas',
      'aplicação de escudos e patrocinadores fornecidos',
      'até 3 propostas/grandes ajustes',
    ],
    naoInclui: [
      'nomes individuais',
      'números individuais',
      'graduação',
      'organização das peças individuais',
    ],
    revisoesIncluidas: 3,
    ativo: true,
    ordem: 1,
    pricingMode: 'fixed',
    fixedPrice: 80,
  },
  {
    id: 'svc-arte-pronta',
    slug: 'arte-pronta',
    nome: 'Arte Pronta + Personalização e Graduação',
    descricao:
      'Arte já existente com personalização de nomes/números e graduação para produção.',
    inclui: [
      'nomes',
      'números',
      'escudos',
      'patrocinadores',
      'graduação',
      'separação por tamanho',
      'arquivos prontos para produção',
    ],
    naoInclui: [],
    revisoesIncluidas: 2,
    ativo: true,
    ordem: 2,
    pricingMode: 'tiered',
    tiers: [
      { maxQty: 10, price: 80 },
      { maxQty: 20, price: 110 },
    ],
    baseQty: 20,
    basePrice: 110,
    extraUnitPrice: 4,
  },
  {
    id: 'svc-adaptacao',
    slug: 'adaptacao',
    nome: 'Adaptação de Arte Existente',
    descricao: 'Trabalho sobre arte-base aproveitável com alterações e personalização.',
    inclui: [
      'trabalhar sobre arte-base aproveitável',
      'trocar cores',
      'alterar linhas e formas',
      'modificar grafismos',
      'inserir elementos',
      'trocar escudo e patrocinadores',
      'nomes e números',
      'graduação',
      'arquivos finais',
    ],
    naoInclui: ['criação totalmente do zero'],
    revisoesIncluidas: 2,
    ativo: true,
    ordem: 3,
    pricingMode: 'tiered',
    tiers: [
      { maxQty: 10, price: 125 },
      { maxQty: 20, price: 150 },
    ],
    baseQty: 20,
    basePrice: 150,
    extraUnitPrice: 4,
  },
  {
    id: 'svc-criacao-completa',
    slug: 'criacao-completa',
    nome: 'Criação Completa',
    descricao: 'Criação da arte do zero com personalização e graduação completas.',
    inclui: [
      'criação da arte do zero',
      'frente, costas e mangas',
      'cores, linhas, formas e grafismos',
      'escudos e patrocinadores',
      'nomes e números',
      'graduação e organização',
      'arquivos finais',
      'até 3 grandes alterações',
    ],
    naoInclui: [],
    revisoesIncluidas: 3,
    ativo: true,
    ordem: 4,
    pricingMode: 'tiered',
    tiers: [
      { maxQty: 10, price: 140 },
      { maxQty: 20, price: 160 },
    ],
    baseQty: 20,
    basePrice: 160,
    extraUnitPrice: 4,
  },
  {
    id: 'svc-reposicao',
    slug: 'reposicao',
    nome: 'Reposição',
    descricao: 'Novos jogadores em modelo já preparado e produzido.',
    inclui: ['reposição de jogadores', 'arquivos para produção'],
    naoInclui: ['criação de arte nova'],
    revisoesIncluidas: 1,
    ativo: true,
    ordem: 5,
    pricingMode: 'base_plus_extra',
    baseQty: 5,
    basePrice: 25,
    extraUnitPrice: 4,
  },
];

export async function ensureDatabaseSeeded(): Promise<void> {
  const settingsCount = await db.settings.count();
  if (settingsCount === 0) {
    await db.settings.put(DEFAULT_SETTINGS);
  } else {
    const current = await db.settings.get('app');
    if (current) {
      const legacyName = current.systemName === 'UniformFlow';
      await db.settings.put({
        ...DEFAULT_SETTINGS,
        ...current,
        systemName: legacyName ? 'KitFlow' : current.systemName || 'KitFlow',
        schemaVersion: SCHEMA_VERSION,
        checklistTemplate: current.checklistTemplate?.length
          ? current.checklistTemplate
          : DEFAULT_CHECKLIST_TEMPLATE,
        sizes: current.sizes?.length ? current.sizes : DEFAULT_SIZES,
        theme: current.theme ?? 'light',
      });
    }
  }

  const servicesCount = await db.serviceTypes.count();
  if (servicesCount === 0) {
    await db.serviceTypes.bulkPut(DEFAULT_SERVICES);
  }

  const extrasCount = await db.serviceExtras.count();
  if (extrasCount === 0) {
    await db.serviceExtras.bulkPut(DEFAULT_SERVICE_EXTRAS);
  }

  // Migração leve: pedidos antigos sem campos de revisão
  const orders = await db.orders.toArray();
  for (const order of orders) {
    if (order.revisoesIncluidas == null || order.revisoesUtilizadas == null) {
      await db.orders.put({
        ...order,
        revisoesIncluidas: order.revisoesIncluidas ?? 0,
        revisoesUtilizadas: order.revisoesUtilizadas ?? 0,
      });
    }
  }
}
