import { DEFAULT_SERVICES } from '../src/db/seed';
import { calculateOrderPrice } from '../src/services/pricing';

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
assertEqual(calculateOrderPrice(bySlug['criacao-completa'], 8).valorFinal, 140, 'Criacao <=10');
assertEqual(calculateOrderPrice(bySlug.reposicao, 5).valorFinal, 25, 'Reposicao <=5');
assertEqual(calculateOrderPrice(bySlug.reposicao, 8).valorFinal, 37, 'Reposicao 8');

console.log('\nTodos os cálculos padrão passaram.');
