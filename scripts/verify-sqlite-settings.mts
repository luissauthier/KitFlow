import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { calculateOrderPrice } from '../src/services/pricing';
import type { OrderPricingSettings, ServiceType } from '../src/types';

async function main() {
  const isolatedDataDir = mkdtempSync(path.join(tmpdir(), 'kitflow-pricing-'));
  process.env.KITFLOW_DATA_DIR = isolatedDataDir;
  let sqlite: typeof import('../server/src/db.js').db | undefined;

  try {
    const serverDb = await import('../server/src/db.js');
    sqlite = serverDb.db;
    const { createApp } = await import('../server/src/app.js');
    const app = createApp();
    const getJson = async <T>(url: string): Promise<T> => {
      const response = await app.request(url);
      if (!response.ok) throw new Error(`GET ${url} falhou: ${response.status}`);
      return response.json() as Promise<T>;
    };

    const settings = await getJson<{ orderPricing: OrderPricingSettings }>('/api/settings');
    const changedSettings = {
      ...settings.orderPricing,
      comboCalcoes: {
        ...settings.orderPricing.comboCalcoes,
        tiers: [
          { maxQty: 5, price: 25 },
          { maxQty: 10, price: 30 },
          { maxQty: 20, price: 50 },
        ],
      },
      moldeAdicional: 30,
    };
    const saveSettings = await app.request('/api/settings', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ orderPricing: changedSettings }),
    });
    if (!saveSettings.ok) throw new Error(`PATCH /api/settings falhou: ${saveSettings.status}`);

    const services = await getJson<ServiceType[]>('/api/service-types');
    const completeCreation = services.find((service) => service.slug === 'criacao-completa');
    if (!completeCreation) throw new Error('Serviço criação completa não encontrado no SQLite isolado');

    const updateService = await app.request(`/api/service-types/${completeCreation.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        tiers: [{ maxQty: 12, price: 140 }, { maxQty: 18, price: 180 }],
        baseQty: 18,
        basePrice: 180,
      }),
    });
    if (!updateService.ok) throw new Error(`PATCH serviço falhou: ${updateService.status}`);

    const [persistedSettings, persistedService] = await Promise.all([
      getJson<{ orderPricing: OrderPricingSettings }>('/api/settings'),
      getJson<ServiceType>(`/api/service-types/${completeCreation.id}`),
    ]);
    const pricesAfterReload = [
      calculateOrderPrice(persistedService, 12).valorFinal,
      calculateOrderPrice(persistedService, 13).valorFinal,
      calculateOrderPrice(persistedService, 19, {
        calcoesQty: 15,
        moldesAdicionaisQty: 2,
        orderPricing: persistedSettings.orderPricing,
      }).valorFinal,
    ];
    if (
      persistedService.tiers?.[0]?.maxQty !== 12 ||
      persistedService.tiers?.[1]?.maxQty !== 18 ||
      persistedSettings.orderPricing.comboCalcoes.tiers[2]?.price !== 50 ||
      persistedSettings.orderPricing.moldeAdicional !== 30 ||
      pricesAfterReload[0] !== 140 ||
      pricesAfterReload[1] !== 180 ||
      pricesAfterReload[2] !== 294
    ) {
      throw new Error(`Configuração SQLite não persistiu/aplicou os preços: ${pricesAfterReload.join(', ')}`);
    }

    console.log('OK  API/SQLite: preços complementares salvos e relidos');
    console.log('OK  API/SQLite: limites de serviço persistidos e aplicados ao cálculo');
  } finally {
    sqlite?.close();
    rmSync(isolatedDataDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});