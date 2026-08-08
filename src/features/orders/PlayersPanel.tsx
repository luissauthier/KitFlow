import { useMemo, useRef, useState } from 'react';
import { Copy, Download, Plus, Trash2, Upload } from 'lucide-react';
import { Button, ConfirmDialog, Select, useToast } from '@/components/ui';
import {
  csvRowsToPieceInputs,
  downloadCsv,
  findDuplicateNumbers,
  parsePlayersCsv,
  summarizeSizes,
  toFullPlayersCsv,
  toMoldesMasterCsv,
} from '@/services';
import type { PlayerPiece } from '@/types';

interface PlayersPanelProps {
  pedidoId: string;
  orderCode: string;
  teamName: string;
  orderQty: number;
  sizes: string[];
  pieces: PlayerPiece[];
  loading: boolean;
  onCreate: (input: {
    nome?: string;
    numero?: string;
    tamanho: string;
    quantidade: number;
    observacao?: string;
    ordem: number;
  }) => Promise<void>;
  onUpdate: (
    id: string,
    input: Partial<{
      nome?: string;
      numero?: string;
      tamanho: string;
      quantidade: number;
      observacao?: string;
    }>,
  ) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  onReplace: (
    pieces: Array<{
      nome?: string;
      numero?: string;
      tamanho: string;
      quantidade: number;
      observacao?: string;
      ordem: number;
    }>,
  ) => Promise<void>;
  onChanged?: () => void;
}

export function PlayersPanel({
  pedidoId,
  orderCode,
  teamName,
  orderQty,
  sizes,
  pieces,
  loading,
  onCreate,
  onUpdate,
  onRemove,
  onReplace,
  onChanged,
}: PlayersPanelProps) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [filterSize, setFilterSize] = useState('');
  const [toDelete, setToDelete] = useState<PlayerPiece | null>(null);
  const [busy, setBusy] = useState(false);

  const summary = useMemo(() => summarizeSizes(pieces), [pieces]);
  const duplicates = useMemo(() => findDuplicateNumbers(pieces), [pieces]);
  const filtered = filterSize
    ? pieces.filter((p) => p.tamanho === filterSize)
    : pieces;

  const sizeOptions = useMemo(() => {
    const set = new Set([...sizes, ...pieces.map((p) => p.tamanho)]);
    return [...set].filter(Boolean).map((size) => ({ value: size, label: size }));
  }, [sizes, pieces]);

  const handleAdd = async () => {
    setBusy(true);
    try {
      await onCreate({
        tamanho: sizes[0] ?? 'M',
        quantidade: 1,
        ordem: pieces.length,
      });
      onChanged?.();
      toast.success('Linha adicionada');
    } catch (error) {
      toast.error('Erro ao adicionar', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicate = async (piece: PlayerPiece) => {
    setBusy(true);
    try {
      await onCreate({
        nome: piece.nome,
        numero: piece.numero,
        tamanho: piece.tamanho,
        quantidade: piece.quantidade,
        observacao: piece.observacao,
        ordem: pieces.length,
      });
      onChanged?.();
      toast.success('Linha duplicada');
    } catch (error) {
      toast.error('Erro ao duplicar', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setBusy(true);
    try {
      await onRemove(toDelete.id);
      setToDelete(null);
      onChanged?.();
      toast.success('Linha removida');
    } catch (error) {
      toast.error('Erro ao remover', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async (file: File) => {
    const text = await file.text();
    const parsed = parsePlayersCsv(text);
    if (parsed.rows.length === 0) {
      toast.error('CSV sem linhas válidas', parsed.errors[0]);
      return;
    }
    setBusy(true);
    try {
      const inputs = csvRowsToPieceInputs(pedidoId, parsed.rows).map(
        ({ pedidoId: _pid, ...rest }) => rest,
      );
      await onReplace(inputs);
      onChanged?.();
      toast.success(
        `${parsed.rows.length} peça(s) importada(s)`,
        parsed.errors.length ? `${parsed.errors.length} aviso(s)` : undefined,
      );
    } catch (error) {
      toast.error('Erro na importação', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-ink-900">Jogadores / peças</h3>
          <p className="text-sm text-ink-500">
            Nome e número são opcionais. Tamanho é obrigatório.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Upload className="h-4 w-4" />}
            onClick={() => fileRef.current?.click()}
            disabled={busy}
          >
            Importar CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download className="h-4 w-4" />}
            disabled={pieces.length === 0}
            onClick={() =>
              downloadCsv(`${orderCode}-moldes-master.csv`, toMoldesMasterCsv(pieces))
            }
          >
            Moldes Master
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download className="h-4 w-4" />}
            disabled={pieces.length === 0}
            onClick={() =>
              downloadCsv(
                `${orderCode}-completo.csv`,
                toFullPlayersCsv(pieces, { pedido: orderCode, time: teamName }),
              )
            }
          >
            CSV completo
          </Button>
          <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => void handleAdd()} disabled={busy}>
            Adicionar
          </Button>
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleImport(file);
        }}
      />

      <div className="flex flex-wrap gap-2">
        {Object.entries(summary.bySize).map(([size, qty]) => (
          <span
            key={size}
            className="rounded-md bg-ink-100 px-2 py-1 font-mono text-xs text-ink-700"
          >
            {size}: {qty}
          </span>
        ))}
        <span className="rounded-md bg-brand-50 px-2 py-1 font-mono text-xs text-brand-800">
          Total: {summary.total}
        </span>
      </div>

      {summary.total !== orderQty ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          A soma da lista ({summary.total}) difere da quantidade do pedido ({orderQty}).
        </div>
      ) : null}

      {duplicates.length > 0 ? (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900">
          Há jogadores com número duplicado: {duplicates.map((n) => `#${n}`).join(', ')}. Pode ser
          intencional.
        </div>
      ) : null}

      <div className="max-w-xs">
        <Select
          label="Filtrar por tamanho"
          value={filterSize}
          options={[{ value: '', label: 'Todos' }, ...sizeOptions]}
          onChange={(e) => setFilterSize(e.target.value)}
        />
      </div>

      {loading ? (
        <p className="text-sm text-ink-500">Carregando peças...</p>
      ) : filtered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-ink-200 px-4 py-8 text-center text-sm text-ink-500">
          Nenhuma peça cadastrada. Adicione linhas ou importe um CSV.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-ink-200">
          <table className="min-w-full divide-y divide-ink-100 text-sm">
            <thead className="bg-ink-50 text-left text-xs tracking-wide text-ink-500 uppercase">
              <tr>
                <th className="px-3 py-2 font-medium">Nome</th>
                <th className="px-3 py-2 font-medium">Nº</th>
                <th className="px-3 py-2 font-medium">Tam.</th>
                <th className="px-3 py-2 font-medium">Qtd</th>
                <th className="hidden px-3 py-2 font-medium md:table-cell">Obs.</th>
                <th className="px-3 py-2 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {filtered.map((piece) => (
                <tr key={piece.id}>
                  <td className="px-2 py-1.5">
                    <input
                      className="h-9 w-full rounded-md border border-ink-200 px-2"
                      value={piece.nome ?? ''}
                      onChange={(e) =>
                        void onUpdate(piece.id, { nome: e.target.value || undefined })
                      }
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      className="h-9 w-20 rounded-md border border-ink-200 px-2"
                      value={piece.numero ?? ''}
                      onChange={(e) =>
                        void onUpdate(piece.id, { numero: e.target.value || undefined })
                      }
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <select
                      className="h-9 rounded-md border border-ink-200 px-2"
                      value={piece.tamanho}
                      onChange={(e) => {
                        void onUpdate(piece.id, { tamanho: e.target.value });
                      }}
                    >
                      {sizeOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="number"
                      min={1}
                      className="h-9 w-20 rounded-md border border-ink-200 px-2"
                      value={piece.quantidade}
                      onChange={(e) =>
                        void onUpdate(piece.id, { quantidade: Number(e.target.value) || 1 })
                      }
                    />
                  </td>
                  <td className="hidden px-2 py-1.5 md:table-cell">
                    <input
                      className="h-9 w-full rounded-md border border-ink-200 px-2"
                      value={piece.observacao ?? ''}
                      onChange={(e) =>
                        void onUpdate(piece.id, { observacao: e.target.value || undefined })
                      }
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => void handleDuplicate(piece)}>
                        <Copy className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setToDelete(piece)}>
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

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Remover peça?"
        description="A linha será excluída da lista do pedido."
        confirmLabel="Remover"
        loading={busy}
        onCancel={() => setToDelete(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
