import { useEffect, useRef, useState } from 'react';
import { Button, Card, ConfirmDialog, Input, PageHeader, Select, Textarea, useToast } from '@/components/ui';
import { useSettings } from '@/hooks';
import {
  clearAllData,
  downloadBackupJson,
  downloadBackupZip,
  exportBackup,
  importBackup,
  loadDemoData,
  resetAndReseed,
  type BackupPayload,
} from '@/services';
import type { ChecklistTemplateItem, ProfileSettings } from '@/types';
import { DEFAULT_CHECKLIST_TEMPLATE } from '@/types';
import { applyTheme } from '@/utils';

export function SettingsPage() {
  const toast = useToast();
  const { settings, loading, update, updateProfile, refresh } = useSettings();
  const [systemName, setSystemName] = useState('KitFlow');
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('light');
  const [profile, setProfile] = useState<ProfileSettings>({});
  const [sizesText, setSizesText] = useState('PP, P, M, G, GG, XG, XGG');
  const [checklist, setChecklist] = useState<ChecklistTemplateItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!settings) return;
    setSystemName(settings.systemName);
    setTheme(settings.theme ?? 'light');
    setProfile(settings.profile);
    setSizesText((settings.sizes ?? []).join(', '));
    setChecklist(
      settings.checklistTemplate?.length
        ? settings.checklistTemplate
        : DEFAULT_CHECKLIST_TEMPLATE,
    );
  }, [settings]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const sizes = sizesText
        .split(/[,;\n]/)
        .map((item) => item.trim())
        .filter(Boolean);
      const cleanedChecklist = checklist
        .filter((item) => item.label.trim())
        .map((item, index) => ({
          key: item.key.trim() || `item_${index + 1}`,
          label: item.label.trim(),
          obrigatorio: item.obrigatorio,
        }));
      await update({
        systemName: systemName.trim() || 'KitFlow',
        theme,
        sizes: sizes.length > 0 ? sizes : ['PP', 'P', 'M', 'G', 'GG', 'XG', 'XGG'],
        checklistTemplate: cleanedChecklist,
      });
      await updateProfile(profile);
      applyTheme(theme);
      toast.success('Configurações salvas');
    } catch (error) {
      toast.error('Erro ao salvar', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    setBusy(true);
    try {
      const payload = await exportBackup();
      downloadBackupJson(payload);
      toast.success('Backup JSON exportado');
    } catch (error) {
      toast.error('Erro no backup', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleExportZip = async () => {
    setBusy(true);
    try {
      const payload = await exportBackup();
      await downloadBackupZip(payload);
      toast.success('Backup ZIP exportado');
    } catch (error) {
      toast.error('Erro no ZIP', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async (file: File) => {
    setBusy(true);
    try {
      const text = await file.text();
      const payload = JSON.parse(text) as BackupPayload;
      await importBackup(payload, 'replace');
      await refresh();
      toast.success('Backup restaurado', 'A página será recarregada.');
      window.setTimeout(() => window.location.reload(), 700);
    } catch (error) {
      toast.error('Erro ao importar', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleDemo = async () => {
    setBusy(true);
    try {
      await loadDemoData();
      toast.success('Dados de demonstração carregados');
      window.setTimeout(() => window.location.reload(), 500);
    } catch (error) {
      toast.error('Não foi possível carregar demo', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleClear = async () => {
    setBusy(true);
    try {
      await clearAllData();
      await resetAndReseed();
      setConfirmClear(false);
      toast.success('Dados apagados e serviços padrão restaurados');
      window.setTimeout(() => window.location.reload(), 500);
    } catch (error) {
      toast.error('Erro ao apagar dados', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Configurações"
        description="Perfil, backup local e dados de demonstração."
        actions={
          <Button loading={saving} onClick={() => void handleSave()} disabled={loading || busy}>
            Salvar
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h3 className="text-base font-semibold text-ink-900">Sistema</h3>
          <p className="mt-1 text-sm text-ink-500">Nome exibido na sidebar e metadados locais.</p>
          <div className="mt-4 space-y-3">
            <Input
              label="Nome do sistema"
              value={systemName}
              onChange={(e) => setSystemName(e.target.value)}
            />
            <Select
              label="Tema"
              value={theme}
              options={[
                { value: 'light', label: 'Claro' },
                { value: 'dark', label: 'Escuro' },
                { value: 'system', label: 'Sistema' },
              ]}
              onChange={(e) => {
                const next = e.target.value as 'light' | 'dark' | 'system';
                setTheme(next);
                applyTheme(next);
              }}
            />
            <div className="rounded-xl bg-ink-50 px-3 py-2 text-sm text-ink-600">
              <p>
                Schema:{' '}
                <span className="font-mono font-medium">{settings?.schemaVersion ?? '—'}</span>
              </p>
              <p className="mt-1">
                Próximo código de pedido:{' '}
                <span className="font-mono font-medium">
                  PED-{String(settings?.nextOrderSequence ?? 1).padStart(4, '0')}
                </span>
              </p>
            </div>
            <Input
              label="Tamanhos padrão"
              value={sizesText}
              onChange={(e) => setSizesText(e.target.value)}
              hint="Separe por vírgula. Usados na lista de jogadores."
            />
          </div>
        </Card>

        <Card>
          <h3 className="text-base font-semibold text-ink-900">Checklist padrão</h3>
          <p className="mt-1 text-sm text-ink-500">
            Modelo aplicado em pedidos novos. Pedidos já criados não mudam automaticamente.
          </p>
          <div className="mt-4 space-y-3">
            {checklist.map((item, index) => (
              <div key={`${item.key}-${index}`} className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                <Input
                  label={index === 0 ? 'Item' : undefined}
                  value={item.label}
                  onChange={(e) =>
                    setChecklist((rows) =>
                      rows.map((row, i) =>
                        i === index ? { ...row, label: e.target.value } : row,
                      ),
                    )
                  }
                />
                <label className="flex items-end gap-2 pb-2 text-sm text-ink-700">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-ink-300"
                    checked={item.obrigatorio}
                    onChange={(e) =>
                      setChecklist((rows) =>
                        rows.map((row, i) =>
                          i === index ? { ...row, obrigatorio: e.target.checked } : row,
                        ),
                      )
                    }
                  />
                  Obrigatório
                </label>
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setChecklist((rows) => rows.filter((_, i) => i !== index))}
                  >
                    Remover
                  </Button>
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setChecklist((rows) => [
                  ...rows,
                  {
                    key: `custom_${rows.length + 1}`,
                    label: '',
                    obrigatorio: false,
                  },
                ])
              }
            >
              Adicionar item
            </Button>
          </div>
        </Card>

        <Card>
          <h3 className="text-base font-semibold text-ink-900">Perfil</h3>
          <p className="mt-1 text-sm text-ink-500">Campos opcionais do seu perfil comercial.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Input
              label="Nome"
              value={profile.nome ?? ''}
              onChange={(e) => setProfile((p) => ({ ...p, nome: e.target.value }))}
            />
            <Input
              label="Nome comercial"
              value={profile.nomeComercial ?? ''}
              onChange={(e) => setProfile((p) => ({ ...p, nomeComercial: e.target.value }))}
            />
            <Input
              label="Telefone"
              value={profile.telefone ?? ''}
              onChange={(e) => setProfile((p) => ({ ...p, telefone: e.target.value }))}
            />
            <Input
              label="E-mail"
              type="email"
              value={profile.email ?? ''}
              onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))}
            />
            <Input
              label="Cidade"
              value={profile.cidade ?? ''}
              onChange={(e) => setProfile((p) => ({ ...p, cidade: e.target.value }))}
            />
            <div className="sm:col-span-2">
              <Textarea
                label="Observações"
                value={profile.observacoes ?? ''}
                onChange={(e) => setProfile((p) => ({ ...p, observacoes: e.target.value }))}
              />
            </div>
          </div>
        </Card>

        <Card>
          <h3 className="text-base font-semibold text-ink-900">Backup</h3>
          <p className="mt-1 text-sm text-ink-500">
            Exporte ou restaure um JSON completo (schemaVersion validado).
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" loading={busy} onClick={() => void handleExport()}>
              Exportar JSON
            </Button>
            <Button variant="outline" loading={busy} onClick={() => void handleExportZip()}>
              Exportar ZIP
            </Button>
            <Button variant="secondary" loading={busy} onClick={() => fileRef.current?.click()}>
              Importar backup
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImport(file);
              }}
            />
          </div>
        </Card>

        <Card>
          <h3 className="text-base font-semibold text-ink-900">Dados</h3>
          <p className="mt-1 text-sm text-ink-500">
            Carregue um cenário demo ou apague tudo com restauração dos serviços padrão.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" loading={busy} onClick={() => void handleDemo()}>
              Carregar dados de demonstração
            </Button>
            <Button variant="danger" loading={busy} onClick={() => setConfirmClear(true)}>
              Apagar todos os dados
            </Button>
          </div>
        </Card>
      </div>

      <Card className="mt-6 border-amber-200 bg-amber-50/60">
        <h3 className="text-sm font-semibold text-amber-900">Aviso de segurança</h3>
        <p className="mt-1 text-sm text-amber-800">
          Os dados locais usam SQLite (API em localhost) no desenvolvimento e IndexedDB no
          GitHub Pages. Faça backups com frequência — especialmente antes de limpar dados.
        </p>
      </Card>

      <ConfirmDialog
        open={confirmClear}
        title="Apagar todos os dados?"
        description="Isso remove malharias, times, pedidos, jogadores e histórico. Os 5 serviços padrão serão recriados."
        confirmLabel="Apagar tudo"
        loading={busy}
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => void handleClear()}
      />
    </div>
  );
}
