import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Cat,
  Dog,
  Eye,
  FileText,
  Heart,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Ticket,
} from "lucide-react";
import { toast } from "sonner";
import { AnimalFormDialog } from "@/components/AnimalFormDialog";
import { TutorFormDialog } from "@/components/admin/TutorFormDialog";
import { WalkInTicketDialog } from "@/components/admin/WalkInTicketDialog";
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
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { adminDeleteTutor, adminGetTutorEmail } from "@/lib/admin.functions";
import { useCatalog } from "@/lib/catalog";
import {
  CONTACT_TYPES,
  SPECIES,
  formatAge,
  maskCpf,
  onlyDigits,
  type ContactType,
  type Species,
} from "@/lib/queue";

type Tutor = Tables<"tutors">;

export function TutorsTab({ isAdmin }: { isAdmin: boolean }) {
  const qc = useQueryClient();
  const remove = useServerFn(adminDeleteTutor);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<{ open: boolean; tutor: Tutor | null }>({
    open: false,
    tutor: null,
  });
  const [view, setView] = useState<Tutor | null>(null);
  const [toDelete, setToDelete] = useState<Tutor | null>(null);
  const [ticketFor, setTicketFor] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const tutors = useQuery({
    queryKey: ["admin-tutors"],
    queryFn: async () => {
      const { data, error } = await supabase.from("tutors").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });
  const animalCounts = useQuery({
    queryKey: ["admin-animal-counts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("animals").select("tutor_id");
      if (error) throw error;
      const m = new Map<string, number>();
      data.forEach((a) => m.set(a.tutor_id, (m.get(a.tutor_id) ?? 0) + 1));
      return m;
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const digits = onlyDigits(search);
    if (!q) return tutors.data ?? [];
    return (tutors.data ?? []).filter(
      (t) =>
        (t.name ?? "").toLowerCase().includes(q) ||
        t.tags.some((g) => g.toLowerCase().includes(q)) ||
        (digits.length > 0 &&
          (t.cpf.includes(digits) || onlyDigits(t.phone ?? "").includes(digits))),
    );
  }, [tutors.data, search]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-tutors"] });
    qc.invalidateQueries({ queryKey: ["admin-animal-counts"] });
    qc.invalidateQueries({ queryKey: ["admin-animals"] });
    qc.invalidateQueries({ queryKey: ["admin-tutor-options"] });
    qc.invalidateQueries({ queryKey: ["contacts"] });
  };

  return (
    <section className="rounded-3xl border bg-card p-4 shadow-soft sm:p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-display text-xl text-primary">Tutores ({tutors.data?.length ?? 0})</h2>
        <div className="flex gap-2">
          <div className="relative flex-1 sm:w-72">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, CPF, telefone ou marcação"
              className="pl-9"
            />
          </div>
          <Button onClick={() => setForm({ open: true, tutor: null })}>
            <Plus /> <span className="hidden sm:inline">Novo tutor</span>
          </Button>
        </div>
      </div>

      {tutors.isLoading ? (
        <Loader2 className="mx-auto animate-spin" />
      ) : filtered.length === 0 ? (
        <p className="py-6 text-center text-muted-foreground">Nenhum tutor encontrado.</p>
      ) : (
        <ul className="divide-y">
          {filtered.map((t) => (
            <li key={t.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 truncate font-medium">
                  {t.name ?? "Sem nome"}
                  {!t.active && <Badge variant="secondary">Inativo</Badge>}
                  {t.tags.map((g) => (
                    <Badge key={g} variant="outline">
                      {g}
                    </Badge>
                  ))}
                </p>
                <p className="text-sm text-muted-foreground">
                  {maskCpf(t.cpf)} · {t.phone ?? "sem telefone"} ·{" "}
                  {animalCounts.data?.get(t.id) ?? 0} animal(is)
                  {!t.doc_path && <span className="ml-2 text-destructive">sem documento</span>}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Gerar senha no balcão"
                title="Gerar senha no balcão"
                disabled={!t.active}
                onClick={() => setTicketFor(t.id)}
              >
                <Ticket />
              </Button>
              <Button variant="ghost" size="icon" aria-label="Ver" onClick={() => setView(t)}>
                <Eye />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Editar"
                onClick={() => setForm({ open: true, tutor: t })}
              >
                <Pencil />
              </Button>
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
            </li>
          ))}
        </ul>
      )}
      {(tutors.data?.length ?? 0) >= 1000 && (
        <p className="mt-3 text-xs text-muted-foreground">Mostrando os primeiros 1.000 tutores.</p>
      )}

      <TutorFormDialog
        key={form.tutor?.id ?? "new"}
        open={form.open}
        tutor={form.tutor}
        onOpenChange={(o) => setForm((p) => ({ ...p, open: o }))}
        onSaved={refresh}
      />
      <WalkInTicketDialog
        open={ticketFor !== null}
        initialTutorId={ticketFor}
        onOpenChange={(o) => {
          if (!o) setTicketFor(null);
        }}
      />
      <TutorViewDialog tutor={view} onClose={() => setView(null)} onChanged={refresh} />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir {toDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Apaga o cadastro, o documento, os contatos, os animais e as fotos deste tutor, cancela
              senhas ativas e remove os dados pessoais do histórico. Não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={async (e) => {
                e.preventDefault();
                if (!toDelete) return;
                setDeleting(true);
                try {
                  await remove({ data: { id: toDelete.id } });
                  toast.success("Tutor excluído");
                  setToDelete(null);
                  refresh();
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Não foi possível excluir");
                }
                setDeleting(false);
              }}
            >
              {deleting && <Loader2 className="animate-spin" />} Sim, excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function TutorViewDialog({
  tutor,
  onClose,
  onChanged,
}: {
  tutor: Tutor | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const getEmail = useServerFn(adminGetTutorEmail);
  const catalog = useCatalog();
  const animals = useQuery({
    queryKey: ["admin-tutor-animals", tutor?.id],
    enabled: !!tutor,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("animals")
        .select("*")
        .eq("tutor_id", tutor!.id)
        .order("name");
      if (error) throw error;
      return data;
    },
  });
  const contacts = useQuery({
    queryKey: ["contacts", tutor?.id],
    enabled: !!tutor,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tutor_contacts")
        .select("*")
        .eq("tutor_id", tutor!.id)
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const email = useQuery({
    queryKey: ["admin-tutor-email", tutor?.user_id],
    enabled: !!tutor,
    queryFn: () => getEmail({ data: { userId: tutor!.user_id } }),
  });
  const doc = useQuery({
    queryKey: ["doc", tutor?.doc_path],
    enabled: !!tutor?.doc_path,
    queryFn: async () =>
      (await supabase.storage.from("documents").createSignedUrl(tutor!.doc_path!, 600)).data
        ?.signedUrl ?? null,
  });
  const [animalForm, setAnimalForm] = useState<{ open: boolean; animal: Tables<"animals"> | null }>(
    { open: false, animal: null },
  );
  const isPdf = tutor?.doc_path?.endsWith(".pdf");
  const referral = (catalog.data ?? []).find((i) => i.id === tutor?.referral_id)?.name;

  return (
    <Dialog open={!!tutor} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        {tutor && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-2xl text-primary">
                {tutor.name}{" "}
                {!tutor.active && (
                  <Badge variant="secondary" className="align-middle">
                    Inativo
                  </Badge>
                )}
              </DialogTitle>
            </DialogHeader>
            {tutor.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tutor.tags.map((g) => (
                  <Badge key={g} variant="outline">
                    {g}
                  </Badge>
                ))}
              </div>
            )}
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">CPF</dt>
              <dd>{maskCpf(tutor.cpf)}</dd>
              <dt className="text-muted-foreground">RG</dt>
              <dd>{tutor.rg || "—"}</dd>
              <dt className="text-muted-foreground">Nascimento</dt>
              <dd>
                {tutor.birth_date
                  ? new Date(`${tutor.birth_date}T00:00:00`).toLocaleDateString("pt-BR")
                  : "—"}
              </dd>
              <dt className="text-muted-foreground">Telefone</dt>
              <dd>{tutor.phone}</dd>
              <dt className="text-muted-foreground">E-mail</dt>
              <dd>
                {email.isLoading
                  ? "…"
                  : (email.data?.email ?? (
                      <span className="text-muted-foreground">
                        sem e-mail (cadastro presencial)
                      </span>
                    ))}
              </dd>
              <dt className="text-muted-foreground">Endereço</dt>
              <dd>
                {tutor.street}, {tutor.number} — {tutor.neighborhood}, Barretos/SP · CEP {tutor.cep}
              </dd>
              <dt className="text-muted-foreground">Como conheceu</dt>
              <dd>{referral ?? "—"}</dd>
              {tutor.notes && (
                <>
                  <dt className="text-muted-foreground">Observações</dt>
                  <dd className="whitespace-pre-wrap">{tutor.notes}</dd>
                </>
              )}
            </dl>

            {(contacts.data ?? []).length > 0 && (
              <div>
                <p className="mb-2 text-sm font-semibold">Outros contatos</p>
                <ul className="grid gap-1.5">
                  {contacts.data!.map((c) => (
                    <li
                      key={c.id}
                      className="flex items-center gap-2 rounded-xl bg-muted p-2.5 text-sm"
                    >
                      <span className="flex-1">
                        <b>{CONTACT_TYPES[c.type as ContactType]}:</b> {c.value}
                        {c.notes && <span className="text-muted-foreground"> — {c.notes}</span>}
                      </span>
                      {c.notify && (
                        <Bell className="size-4 text-success" aria-label="Aceita avisos" />
                      )}
                      {c.is_primary && (
                        <Heart className="size-4 text-primary" aria-label="Contato principal" />
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-semibold">Animais</p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setAnimalForm({ open: true, animal: null })}
                >
                  <Plus /> Adicionar
                </Button>
              </div>
              {(animals.data ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum animal.</p>
              ) : (
                <ul className="grid gap-1.5">
                  {animals.data!.map((a) => (
                    <li
                      key={a.id}
                      className="flex items-center gap-2 rounded-xl bg-muted p-2.5 text-sm"
                    >
                      {a.species === "gato" ? (
                        <Cat className="size-4 text-primary" />
                      ) : (
                        <Dog className="size-4 text-primary" />
                      )}
                      <span className="flex-1">
                        {a.name} ({SPECIES[a.species as Species]})
                        {formatAge(a.birth_date) && ` · ${formatAge(a.birth_date)}`}
                        {!a.active && (
                          <Badge variant="secondary" className="ml-2">
                            Inativo
                          </Badge>
                        )}
                      </span>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-7"
                        aria-label="Editar animal"
                        onClick={() => setAnimalForm({ open: true, animal: a })}
                      >
                        <Pencil />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold">Documento com foto</p>
              {!tutor.doc_path ? (
                <p className="text-sm text-destructive">Nenhum documento enviado.</p>
              ) : doc.isLoading ? (
                <Loader2 className="animate-spin" />
              ) : !doc.data ? (
                <p className="text-sm text-destructive">Não foi possível abrir o documento.</p>
              ) : isPdf ? (
                <Button asChild variant="outline">
                  <a href={doc.data} target="_blank" rel="noreferrer">
                    <FileText /> Abrir PDF
                  </a>
                </Button>
              ) : (
                <a href={doc.data} target="_blank" rel="noreferrer">
                  <img
                    src={doc.data}
                    alt="Documento do tutor"
                    className="max-h-64 w-full rounded-2xl border bg-muted object-contain"
                  />
                </a>
              )}
            </div>
            <AnimalFormDialog
              open={animalForm.open}
              animal={animalForm.animal}
              tutorId={tutor.id}
              staff
              onOpenChange={(o) => setAnimalForm((p) => ({ ...p, open: o }))}
              onSaved={() => {
                animals.refetch();
                onChanged();
              }}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
