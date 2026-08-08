import { useEffect, useMemo, useState } from 'react';
import { Download, Eye, Paperclip, Trash2, Upload } from 'lucide-react';
import { Badge, Button, ConfirmDialog, Select, Textarea, useToast } from '@/components/ui';
import { repositories } from '@/repositories';
import { FILE_CATEGORY_LABELS, type FileCategory, type OrderFile } from '@/types';
import { formatDateTime } from '@/utils';

const CATEGORY_OPTIONS = Object.entries(FILE_CATEGORY_LABELS).map(([value, label]) => ({
  value,
  label,
}));

interface FilesPanelProps {
  pedidoId: string;
  onChanged?: (message: string) => void;
}

export function FilesPanel({ pedidoId, onChanged }: FilesPanelProps) {
  const toast = useToast();
  const [files, setFiles] = useState<OrderFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoria, setCategoria] = useState<FileCategory>('referencia');
  const [observacao, setObservacao] = useState('');
  const [toDelete, setToDelete] = useState<OrderFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ url: string; mimeType: string; nome: string } | null>(
    null,
  );
  const fileInputId = `file-upload-${pedidoId}`;

  const refresh = async () => {
    setLoading(true);
    try {
      setFiles(await repositories.orderFiles.getByOrder(pedidoId));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, [pedidoId]);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  const modelos = useMemo(
    () => files.filter((f) => f.categoria === 'modelo_final'),
    [files],
  );

  const handleUpload = async (fileList: FileList | null) => {
    if (!fileList?.length) return;
    setBusy(true);
    try {
      for (const file of Array.from(fileList)) {
        await repositories.orderFiles.create({
          pedidoId,
          nome: file.name,
          categoria,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          blob: file,
          observacao: observacao.trim() || undefined,
        });
      }
      await refresh();
      onChanged?.(`Arquivo(s) anexado(s) (${FILE_CATEGORY_LABELS[categoria]}).`);
      toast.success('Upload concluído');
      setObservacao('');
    } catch (error) {
      toast.error('Erro no upload', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = (file: OrderFile) => {
    const url = URL.createObjectURL(file.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.nome;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openPreview = (file: OrderFile) => {
    if (!file.mimeType.startsWith('image/') && file.mimeType !== 'application/pdf') {
      handleDownload(file);
      return;
    }
    if (preview) URL.revokeObjectURL(preview.url);
    setPreview({
      url: URL.createObjectURL(file.blob),
      mimeType: file.mimeType,
      nome: file.nome,
    });
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setBusy(true);
    try {
      await repositories.orderFiles.remove(toDelete.id);
      setToDelete(null);
      await refresh();
      onChanged?.(`Arquivo removido: ${toDelete.nome}`);
      toast.success('Arquivo removido');
    } catch (error) {
      toast.error('Erro ao remover', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-semibold text-ink-900">Arquivos</h3>
        <p className="text-sm text-ink-500">
          Anexe referências, arte e especialmente o modelo final (JPG/PNG/WEBP/PDF).
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          label="Categoria"
          value={categoria}
          options={CATEGORY_OPTIONS}
          onChange={(e) => setCategoria(e.target.value as FileCategory)}
        />
        <Textarea
          label="Observação do upload"
          value={observacao}
          onChange={(e) => setObservacao(e.target.value)}
        />
      </div>

      <div>
        <Button
          leftIcon={<Upload className="h-4 w-4" />}
          loading={busy}
          onClick={() => document.getElementById(fileInputId)?.click()}
        >
          Enviar arquivo
        </Button>
        <input
          id={fileInputId}
          type="file"
          multiple
          className="hidden"
          accept={
            categoria === 'modelo_final'
              ? 'image/jpeg,image/png,image/webp,application/pdf'
              : undefined
          }
          onChange={(e) => {
            void handleUpload(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {modelos.length > 0 ? (
        <div>
          <p className="mb-2 text-xs tracking-wide text-ink-400 uppercase">Modelos finais</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {modelos.map((file) => (
              <ModeloThumb key={file.id} file={file} onClick={() => openPreview(file)} />
            ))}
          </div>
        </div>
      ) : null}

      {loading ? (
        <p className="text-sm text-ink-500">Carregando arquivos...</p>
      ) : files.length === 0 ? (
        <p className="rounded-xl border border-dashed border-ink-200 px-4 py-8 text-center text-sm text-ink-500">
          Nenhum arquivo anexado.
        </p>
      ) : (
        <div className="divide-y divide-ink-100 rounded-xl border border-ink-200">
          {files.map((file) => (
            <div key={file.id} className="flex items-center gap-3 px-3 py-2.5">
              <Paperclip className="h-4 w-4 shrink-0 text-ink-400" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink-900">{file.nome}</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink-500">
                  <Badge tone="neutral">{FILE_CATEGORY_LABELS[file.categoria]}</Badge>
                  <span>{formatDateTime(file.dataUpload)}</span>
                  <span>{(file.size / 1024).toFixed(1)} KB</span>
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => openPreview(file)}>
                <Eye className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" onClick={() => handleDownload(file)}>
                <Download className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setToDelete(file)}>
                <Trash2 className="h-4 w-4 text-danger" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {preview ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/60 p-4">
          <button
            type="button"
            className="absolute inset-0"
            aria-label="Fechar preview"
            onClick={() => {
              URL.revokeObjectURL(preview.url);
              setPreview(null);
            }}
          />
          <div className="relative z-10 max-h-[90vh] max-w-4xl overflow-auto rounded-2xl bg-white p-3 shadow-xl">
            <p className="mb-2 text-sm font-medium">{preview.nome}</p>
            {preview.mimeType.startsWith('image/') ? (
              <img src={preview.url} alt={preview.nome} className="max-h-[75vh] max-w-full" />
            ) : (
              <iframe src={preview.url} title={preview.nome} className="h-[70vh] w-[min(80vw,48rem)]" />
            )}
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Remover arquivo?"
        description={`Confirma a exclusão de ${toDelete?.nome}?`}
        confirmLabel="Remover"
        loading={busy}
        onCancel={() => setToDelete(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}

function ModeloThumb({ file, onClick }: { file: OrderFile; onClick: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file.blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return (
    <button
      type="button"
      className="overflow-hidden rounded-xl border border-ink-200 bg-ink-50 text-left"
      onClick={onClick}
    >
      {url && file.mimeType.startsWith('image/') ? (
        <img src={url} alt={file.nome} className="h-28 w-full object-cover" />
      ) : (
        <div className="flex h-28 items-center justify-center text-xs text-ink-500">PDF</div>
      )}
      <div className="truncate px-2 py-1.5 text-xs">{file.nome}</div>
    </button>
  );
}
