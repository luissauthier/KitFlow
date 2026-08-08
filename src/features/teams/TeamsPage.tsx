import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Archive, ArchiveRestore, Eye, Pencil, Trash2, Users } from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
  useToast,
} from '@/components/ui';
import { useMalharias, useTeams } from '@/hooks';
import { hasErrors, required, type FieldErrors } from '@/services';
import type { Team, TeamInput } from '@/types';
import { formatDate } from '@/utils';

const emptyForm: TeamInput = {
  malhariaId: '',
  nome: '',
  cidade: '',
  responsavel: '',
  telefone: '',
  observacoes: '',
};

export function TeamsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [showArchived, setShowArchived] = useState(false);
  const { items: malharias } = useMalharias();
  const { items, loading, create, update, remove, archive, unarchive } = useTeams(
    undefined,
    showArchived,
  );
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Team | null>(null);
  const [form, setForm] = useState<TeamInput>(emptyForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<Team | null>(null);
  const [deleting, setDeleting] = useState(false);

  const malhariaMap = useMemo(
    () => Object.fromEntries(malharias.map((m) => [m.id, m.nome])),
    [malharias],
  );

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...emptyForm,
      malhariaId: malharias[0]?.id ?? '',
    });
    setErrors({});
    setOpen(true);
  };

  const openEdit = (item: Team) => {
    setEditing(item);
    setForm({
      malhariaId: item.malhariaId,
      nome: item.nome,
      cidade: item.cidade ?? '',
      responsavel: item.responsavel ?? '',
      telefone: item.telefone ?? '',
      observacoes: item.observacoes ?? '',
    });
    setErrors({});
    setOpen(true);
  };

  const validate = (): boolean => {
    const next: FieldErrors = {
      malhariaId: required(form.malhariaId, 'Selecione a malharia.'),
      nome: required(form.nome, 'Informe o nome do time.'),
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
        toast.success('Time atualizado');
      } else {
        await create(form);
        toast.success('Time cadastrado');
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
      toast.success('Time excluído');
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
        title="Times"
        description="Times vinculados às malharias, com histórico de pedidos ao longo do tempo."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setShowArchived((v) => !v)}>
              {showArchived ? 'Ocultar arquivados' : 'Ver arquivados'}
            </Button>
            <Button onClick={openCreate} disabled={malharias.length === 0}>
              Novo time
            </Button>
          </div>
        }
      />

      {malharias.length === 0 ? (
        <EmptyState
          icon={<Users className="h-10 w-10" />}
          title="Cadastre uma malharia primeiro"
          description="Times precisam estar vinculados a uma malharia."
        />
      ) : loading ? (
        <Card>
          <p className="text-sm text-ink-500">Carregando times...</p>
        </Card>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Users className="h-10 w-10" />}
          title="Nenhum time cadastrado"
          description="Cadastre o primeiro time vinculado a uma malharia."
          actionLabel="Novo time"
          onAction={openCreate}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-ink-200 bg-white">
          <table className="min-w-full divide-y divide-ink-100 text-sm">
            <thead className="bg-ink-50/80 text-left text-xs tracking-wide text-ink-500 uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Time</th>
                <th className="px-4 py-3 font-medium">Malharia</th>
                <th className="hidden px-4 py-3 font-medium md:table-cell">Responsável</th>
                <th className="hidden px-4 py-3 font-medium sm:table-cell">Cadastro</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-ink-50/50">
                  <td className="px-4 py-3">
                    <div className="font-medium text-ink-900">{item.nome}</div>
                    {item.cidade ? <div className="text-xs text-ink-500">{item.cidade}</div> : null}
                  </td>
                  <td className="px-4 py-3 text-ink-600">
                    {malhariaMap[item.malhariaId] ?? '—'}
                  </td>
                  <td className="hidden px-4 py-3 text-ink-600 md:table-cell">
                    {item.responsavel || '—'}
                  </td>
                  <td className="hidden px-4 py-3 text-ink-500 sm:table-cell">
                    {formatDate(item.dataCadastro)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/teams/${item.id}`)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => openEdit(item)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      {item.arquivado ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            void unarchive(item.id).then(() => toast.success('Time restaurado'))
                          }
                        >
                          <ArchiveRestore className="h-4 w-4" />
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            void archive(item.id).then(() => toast.success('Time arquivado'))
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
        title={editing ? 'Editar time' : 'Novo time'}
        onClose={() => setOpen(false)}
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
        <div className="grid gap-3">
          <Select
            label="Malharia *"
            value={form.malhariaId}
            error={errors.malhariaId}
            placeholder="Selecione"
            options={malharias.map((m) => ({ value: m.id, label: m.nome }))}
            onChange={(e) => setForm((f) => ({ ...f, malhariaId: e.target.value }))}
          />
          <Input
            label="Nome do time *"
            value={form.nome}
            error={errors.nome}
            onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
          />
          <Input
            label="Cidade"
            value={form.cidade}
            onChange={(e) => setForm((f) => ({ ...f, cidade: e.target.value }))}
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
          <Textarea
            label="Observações"
            value={form.observacoes}
            onChange={(e) => setForm((f) => ({ ...f, observacoes: e.target.value }))}
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Excluir time?"
        description={`Confirma a exclusão de "${toDelete?.nome}"?`}
        confirmLabel="Excluir"
        loading={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
