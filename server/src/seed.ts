import {
  SCHEMA_VERSION,
  countTable,
  getByIdJson,
  upsertJson,
} from './db.js';
import {
  DEFAULT_SERVICE_EXTRAS,
  DEFAULT_SERVICES,
  DEFAULT_SETTINGS,
} from './seed-data.js';

type AppSettings = typeof DEFAULT_SETTINGS;

export function ensureSeeded(): { ok: true; schemaVersion: number } {
  if (countTable('settings') === 0) {
    upsertJson('settings', 'app', DEFAULT_SETTINGS);
  } else {
    const current = getByIdJson<AppSettings>('settings', 'app');
    if (current) {
      const legacyName = current.systemName === 'UniformFlow';
      const merged = {
        ...DEFAULT_SETTINGS,
        ...current,
        systemName: legacyName ? 'KitFlow' : current.systemName || 'KitFlow',
        schemaVersion: SCHEMA_VERSION,
        checklistTemplate: current.checklistTemplate?.length
          ? current.checklistTemplate
          : DEFAULT_SETTINGS.checklistTemplate,
        sizes: current.sizes?.length ? current.sizes : DEFAULT_SETTINGS.sizes,
        theme: current.theme ?? 'light',
      };
      upsertJson('settings', 'app', merged);
    }
  }

  if (countTable('service_types') === 0) {
    for (const service of DEFAULT_SERVICES) {
      upsertJson('service_types', service.id, service);
    }
  }

  if (countTable('service_extras') === 0) {
    for (const extra of DEFAULT_SERVICE_EXTRAS) {
      upsertJson('service_extras', extra.id, extra);
    }
  }

  return { ok: true, schemaVersion: SCHEMA_VERSION };
}
