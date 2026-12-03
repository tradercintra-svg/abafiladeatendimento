import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Cat,
  CheckCircle2,
  Dog,
  Loader2,
  Plus,
  Printer,
  Search,
  Ticket,
  TriangleAlert,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { AnimalFormDialog } from "@/components/AnimalFormDialog";
import { TutorFormDialog } from "@/components/admin/TutorFormDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { supabase } from "@/integrations/supabase/client";
import { printSlip, type SlipData } from "@/lib/print-ticket";
import { SERVICES, estimateWait, formatAge, maskCpf, onlyDigits, type Service } from "@/lib/queue";
import { cn } from "@/lib/utils";

/** Senha no balcão: a equipe escolhe (ou cadastra) o tutor e o animal e entrega a senha impressa. */
export function WalkInTicketDialog({
  open,
  onOpenChange,
  initialTutorId = null,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initialTutorId?: string | null;
}) {
  const qc = useQueryClient();
  const [tutorId, setTutorId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [animalId, setAnimalId] = useState("");
  const [service, setService] = useState<Service>("consulta");
  const [declared, setDeclared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [newTutor, setNewTutor] = useState(false);
  const [newAnimal, setNewAnimal] = useState(false);
  const [slip, setSlip] = useState<SlipData | null>(null);

  useEffect(() => {
    if (!open) return;
    setTutorId(initialTutorId);
    setSearch("");
    setAnimalId("");
    setService("consulta");
    setDeclared(false);
    setSlip(null);
  }, [open, initialTutorId]);

  const tutors = useQuery({
    queryKey: ["admin-tutors"],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.from("tutors").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });
  const tutor = (tutors.data ?? []).find((t) => t.id === tutorId) ?? null;

  const animals = useQuery({
    queryKey: ["admin-tutor-animals", tutorId],
    enabled: open && !!tutorId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("animals")
        .select("*")
        .eq("tutor_id", tutorId!)
        .order("name");
      if (error) throw error;
      return data;
    },
  });
  const activeTicket = useQuery({
    queryKey: ["active-ticket-admin", tutorId],
    enabled: open && !!tutorId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tickets")
        .select("id, code")
        .eq("tutor_id", tutorId!)
        .in("status", ["waiting", "called"])
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const usableAnimals = useMemo(() => (animals.data ?? []).filter((a) => a.active), [animals.data]);
  useEffect(() => {
    if (!animalId && usableAnimals.length > 0) setAnimalId(usableAnimals[0]!.id);
  }, [usableAnimals, animalId]);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    const digits = onlyDigits(search);
    if (q.length < 2 && digits.length < 3) return [];
    return (tutors.data ?? [])
      .filter(
        (t) =>
          (t.name ?? "").toLowerCase().includes(q) ||
          (digits.length >= 3 &&
            (t.cpf.includes(digits) || onlyDigits(t.phone ?? "").includes(digits))),
      )
      .slice(0, 8);
  }, [tutors.data, search]);

  async function emit() {
    if (!tutor || !animalId) return;
    if (!declared) {
      toast.error("Confirme a declaração de residência em Barretos-SP");
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("staff_create_ticket", {
        p_tutor_id: tutor.id,
        p_animal_id: animalId,
        p_service: service,
      });
      if (error) throw new Error(error.message);
      const row = data?.[0];
      if (!row) throw new Error("Não foi possível gerar a senha");

      const [{ count }, settings] = await Promise.all([
        supabase
          .from("tickets")
          .select("id", { count: "exact", head: true })
          .eq("status", "waiting"),
        supabase.from("settings").select("avg_minutes").eq("id", 1).single(),
      ]);
      const ahead = Math.max(0, (count ?? 1) - 1);
      const animal = (animals.data ?? []).find((a) => a.id === animalId);
      setSlip({
        code: row.code,
        tutorName: tutor.name ?? "",
        animalName: animal?.name ?? "",
        serviceLabel: SERVICES[service].label,
        createdAt: new Date(),
        ahead,
        waitMinutes: settings.data ? estimateWait(ahead, settings.data.avg_minutes) : null,
      });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["tickets"] }),
        qc.invalidateQueries({ queryKey: ["history"] }),
        qc.invalidateQueries({ queryKey: ["active-ticket-admin"] }),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível gerar a senha");
    } finally {
      setBusy(false);
    }
  }

  function print() {
    if (slip && !printSlip(slip)) {
      toast.error(
        "O navegador bloqueou a janela de impressão. Libere os pop-ups para este site e tente de novo.",
      );
    }
  }

  const blocked = !!tutor && (!tutor.active || !!activeTicket.data);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Ticket className="size-5" /> Nova senha presencial
          </DialogTitle>
        </DialogHeader>

        {slip ? (
          <div className="grid gap-4 text-center">
            <CheckCircle2 className="mx-auto size-10 text-success" />
            <div>
              <p className="text-sm text-muted-foreground">Senha gerada</p>
              <p className="font-display text-6xl font-bold text-primary">{slip.code}</p>
              <p className="mt-2 text-sm">
                {slip.tutorName} · {slip.animalName} · {slip.serviceLabel}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {slip.ahead === 0 ? "Próximo a ser chamado." : `${slip.ahead} pessoa(s) na frente.`}
              </p>
            </div>
            <Button size="lg" className="h-14 rounded-2xl text-lg" onClick={print}>
              <Printer /> Imprimir senha
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setSlip(null);
                  setTutorId(null);
                  setSearch("");
                  setAnimalId("");
                  setDeclared(false);
                }}
              >
                Outra senha
              </Button>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Fechar
              </Button>
            </div>
          </div>
        ) : !tutor ? (
          <div className="grid gap-4">
            <p className="text-sm text-muted-foreground">
              Busque o tutor pelo nome, CPF ou telefone.
            </p>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nome, CPF ou telefone"
                className="pl-9"
              />
            </div>
            {tutors.isLoading && <Loader2 className="mx-auto animate-spin" />}
            {matches.length > 0 && (
              <ul className="divide-y rounded-2xl border">
                {matches.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setTutorId(t.id);
                        setAnimalId("");
                      }}
                      className="flex w-full items-center gap-3 p-3 text-left hover:bg-muted/60"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{t.name}</span>
                        <span className="text-sm text-muted-foreground">
                          {maskCpf(t.cpf)} · {t.phone}
                        </span>
                      </span>
                      {!t.active && <Badge variant="secondary">Inativo</Badge>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {search.trim().length >= 2 && matches.length === 0 && !tutors.isLoading && (
              <p className="text-center text-sm text-muted-foreground">Nenhum tutor encontrado.</p>
            )}
            <Button type="button" variant="outline" onClick={() => setNewTutor(true)}>
              <UserPlus /> Cadastrar novo tutor
            </Button>
          </div>
        ) : (
          <div className="grid gap-5">
            <div className="flex items-start gap-3 rounded-2xl bg-muted p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{tutor.name}</p>
                <p className="text-sm text-muted-foreground">
                  {maskCpf(tutor.cpf)} · {tutor.phone}
                </p>
                {!tutor.doc_path && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Sem documento anexado: confira o documento pessoalmente.
                  </p>
                )}
              </div>
              {!initialTutorId && (
                <Button size="sm" variant="ghost" onClick={() => setTutorId(null)}>
                  Trocar
                </Button>
              )}
            </div>

            {!tutor.active && (
              <p
                role="alert"
                className="flex gap-2 rounded-2xl bg-destructive/10 p-3 text-sm text-destructive"
              >
                <TriangleAlert className="mt-0.5 size-4 shrink-0" /> Cadastro inativo. Reative o
                tutor na aba Tutores para gerar senha.
              </p>
            )}
            {activeTicket.data && (
              <p
                role="alert"
                className="flex gap-2 rounded-2xl bg-destructive/10 p-3 text-sm text-destructive"
              >
                <TriangleAlert className="mt-0.5 size-4 shrink-0" /> Este tutor já tem a senha{" "}
                {activeTicket.data.code} em andamento.
              </p>
            )}

            {!blocked && (
              <>
                <section>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="font-display text-lg text-primary">Animal</h3>
                    <Button size="sm" variant="outline" onClick={() => setNewAnimal(true)}>
                      <Plus /> Novo animal
                    </Button>
                  </div>
                  {animals.isLoading ? (
                    <Loader2 className="mx-auto animate-spin" />
                  ) : usableAnimals.length === 0 ? (
                    <p className="rounded-2xl bg-muted p-4 text-center text-sm text-muted-foreground">
                      Este tutor ainda não tem animal cadastrado. Use "Novo animal".
                    </p>
                  ) : (
                    <RadioGroup value={animalId} onValueChange={setAnimalId} className="grid gap-2">
                      {usableAnimals.map((a) => (
                        <label
                          key={a.id}
                          className={cn(
                            "flex cursor-pointer items-center gap-3 rounded-xl border p-3",
                            animalId === a.id && "border-primary bg-secondary/60",
                          )}
                        >
                          <RadioGroupItem value={a.id} />
                          {a.species === "gato" ? (
                            <Cat className="size-5 text-primary" />
                          ) : (
                            <Dog className="size-5 text-primary" />
                          )}
                          <span className="font-medium">{a.name}</span>
                          {formatAge(a.birth_date) && (
                            <span className="text-sm text-muted-foreground">
                              {formatAge(a.birth_date)}
                            </span>
                          )}
                        </label>
                      ))}
                    </RadioGroup>
                  )}
                </section>

                <section>
                  <h3 className="mb-2 font-display text-lg text-primary">Tipo de atendimento</h3>
                  <RadioGroup
                    value={service}
                    onValueChange={(v) => setService(v as Service)}
                    className="grid gap-2"
                  >
                    {(Object.keys(SERVICES) as Service[]).map((s) => (
                      <label
                        key={s}
                        className={cn(
                          "flex cursor-pointer items-center gap-3 rounded-xl border p-3",
                          service === s && "border-primary bg-secondary/60",
                        )}
                      >
                        <RadioGroupItem value={s} /> {SERVICES[s].label}
                      </label>
                    ))}
                  </RadioGroup>
                </section>

                <label className="flex items-start gap-3 rounded-2xl bg-muted p-4">
                  <Checkbox
                    checked={declared}
                    onCheckedChange={(v) => setDeclared(v === true)}
                    className="mt-0.5"
                  />
                  <span className="text-sm">
                    O tutor declarou que as informações são verdadeiras e que reside em Barretos-SP.
                  </span>
                </label>

                <Button
                  size="lg"
                  className="h-14 rounded-2xl text-lg"
                  disabled={busy || !animalId}
                  onClick={emit}
                >
                  {busy ? <Loader2 className="animate-spin" /> : <Ticket />} Gerar senha
                </Button>
              </>
            )}
          </div>
        )}

        <TutorFormDialog
          open={newTutor}
          tutor={null}
          onOpenChange={setNewTutor}
          onSaved={async (saved) => {
            await Promise.all([
              qc.invalidateQueries({ queryKey: ["admin-tutors"] }),
              qc.invalidateQueries({ queryKey: ["admin-animal-counts"] }),
            ]);
            await qc.refetchQueries({ queryKey: ["admin-tutors"] });
            if (saved?.id) {
              setTutorId(saved.id);
              setAnimalId("");
            }
          }}
        />
        {tutor && (
          <AnimalFormDialog
            staff
            open={newAnimal}
            animal={null}
            tutorId={tutor.id}
            onOpenChange={setNewAnimal}
            onSaved={async () => {
              const prev = new Set((animals.data ?? []).map((a) => a.id));
              const { data } = await animals.refetch();
              const created = (data ?? []).find((a) => !prev.has(a.id));
              if (created) setAnimalId(created.id);
              qc.invalidateQueries({ queryKey: ["admin-animal-counts"] });
              qc.invalidateQueries({ queryKey: ["admin-animals"] });
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
