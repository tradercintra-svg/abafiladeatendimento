import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  BellRing,
  Cat,
  CheckCircle2,
  Clock,
  Dog,
  Loader2,
  QrCode,
  UserX,
  Users,
  Ticket,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { SERVICES, SPECIES, type Service, type Species } from "@/lib/queue";
import { QrDialog } from "./QrDialog";
import { WalkInTicketDialog } from "./WalkInTicketDialog";
import { Stat } from "./Stat";
import { TicketDialog } from "./TicketDialog";

type Ticket = Tables<"tickets">;

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}
const fmtTime = (s: string) =>
  new Date(s).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export function QueueTab() {
  const qc = useQueryClient();
  const tickets = useQuery({
    queryKey: ["tickets"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tickets")
        .select("*")
        .or(`created_at.gte.${startOfToday()},status.in.(waiting,called)`)
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    const ch = supabase
      .channel(`tickets-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tickets" }, () => {
        qc.invalidateQueries({ queryKey: ["tickets"] });
        qc.invalidateQueries({ queryKey: ["history"] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [qc]);

  const [filter, setFilter] = useState<"all" | Service>("all");
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [walkIn, setWalkIn] = useState(false);
  const [busy, setBusy] = useState(false);

  const list = tickets.data ?? [];
  const waiting = list.filter((t) => t.status === "waiting");
  const inService = list.filter((t) => t.status === "called");
  const done = list.filter((t) => t.status === "done" && t.called_at && t.finished_at);
  const avgReal = useMemo(
    () =>
      done.length
        ? Math.round(
            done.reduce((s, t) => s + (+new Date(t.finished_at!) - +new Date(t.called_at!)), 0) /
              done.length /
              60000,
          )
        : null,
    [done],
  );
  const today = startOfToday();
  const total = list.filter((t) => t.status !== "cancelled" && t.created_at >= today).length;

  async function update(id: string, patch: Partial<Ticket>) {
    const { error } = await supabase.from("tickets").update(patch).eq("id", id);
    if (error) toast.error("Não foi possível atualizar");
    await qc.invalidateQueries({ queryKey: ["tickets"] });
  }

  async function callNext() {
    const next = waiting.find((t) => filter === "all" || t.service === filter);
    if (!next) {
      toast.info("Nenhuma senha aguardando" + (filter === "all" ? "" : " para este serviço"));
      return;
    }
    setBusy(true);
    await update(next.id, { status: "called", called_at: new Date().toISOString() });
    setBusy(false);
    toast.success(`Senha ${next.code} chamada`);
  }

  return (
    <div className="grid gap-5">
      <Button onClick={() => setWalkIn(true)} size="lg" className="h-14 rounded-2xl text-lg">
        <Ticket className="size-6" /> Nova senha presencial (balcão)
      </Button>
      <div className="grid grid-cols-3 gap-3">
        <Stat icon={<Activity />} label="Atendimentos hoje" value={total} />
        <Stat icon={<Users />} label="Aguardando agora" value={waiting.length} />
        <Stat
          icon={<Clock />}
          label="Tempo médio real"
          value={avgReal == null ? "—" : `${avgReal} min`}
        />
      </div>

      <section className="rounded-3xl bg-hero p-5 text-primary-foreground shadow-soft sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Select value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
            <SelectTrigger className="h-14 border-primary-foreground/30 bg-primary-foreground/10 sm:w-72">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Ordem de chegada (todos)</SelectItem>
              {(Object.keys(SERVICES) as Service[]).map((s) => (
                <SelectItem key={s} value={s}>
                  {SERVICES[s].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            onClick={callNext}
            disabled={busy}
            className="h-14 flex-1 rounded-2xl bg-success text-lg font-bold text-success-foreground hover:bg-success/90"
          >
            <BellRing className="size-6" /> Chamar Próxima Senha
          </Button>
        </div>
        <div className="mt-5 grid gap-3">
          {inService.length === 0 && (
            <p className="text-center opacity-80">Nenhuma senha em atendimento no momento.</p>
          )}
          {inService.map((t) => (
            <div
              key={t.id}
              className="flex flex-col gap-3 rounded-2xl bg-card p-4 text-card-foreground sm:flex-row sm:items-center"
            >
              <button onClick={() => setSelected(t)} className="flex-1 text-left">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Em atendimento
                </p>
                <p className="font-display text-4xl font-bold text-primary">{t.code}</p>
                <p className="text-sm">
                  {t.tutor_name} · {t.animal_name} ({SPECIES[t.species as Species]})
                </p>
              </button>
              <div className="flex gap-2">
                <Button
                  onClick={() =>
                    update(t.id, { status: "done", finished_at: new Date().toISOString() })
                  }
                  className="flex-1"
                >
                  <CheckCircle2 /> Finalizar Atendimento
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    update(t.id, { status: "no_show", finished_at: new Date().toISOString() })
                  }
                  className="flex-1"
                >
                  <UserX /> Não Compareceu
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border bg-card p-4 shadow-soft sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl text-primary">Fila ({waiting.length})</h2>
          <Button variant="outline" size="sm" onClick={() => setQrOpen(true)}>
            <QrCode /> QR Code da recepção
          </Button>
        </div>
        {tickets.isLoading ? (
          <Loader2 className="mx-auto animate-spin" />
        ) : waiting.length === 0 ? (
          <p className="py-6 text-center text-muted-foreground">Fila vazia.</p>
        ) : (
          <ul className="divide-y">
            {waiting.map((t, i) => (
              <li key={t.id}>
                <button
                  onClick={() => setSelected(t)}
                  className="flex w-full items-center gap-3 py-3 text-left hover:bg-muted/60 sm:px-2"
                >
                  <span className="w-6 text-sm text-muted-foreground">{i + 1}º</span>
                  <span className="w-24 whitespace-nowrap font-display text-lg font-bold text-primary">
                    {t.code}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{t.tutor_name}</span>
                    <span className="flex items-center gap-1 text-sm text-muted-foreground">
                      {t.species === "gato" ? (
                        <Cat className="size-4" />
                      ) : (
                        <Dog className="size-4" />
                      )}{" "}
                      {t.animal_name} · {SERVICES[t.service as Service].label}
                    </span>
                  </span>
                  <span className="text-sm text-muted-foreground">{fmtTime(t.created_at)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <TicketDialog ticket={selected} onClose={() => setSelected(null)} />
      <QrDialog open={qrOpen} onOpenChange={setQrOpen} />
      <WalkInTicketDialog open={walkIn} onOpenChange={setWalkIn} />
    </div>
  );
}
