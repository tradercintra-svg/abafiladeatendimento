import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, Eye, Loader2, Pencil, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { SERVICES, STATUS_LABEL, type Service, type TicketStatus } from "@/lib/queue";
import { TicketDialog } from "./TicketDialog";

type Ticket = Tables<"tickets">;
const STATUSES = Object.keys(STATUS_LABEL) as TicketStatus[];
const fmt = (s: string | null) =>
  s
    ? new Date(s).toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
const dayStart = (d: string) => new Date(`${d}T00:00:00`).toISOString();
const dayEnd = (d: string) => new Date(`${d}T23:59:59.999`).toISOString();
const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function HistoryTab({ isAdmin }: { isAdmin: boolean }) {
  const qc = useQueryClient();
  const [from, setFrom] = useState(() => isoDay(new Date(Date.now() - 6 * 86400000)));
  const [to, setTo] = useState(() => isoDay(new Date()));
  const [status, setStatus] = useState<"all" | TicketStatus>("all");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<Ticket | null>(null);
  const [edit, setEdit] = useState<Ticket | null>(null);
  const [toDelete, setToDelete] = useState<Ticket | null>(null);

  const tickets = useQuery({
    queryKey: ["history", from, to, status],
    queryFn: async () => {
      let q = supabase
        .from("tickets")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);
      if (from) q = q.gte("created_at", dayStart(from));
      if (to) q = q.lte("created_at", dayEnd(to));
      if (status !== "all") q = q.eq("status", status);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tickets.data ?? [];
    return (tickets.data ?? []).filter(
      (t) =>
        t.code.toLowerCase().includes(q) ||
        t.tutor_name.toLowerCase().includes(q) ||
        t.animal_name.toLowerCase().includes(q),
    );
  }, [tickets.data, search]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["history"] });
    qc.invalidateQueries({ queryKey: ["tickets"] });
  };

  async function cancel(t: Ticket) {
    const { error } = await supabase
      .from("tickets")
      .update({ status: "cancelled", finished_at: new Date().toISOString() })
      .eq("id", t.id);
    if (error) toast.error("Não foi possível cancelar");
    else toast.success(`Senha ${t.code} cancelada`);
    refresh();
  }

  async function remove() {
    if (!toDelete) return;
    const { error } = await supabase.from("tickets").delete().eq("id", toDelete.id);
    if (error) {
      toast.error("Não foi possível excluir");
      return;
    }
    toast.success("Senha excluída");
    setToDelete(null);
    refresh();
  }

  return (
    <section className="rounded-3xl border bg-card p-4 shadow-soft sm:p-6">
      <h2 className="mb-4 font-display text-xl text-primary">Histórico de senhas</h2>
      <div className="mb-4 grid gap-3 sm:grid-cols-[auto_auto_auto_1fr]">
        <div className="grid gap-1.5">
          <Label htmlFor="h-from">De</Label>
          <Input id="h-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="h-to">Até</Label>
          <Input id="h-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label>Status</Label>
          <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
            <SelectTrigger className="sm:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              {STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {STATUS_LABEL[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="h-q">Buscar</Label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="h-q"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Senha, tutor ou animal"
              className="pl-9"
            />
          </div>
        </div>
      </div>

      {tickets.isLoading ? (
        <Loader2 className="mx-auto animate-spin" />
      ) : filtered.length === 0 ? (
        <p className="py-6 text-center text-muted-foreground">Nenhuma senha no período.</p>
      ) : (
        <ul className="divide-y">
          {filtered.map((t) => {
            const active = t.status === "waiting" || t.status === "called";
            return (
              <li key={t.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="w-24 font-display text-lg font-bold text-primary">{t.code}</span>
                <div className="min-w-0 flex-1 basis-40">
                  <p className="truncate font-medium">{t.tutor_name}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {t.animal_name} · {SERVICES[t.service as Service].label} · {fmt(t.created_at)}
                  </p>
                </div>
                <Badge variant={active ? "default" : "secondary"}>
                  {STATUS_LABEL[t.status as TicketStatus]}
                </Badge>
                <div className="flex">
                  <Button variant="ghost" size="icon" aria-label="Ver" onClick={() => setView(t)}>
                    <Eye />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Editar"
                    onClick={() => setEdit(t)}
                  >
                    <Pencil />
                  </Button>
                  {active && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Cancelar senha"
                      onClick={() => cancel(t)}
                    >
                      <Ban />
                    </Button>
                  )}
                  {isAdmin && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Excluir"
                      onClick={() => setToDelete(t)}
                    >
                      <Trash2 className="text-destructive" />
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {(tickets.data?.length ?? 0) >= 500 && (
        <p className="mt-3 text-xs text-muted-foreground">
          Mostrando as 500 senhas mais recentes. Reduza o período para ver as demais.
        </p>
      )}

      <TicketDialog ticket={view} onClose={() => setView(null)} />
      <EditTicketDialog ticket={edit} onClose={() => setEdit(null)} onSaved={refresh} />
      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a senha {toDelete?.code}?</AlertDialogTitle>
            <AlertDialogDescription>
              O registro some do histórico e das estatísticas. Não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Sim, excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function EditTicketDialog({
  ticket,
  onClose,
  onSaved,
}: {
  ticket: Ticket | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [status, setStatus] = useState<TicketStatus>("waiting");
  const [service, setService] = useState<Service>("consulta");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ticket) {
      setStatus(ticket.status as TicketStatus);
      setService(ticket.service as Service);
    }
  }, [ticket]);

  async function save() {
    if (!ticket) return;
    const now = new Date().toISOString();
    const patch: Partial<Ticket> = { status, service };
    if (status === "waiting") {
      patch.called_at = null;
      patch.finished_at = null;
    }
    if (status === "called") {
      patch.called_at = ticket.called_at ?? now;
      patch.finished_at = null;
    }
    if (status === "done" || status === "no_show" || status === "cancelled") {
      patch.finished_at = ticket.finished_at ?? now;
    }
    setBusy(true);
    const { error } = await supabase.from("tickets").update(patch).eq("id", ticket.id);
    setBusy(false);
    if (error) {
      toast.error(
        error.code === "23505" ? "Este tutor já tem outra senha ativa." : "Não foi possível salvar",
      );
      return;
    }
    toast.success("Senha atualizada");
    onClose();
    onSaved();
  }

  return (
    <Dialog open={!!ticket} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Editar senha {ticket?.code}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label>Status</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as TicketStatus)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label>Serviço</Label>
            <Select value={service} onValueChange={(v) => setService(v as Service)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(SERVICES) as Service[]).map((s) => (
                  <SelectItem key={s} value={s}>
                    {SERVICES[s].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p className="text-xs text-muted-foreground">
            O código da senha não muda ao trocar o serviço.
          </p>
          <Button onClick={save} disabled={busy}>
            {busy && <Loader2 className="animate-spin" />} Salvar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
