import { useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { ContactsEditor } from "@/components/ContactsEditor";
import { TutorFields, tutorToForm, type TutorFormState } from "@/components/TutorFields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { adminSaveTutor } from "@/lib/admin.functions";
import { itemsOf, useCatalog } from "@/lib/catalog";
import { saveContacts, type ContactDraft } from "@/lib/contacts";
import { DOC_TYPES, MAX_DOC_BYTES, docExt } from "@/lib/documents";
import { isValidCpf, parseTags, type ContactType } from "@/lib/queue";

type Tutor = Tables<"tutors">;

export function TutorFormDialog({
  open,
  tutor,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  tutor: Tutor | null;
  onOpenChange: (o: boolean) => void;
  onSaved: (saved?: { id: string }) => void;
}) {
  const save = useServerFn(adminSaveTutor);
  const catalog = useCatalog();
  const [f, setF] = useState<TutorFormState>(() => tutorToForm(tutor));
  const [email, setEmail] = useState("");
  const [active, setActive] = useState(true);
  const [tags, setTags] = useState("");
  const [contacts, setContacts] = useState<ContactDraft[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saved = useQuery({
    queryKey: ["contacts", tutor?.id],
    enabled: open && !!tutor,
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

  useEffect(() => {
    if (!open) return;
    setF(tutorToForm(tutor));
    setEmail("");
    setActive(tutor?.active ?? true);
    setTags((tutor?.tags ?? []).join(", "));
    setFile(null);
    setError(null);
    if (!tutor) setContacts([]);
  }, [open, tutor]);

  useEffect(() => {
    if (saved.data) {
      setContacts(
        saved.data.map((c) => ({
          id: c.id,
          type: c.type as ContactType,
          value: c.value,
          notes: c.notes ?? "",
          notify: c.notify,
          is_primary: c.is_primary,
        })),
      );
    }
  }, [saved.data]);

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
      const res = await save({
        data: { ...f, email, active, tags: parseTags(tags), ...(tutor ? { id: tutor.id } : {}) },
      });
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
      if (!tutor || saved.isSuccess) await saveContacts(res.id, contacts);
      toast.success(tutor ? "Tutor atualizado" : "Tutor cadastrado");
      onOpenChange(false);
      onSaved({ id: res.id });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar");
      onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {tutor ? "Editar tutor" : "Novo tutor (atendimento presencial)"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4">
          <label className="flex items-center justify-between rounded-2xl bg-muted p-3 text-sm font-medium">
            Cadastro {active ? "ativo" : "inativo"}
            <Switch checked={active} onCheckedChange={setActive} aria-label="Cadastro ativo" />
          </label>
          {!active && (
            <p className="-mt-2 text-xs text-muted-foreground">
              Cadastro inativo não consegue retirar senha.
            </p>
          )}

          <TutorFields
            form={f}
            setForm={(n) => {
              if (n.cpf !== f.cpf) setError(null);
              setF(n);
            }}
            referralItems={itemsOf(catalog.data, "referral", null, f.referral_id)}
            canAddCatalog
            cpfError={error ?? undefined}
          />

          <div className="grid gap-1.5">
            <Label htmlFor="t-tags">Marcações (separe por vírgula)</Label>
            <Input
              id="t-tags"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="ex.: voluntário, doador"
            />
            <span className="text-xs text-muted-foreground">Visíveis só para a equipe.</span>
          </div>

          <div>
            <Label className="mb-2 block">Outros contatos</Label>
            <ContactsEditor value={contacts} onChange={setContacts} />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="t-email">
              {tutor ? "Novo e-mail de acesso (em branco = manter)" : "E-mail de acesso (opcional)"}
            </Label>
            <Input
              id="t-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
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
