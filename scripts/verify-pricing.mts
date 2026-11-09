import { DEFAULT_SERVICES } from '../src/db/seed';
import { calculateOrderPrice } from '../src/services/pricing';
import { DEFAULT_ORDER_PRICING } from '../src/services/orderPricingSettings';

function assertEqual(actual: number, expected: number, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${expected}, obtido ${actual}`);
  }
  console.log(`OK  ${label} = ${actual}`);
}

const bySlug = Object.fromEntries(DEFAULT_SERVICES.map((s) => [s.slug, s]));

assertEqual(calculateOrderPrice(bySlug['somente-arte'], 1).valorFinal, 80, 'Somente arte');
assertEqual(calculateOrderPrice(bySlug['arte-pronta'], 10).valorFinal, 80, 'Arte pronta <=10');
assertEqual(calculateOrderPrice(bySlug['arte-pronta'], 17).valorFinal, 110, 'Arte pronta 11-20');
assertEqual(calculateOrderPrice(bySlug['arte-pronta'], 25).valorFinal, 130, 'Arte pronta 25');
assertEqual(calculateOrderPrice(bySlug.adaptacao, 27).valorFinal, 178, 'Adaptacao 27');
assertEqual(calculateOrderPrice(bySlug['criacao-completa'], 5).valorFinal, 140, 'Criação completa <=10');
assertEqual(calculateOrderPrice(bySlug['criacao-completa'], 15).valorFinal, 160, 'Criação completa 15');
assertEqual(calculateOrderPrice(bySlug['criacao-completa'], 30).valorFinal, 200, 'Criação completa 30');
assertEqual(
  calculateOrderPrice(bySlug['criacao-completa'], 20, { calcoesQty: 15 }).valorFinal,
  200,
  'Criação completa 20+15 calções',
);
assertEqual(
  calculateOrderPrice(bySlug['somente-arte'], 20, { camisetasQty: 20, calcoesQty: 15 }).valorFinal,
  80,
  'Somente arte 20+15 calções',
);
assertEqual(
  calculateOrderPrice(bySlug['arte-pronta'], 23, { calcoesQty: 15 }).valorFinal,
  162,
  'Arte pronta 23+15 calções',
);
assertEqual(
  calculateOrderPrice(bySlug.adaptacao, 17, { calcoesQty: 15 }).valorFinal,
  190,
  'Adaptação 17+15 calções',
);
assertEqual(
  calculateOrderPrice(bySlug['criacao-completa'], 25, { calcoesQty: 25 }).valorFinal,
  230,
  'Criação completa 25+25 calções',
);
assertEqual(
  calculateOrderPrice(bySlug['criacao-completa'], 37, {
    calcoesQty: 18,
    moldesAdicionaisQty: 1,
  }).valorFinal,
  288,
  'Criação completa 37+18+1 molde',
);
assertEqual(
  calculateOrderPrice(bySlug['criacao-completa'], 20, { calcoesQty: 2 }).valorFinal,
  185,
  'Criação completa 20+2 calções',
);
assertEqual(
  calculateOrderPrice(bySlug['criacao-completa'], 15, { calcoesOnly: true }).valorFinal,
  140,
  'Criação completa somente calções',
);
assertEqual(calculateOrderPrice(bySlug.reposicao, 1).valorFinal, 8, 'Reposição 1 camiseta');
assertEqual(calculateOrderPrice(bySlug.reposicao, 5).valorFinal, 25, 'Reposição 5 camisetas');
assertEqual(calculateOrderPrice(bySlug.reposicao, 8).valorFinal, 37, 'Reposição 8 camisetas');
assertEqual(
  calculateOrderPrice(bySlug.reposicao, 3, { calcoesQty: 2 }).valorFinal,
  26,
  'Reposição 3 camisetas + 2 calções',
);
assertEqual(calculateOrderPrice(bySlug.reposicao, 0, { calcoesQty: 8 }).valorFinal, 20, 'Reposição 8 calções');
assertEqual(calculateOrderPrice(bySlug['criacao-completa'], 6).valorFinal, 140, 'Limite 6 camisetas');
assertEqual(calculateOrderPrice(bySlug['criacao-completa'], 11).valorFinal, 160, 'Limite 11 camisetas');
assertEqual(calculateOrderPrice(bySlug['criacao-completa'], 20).valorFinal, 160, 'Limite 20 camisetas');
assertEqual(calculateOrderPrice(bySlug['criacao-completa'], 21).valorFinal, 164, 'Limite 21 camisetas');
assertEqual(calculateOrderPrice(bySlug['criacao-completa'], 0, { calcoesQty: 10, calcoesOnly: true }).valorFinal, 120, 'Limite 10 calções');
assertEqual(calculateOrderPrice(bySlug['criacao-completa'], 0, { calcoesQty: 11, calcoesOnly: true }).valorFinal, 140, 'Limite 11 calções');
assertEqual(calculateOrderPrice(bySlug['criacao-completa'], 0, { calcoesQty: 20, calcoesOnly: true }).valorFinal, 140, 'Limite 20 calções');
assertEqual(calculateOrderPrice(bySlug['criacao-completa'], 0, { calcoesQty: 21, calcoesOnly: true }).valorFinal, 142, 'Limite 21 calções');
assertEqual(calculateOrderPrice(bySlug['arte-pronta'], 0, { calcoesQty: 21, calcoesOnly: true }).valorFinal, 92, 'Arte pronta somente 21 calções');
assertEqual(calculateOrderPrice(bySlug['somente-arte'], 20, { calcoesQty: 15 }).valorFinal, 80, 'Somente arte com calções sem adicional automático');
assertEqual(calculateOrderPrice(bySlug.reposicao, 1, { calcoesQty: 1 }).valorFinal, 13, 'Reposição 1 camiseta + 1 calção');

const customPricing = {
  ...DEFAULT_ORDER_PRICING,
  comboCalcoes: {
    ...DEFAULT_ORDER_PRICING.comboCalcoes,
    tiers: [
      { maxQty: 5, price: 37 },
      { maxQty: 10, price: 42 },
      { maxQty: 20, price: 50 },
    ],
  },
  reposicaoCamisetas: {
    ...DEFAULT_ORDER_PRICING.reposicaoCamisetas,
    tiers: [{ maxQty: 1, price: 12 }, ...DEFAULT_ORDER_PRICING.reposicaoCamisetas.tiers.slice(1)],
  },
  moldeAdicional: 30,
};
assertEqual(
  calculateOrderPrice(bySlug['criacao-completa'], 10, {
    calcoesQty: 3,
    moldesAdicionaisQty: 2,
    orderPricing: customPricing,
  }).valorFinal,
  237,
  'Preço configurável do combo e modelagem',
);
assertEqual(
  calculateOrderPrice(bySlug['criacao-completa'], 10, {
    calcoesQty: 15,
    orderPricing: customPricing,
  }).valorFinal,
  190,
  'Faixa configurável de 11 a 20 calções em combo',
);
assertEqual(
  calculateOrderPrice(bySlug.reposicao, 1, { orderPricing: customPricing }).valorFinal,
  12,
  'Preço configurável da reposição',
);

console.log('\nTodos os cálculos padrão passaram.');
