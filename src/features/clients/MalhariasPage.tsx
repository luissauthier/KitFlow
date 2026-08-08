import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Archive, ArchiveRestore, Building2, Eye, Pencil, Tags, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Textarea,
  useToast,
} from '@/components/ui';
import { MalhariaPricesModal } from '@/features/clients/MalhariaPricesModal';
import { useMalharias } from '@/hooks';
import { hasErrors, required, type FieldErrors } from '@/services';
import type { Malharia, MalhariaInput } from '@/types';
import { formatDate } from '@/utils';

const emptyForm: MalhariaInput = {
  nome: '',
  nomeFantasia: '',
  responsavel: '',
  telefone: '',
  whatsapp: '',
  email: '',
  cidade: '',
  estado: '',
  observacoes: '',
  ativo: true,
};

export function MalhariasPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [showArchived, setShowArchived] = useState(false);
  const { items, loading, create, update, remove, archive, unarchive } = useMalharias(showArchived);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Malharia | null>(null);
  const [form, setForm] = useState<MalhariaInput>(emptyForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<Malharia | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pricesFor, setPricesFor] = useState<Malharia | null>(null);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setErrors({});
    setOpen(true);
  };

  const openEdit = (item: Malharia) => {
    setEditing(item);
    setForm({
      nome: item.nome,
      nomeFantasia: item.nomeFantasia ?? '',
      responsavel: item.responsavel ?? '',
      telefone: item.telefone ?? '',
      whatsapp: item.whatsapp ?? '',
      email: item.email ?? '',
      cidade: item.cidade ?? '',
      estado: item.estado ?? '',
      observacoes: item.observacoes ?? '',
      ativo: item.ativo,
    });
    setErrors({});
    setOpen(true);
  };

  const validate = (): boolean => {
    const next: FieldErrors = {
      nome: required(form.nome, 'Informe o nome da malharia.'),
    };
    setErrors(next);
    return !hasErrors(next);
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      if (editing) {
        await update(editing.id, form);
        toast.success('Malharia atualizada');
      } else {
        await create(form);
        toast.success('Malharia cadastrada');
      }
      setOpen(false);
    } catch (error) {
      toast.error('Erro ao salvar', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await remove(toDelete.id);
      toast.success('Malharia excluída');
      setToDelete(null);
    } catch (error) {
      toast.error('Não foi possível excluir', error instanceof Error ? error.message : undefined);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Malharias"
        description="Cadastre os clientes (malharias) atendidos pelo seu serviço."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setShowArchived((v) => !v)}>
              {showArchived ? 'Ocultar arquivadas' : 'Ver arquivadas'}
            </Button>
            <Button onClick={openCreate}>Nova malharia</Button>
          </div>
        }
      />

      {loading ? (
        <Card>
          <p className="text-sm text-ink-500">Carregando malharias...</p>
        </Card>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-10 w-10" />}
          title="Nenhuma malharia cadastrada"
          description="Comece cadastrando a primeira malharia para vincular times e pedidos."
          actionLabel="Nova malharia"
          onAction={openCreate}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-ink-200 bg-white">
          <table className="min-w-full divide-y divide-ink-100 text-sm">
            <thead className="bg-ink-50/80 text-left text-xs tracking-wide text-ink-500 uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Nome</th>
                <th className="hidden px-4 py-3 font-medium md:table-cell">Responsável</th>
                <th className="hidden px-4 py-3 font-medium lg:table-cell">Cidade</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="hidden px-4 py-3 font-medium sm:table-cell">Cadastro</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-ink-50/50">
                  <td className="px-4 py-3">
                    <div className="font-medium text-ink-900">{item.nome}</div>
                    {item.nomeFantasia ? (
                      <div className="text-xs text-ink-500">{item.nomeFantasia}</div>
                    ) : null}
                  </td>
                  <td className="hidden px-4 py-3 text-ink-600 md:table-cell">
                    {item.responsavel || '—'}
                  </td>
                  <td className="hidden px-4 py-3 text-ink-600 lg:table-cell">
                    {[item.cidade, item.estado].filter(Boolean).join(' / ') || '—'}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={item.ativo ? 'success' : 'neutral'}>
                      {item.ativo ? 'Ativa' : 'Inativa'}
                    </Badge>
                  </td>
                  <td className="hidden px-4 py-3 text-ink-500 sm:table-cell">
                    {formatDate(item.dataCadastro)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/malharias/${item.id}`)}
                        title="Abrir"
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setPricesFor(item)} title="Preços">
                        <Tags className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => openEdit(item)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      {item.arquivado ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            void unarchive(item.id).then(() => toast.success('Malharia restaurada'))
                          }
                        >
                          <ArchiveRestore className="h-4 w-4" />
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            void archive(item.id).then(() => toast.success('Malharia arquivada'))
                          }
                        >
                          <Archive className="h-4 w-4" />
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" onClick={() => setToDelete(item)}>
                        <Trash2 className="h-4 w-4 text-danger" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={open}
        title={editing ? 'Editar malharia' : 'Nova malharia'}
        description="Dados principais do cliente."
        onClose={() => setOpen(false)}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button loading={saving} onClick={() => void handleSave()}>
              Salvar
            </Button>
          </div>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Nome *"
            value={form.nome}
            error={errors.nome}
            onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
          />
          <Input
            label="Nome fantasia"
            value={form.nomeFantasia}
            onChange={(e) => setForm((f) => ({ ...f, nomeFantasia: e.target.value }))}
          />
          <Input
            label="Responsável"
            value={form.responsavel}
            onChange={(e) => setForm((f) => ({ ...f, responsavel: e.target.value }))}
          />
          <Input
            label="Telefone"
            value={form.telefone}
            onChange={(e) => setForm((f) => ({ ...f, telefone: e.target.value }))}
          />
          <Input
            label="WhatsApp"
            value={form.whatsapp}
            onChange={(e) => setForm((f) => ({ ...f, whatsapp: e.target.value }))}
          />
          <Input
            label="E-mail"
            type="email"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
          />
          <Input
            label="Cidade"
            value={form.cidade}
            onChange={(e) => setForm((f) => ({ ...f, cidade: e.target.value }))}
          />
          <Input
            label="Estado"
            value={form.estado}
            onChange={(e) => setForm((f) => ({ ...f, estado: e.target.value }))}
          />
          <div className="sm:col-span-2">
            <Textarea
              label="Observações"
              value={form.observacoes}
              onChange={(e) => setForm((f) => ({ ...f, observacoes: e.target.value }))}
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-700">
            <input
              type="checkbox"
              checked={form.ativo}
              onChange={(e) => setForm((f) => ({ ...f, ativo: e.target.checked }))}
              className="h-4 w-4 rounded border-ink-300 text-brand-700"
            />
            Malharia ativa
          </label>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Excluir malharia?"
        description={`Confirma a exclusão de "${toDelete?.nome}"? Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        loading={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={() => void handleDelete()}
      />

      {pricesFor ? (
        <MalhariaPricesModal
          open={Boolean(pricesFor)}
          malhariaId={pricesFor.id}
          malhariaNome={pricesFor.nome}
          onClose={() => setPricesFor(null)}
        />
      ) : null}
    </div>
  );
}
