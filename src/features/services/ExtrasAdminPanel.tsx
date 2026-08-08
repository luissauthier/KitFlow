import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Input,
  Modal,
  Textarea,
  useToast,
} from '@/components/ui';
import { repositories } from '@/repositories';
import type { ServiceExtra, ServiceExtraInput } from '@/types';
import { formatCurrency } from '@/utils';

const empty: ServiceExtraInput = {
  nome: '',
  descricao: '',
  precoPadrao: 10,
  ativo: true,
  ordem: 1,
};

export function ExtrasAdminPanel() {
  const toast = useToast();
  const [items, setItems] = useState<ServiceExtra[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceExtra | null>(null);
  const [form, setForm] = useState<ServiceExtraInput>(empty);
  const [toDelete, setToDelete] = useState<ServiceExtra | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    setItems(await repositories.serviceExtras.getAll(true));
  };

  useEffect(() => {
    void refresh();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...empty, ordem: items.length + 1 });
    setOpen(true);
  };

  const openEdit = (item: ServiceExtra) => {
    setEditing(item);
    setForm({
      nome: item.nome,
      descricao: item.descricao ?? '',
      precoPadrao: item.precoPadrao,
      ativo: item.ativo,
      ordem: item.ordem,
    });
    setOpen(true);
  };

  const handleSave = async () => {
    if (!form.nome.trim()) {
      toast.error('Informe o nome do extra');
      return;
    }
    setBusy(true);
    try {
      if (editing) await repositories.serviceExtras.update(editing.id, form);
      else await repositories.serviceExtras.create(form);
      await refresh();
      setOpen(false);
      toast.success(editing ? 'Extra atualizado' : 'Extra criado');
    } catch (error) {
      toast.error('Erro ao salvar', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setBusy(true);
    try {
      await repositories.serviceExtras.remove(toDelete.id);
      await refresh();
      setToDelete(null);
      toast.success('Extra removido');
    } catch (error) {
      toast.error('Erro ao excluir', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="mt-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-ink-900">Serviços extras</h3>
          <p className="text-sm text-ink-500">
            Itens avulsos (vetorização, escudo, etc.) adicionáveis aos pedidos.
          </p>
        </div>
        <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
          Novo extra
        </Button>
      </div>

      <div className="divide-y divide-ink-100">
        {items.map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-3 py-3">
            <div>
              <div className="flex items-center gap-2">
                <p className="font-medium text-ink-900">{item.nome}</p>
                <Badge tone={item.ativo ? 'success' : 'neutral'}>
                  {item.ativo ? 'Ativo' : 'Inativo'}
                </Badge>
              </div>
              <p className="text-sm text-ink-500">
                {formatCurrency(item.precoPadrao)}
                {item.descricao ? ` · ${item.descricao}` : ''}
              </p>
            </div>
            <div className="flex gap-1">
              <Button variant="ghost" size="sm" onClick={() => openEdit(item)}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setToDelete(item)}>
                <Trash2 className="h-4 w-4 text-danger" />
              </Button>
            </div>
          </div>
        ))}
        {items.length === 0 ? (
          <p className="py-6 text-sm text-ink-500">Nenhum extra cadastrado.</p>
        ) : null}
      </div>

      <Modal
        open={open}
        title={editing ? 'Editar extra' : 'Novo extra'}
        onClose={() => setOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button loading={busy} onClick={() => void handleSave()}>
              Salvar
            </Button>
          </div>
        }
      >
        <div className="grid gap-3">
          <Input
            label="Nome *"
            value={form.nome}
            onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
          />
          <Input
            label="Preço padrão"
            type="number"
            min={0}
            value={form.precoPadrao}
            onChange={(e) => setForm((f) => ({ ...f, precoPadrao: Number(e.target.value) }))}
          />
          <Input
            label="Ordem"
            type="number"
            value={form.ordem}
            onChange={(e) => setForm((f) => ({ ...f, ordem: Number(e.target.value) }))}
          />
          <Textarea
            label="Descrição"
            value={form.descricao}
            onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.ativo}
              onChange={(e) => setForm((f) => ({ ...f, ativo: e.target.checked }))}
            />
            Ativo
          </label>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Excluir extra?"
        description={`Confirma a exclusão de "${toDelete?.nome}"?`}
        loading={busy}
        onCancel={() => setToDelete(null)}
        onConfirm={() => void handleDelete()}
      />
    </Card>
  );
}
