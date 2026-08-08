import { useEffect, useState } from 'react';
import { Play, Plus, Square } from 'lucide-react';
import { Button, Input, useToast } from '@/components/ui';
import { repositories } from '@/repositories';
import { formatMinutes, revenuePerHour } from '@/services';
import type { TimeSession } from '@/types';
import { formatDateTime } from '@/utils';
import { formatCurrency } from '@/utils';

interface TimePanelProps {
  pedidoId: string;
  valorFinal: number;
  onChanged?: (message: string) => void;
}

export function TimePanel({ pedidoId, valorFinal, onChanged }: TimePanelProps) {
  const toast = useToast();
  const [sessions, setSessions] = useState<TimeSession[]>([]);
  const [open, setOpen] = useState<TimeSession | null>(null);
  const [totalMinutes, setTotalMinutes] = useState(0);
  const [manualHours, setManualHours] = useState(0);
  const [manualMinutes, setManualMinutes] = useState(0);
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    const list = await repositories.timeSessions.getByOrder(pedidoId);
    setSessions(list);
    setOpen(list.find((s) => !s.fim) ?? null);
    setTotalMinutes(await repositories.timeSessions.totalMinutes(pedidoId));
  };

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      void repositories.timeSessions.totalMinutes(pedidoId).then(setTotalMinutes);
    }, 30000);
    return () => window.clearInterval(timer);
  }, [pedidoId]);

  const handleStart = async () => {
    setBusy(true);
    try {
      await repositories.timeSessions.start(pedidoId);
      await refresh();
      onChanged?.('Sessão de trabalho iniciada.');
      toast.success('Cronômetro iniciado');
    } catch (error) {
      toast.error('Erro', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleStop = async () => {
    if (!open) return;
    setBusy(true);
    try {
      const stopped = await repositories.timeSessions.stop(open.id);
      await refresh();
      onChanged?.(
        `Sessão encerrada (${formatMinutes(stopped.duracaoMinutos ?? 0)}).`,
      );
      toast.success('Sessão salva');
    } catch (error) {
      toast.error('Erro', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleManual = async () => {
    const minutes = manualHours * 60 + manualMinutes;
    if (minutes <= 0) {
      toast.error('Informe um tempo válido');
      return;
    }
    setBusy(true);
    try {
      const fim = new Date().toISOString();
      const inicio = new Date(Date.now() - minutes * 60000).toISOString();
      await repositories.timeSessions.create({
        pedidoId,
        inicio,
        fim,
        duracaoMinutos: minutes,
        observacao: 'Lançamento manual',
      });
      setManualHours(0);
      setManualMinutes(0);
      await refresh();
      onChanged?.(`Tempo manual registrado: ${formatMinutes(minutes)}.`);
      toast.success('Tempo registrado');
    } catch (error) {
      toast.error('Erro', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const rph = revenuePerHour(valorFinal, totalMinutes);

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs tracking-wide text-ink-400 uppercase">Tempo de trabalho</p>
        <p className="mt-1 text-2xl font-semibold text-ink-950">{formatMinutes(totalMinutes)}</p>
        <p className="mt-1 text-sm text-ink-500">
          Receita/hora:{' '}
          <span className="font-medium text-ink-800">
            {rph == null ? '—' : `${formatCurrency(rph)}/h`}
          </span>
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {open ? (
          <Button
            variant="danger"
            size="sm"
            leftIcon={<Square className="h-4 w-4" />}
            loading={busy}
            onClick={() => void handleStop()}
          >
            Parar
          </Button>
        ) : (
          <Button
            size="sm"
            leftIcon={<Play className="h-4 w-4" />}
            loading={busy}
            onClick={() => void handleStart()}
          >
            Iniciar trabalho
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Input
          label="Horas"
          type="number"
          min={0}
          value={manualHours}
          onChange={(e) => setManualHours(Number(e.target.value))}
        />
        <Input
          label="Minutos"
          type="number"
          min={0}
          max={59}
          value={manualMinutes}
          onChange={(e) => setManualMinutes(Number(e.target.value))}
        />
      </div>
      <Button
        variant="outline"
        size="sm"
        leftIcon={<Plus className="h-4 w-4" />}
        loading={busy}
        onClick={() => void handleManual()}
      >
        Lançar tempo manual
      </Button>

      <div className="space-y-2 border-t border-ink-100 pt-3">
        {sessions.length === 0 ? (
          <p className="text-sm text-ink-500">Nenhuma sessão registrada.</p>
        ) : (
          sessions.slice(0, 8).map((session) => (
            <div key={session.id} className="text-xs text-ink-600">
              <span className="font-medium text-ink-800">
                {formatMinutes(
                  session.duracaoMinutos ??
                    Math.round(
                      (Date.now() - new Date(session.inicio).getTime()) / 60000,
                    ),
                )}
              </span>
              {' · '}
              {formatDateTime(session.inicio)}
              {session.fim ? ` → ${formatDateTime(session.fim)}` : ' (em andamento)'}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
