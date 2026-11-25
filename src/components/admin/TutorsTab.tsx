import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Cat, Dog, Eye, FileText, Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AnimalFormDialog } from "@/components/AnimalFormDialog";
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
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { adminDeleteTutor, adminGetTutorEmail, adminSaveTutor } from "@/lib/admin.functions";
import { DOC_TYPES, MAX_DOC_BYTES, docExt } from "@/lib/documents";
import {
  SPECIES,
  isValidCpf,
  maskCep,
  maskCpf,
  maskPhone,
  onlyDigits,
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
        (digits.length > 0 &&
          (t.cpf.includes(digits) || onlyDigits(t.phone ?? "").includes(digits))),
    );
  }, [tutors.data, search]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-tutors"] });
    qc.invalidateQueries({ queryKey: ["admin-animal-counts"] });
    qc.invalidateQueries({ queryKey: ["admin-animals"] });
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
              placeholder="Buscar por nome, CPF ou telefone"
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
                <p className="truncate font-medium">{t.name ?? "Sem nome"}</p>
                <p className="text-sm text-muted-foreground">
                  {maskCpf(t.cpf)} · {t.phone ?? "sem telefone"} ·{" "}
                  {animalCounts.data?.get(t.id) ?? 0} animal(is)
                  {!t.doc_path && <span className="ml-2 text-destructive">sem documento</span>}
                </p>
              </div>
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
      <TutorViewDialog tutor={view} onClose={() => setView(null)} onChanged={refresh} />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir {toDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Apaga o cadastro, o documento e os animais deste tutor, cancela senhas ativas e remove
              os dados pessoais do histórico. Não dá para desfazer.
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

function TutorFormDialog({
  open,
  tutor,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  tutor: Tutor | null;
  onOpenChange: (o: boolean) => void;
  onSaved: () => void;
}) {
  const save = useServerFn(adminSaveTutor);
  const [f, setF] = useState({
    name: "",
    cpf: "",
    phone: "",
    cep: "",
    street: "",
    number: "",
    neighborhood: "",
    email: "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setF({
      name: tutor?.name ?? "",
      cpf: maskCpf(tutor?.cpf ?? ""),
      phone: tutor?.phone ?? "",
      cep: tutor?.cep ?? "",
      street: tutor?.street ?? "",
      number: tutor?.number ?? "",
      neighborhood: tutor?.neighborhood ?? "",
      email: "",
    });
    setFile(null);
    setError(null);
  }, [open, tutor]);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => {
    let v = e.target.value;
    if (k === "cpf") {
      v = maskCpf(v);
      setError(null);
    }
    if (k === "phone") v = maskPhone(v);
    if (k === "cep") v = maskCep(v);
    setF((p) => ({ ...p, [k]: v }));
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isValidCpf(f.cpf)) {
      toast.error("Informe um CPF válido");
      return;
    }
    if (f.phone.length < 14) {
      toast.error("Informe um telefone válido");
      return;
    }
    if (f.cep.length !== 9) {
      toast.error("Informe um CEP válido");
      return;
    }
    if (file && (file.size > MAX_DOC_BYTES || !DOC_TYPES.includes(file.type))) {
      toast.error("Documento: envie foto ou PDF de até 10 MB");
      return;
    }
    setBusy(true);
    try {
      const res = await save({ data: { ...f, ...(tutor ? { id: tutor.id } : {}) } });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      if (file) {
        const path = `${res.userId}/documento.${docExt(file.type)}`;
        const up = await supabase.storage
          .from("documents")
          .upload(path, file, { contentType: file.type, upsert: true });
        if (up.error) throw new Error("Tutor salvo, mas o documento não foi enviado");
        const { error: e2 } = await supabase
          .from("tutors")
          .update({ doc_path: path })
          .eq("id", res.id);
        if (e2) throw new Error("Tutor salvo, mas o documento não foi vinculado");
      }
      toast.success(tutor ? "Tutor atualizado" : "Tutor cadastrado");
      onOpenChange(false);
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar");
      onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {tutor ? "Editar tutor" : "Novo tutor (atendimento presencial)"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="t-name">Nome completo</Label>
            <Input id="t-name" required value={f.name} onChange={set("name")} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="t-cpf">CPF</Label>
              <Input
                id="t-cpf"
                required
                inputMode="numeric"
                value={f.cpf}
                onChange={set("cpf")}
                aria-invalid={!!error || (f.cpf.length === 14 && !isValidCpf(f.cpf))}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="t-phone">Telefone</Label>
              <Input
                id="t-phone"
                required
                inputMode="tel"
                value={f.phone}
                onChange={set("phone")}
              />
            </div>
          </div>
          {error && (
            <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
            <div className="grid gap-1.5">
              <Label htmlFor="t-cep">CEP</Label>
              <Input id="t-cep" required inputMode="numeric" value={f.cep} onChange={set("cep")} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="t-street">Rua</Label>
              <Input id="t-street" required value={f.street} onChange={set("street")} />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
            <div className="grid gap-1.5">
              <Label htmlFor="t-number">Número</Label>
              <Input id="t-number" required value={f.number} onChange={set("number")} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="t-nb">Bairro</Label>
              <Input id="t-nb" required value={f.neighborhood} onChange={set("neighborhood")} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="t-email">
              {tutor ? "Novo e-mail de acesso (em branco = manter)" : "E-mail de acesso (opcional)"}
            </Label>
            <Input id="t-email" type="email" value={f.email} onChange={set("email")} />
            <span className="text-xs text-muted-foreground">
              Com e-mail, o tutor entra depois pelo código enviado a ele e já encontra o cadastro
              pronto.
            </span>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="t-doc">
              Documento com foto {tutor?.doc_path ? "(já enviado; escolha outro para trocar)" : ""}
            </Label>
            <Input
              id="t-doc"
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>
          <Button type="submit" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />} Salvar
          </Button>
        </form>
      </DialogContent>
    </Dialog>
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

  return (
    <Dialog open={!!tutor} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        {tutor && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-2xl text-primary">{tutor.name}</DialogTitle>
            </DialogHeader>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">CPF</dt>
              <dd>{maskCpf(tutor.cpf)}</dd>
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
            </dl>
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
