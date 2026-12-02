import { useEffect, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, CheckCircle2, FileText, ImagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { ContactsEditor } from "@/components/ContactsEditor";
import { TutorFields, tutorToForm, type TutorFormState } from "@/components/TutorFields";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { itemsOf, useCatalog } from "@/lib/catalog";
import { saveContacts, type ContactDraft } from "@/lib/contacts";
import { DOC_TYPES, MAX_DOC_BYTES, docExt } from "@/lib/documents";
import { isValidCpf } from "@/lib/queue";
import { saveTutorProfile } from "@/lib/tutor.functions";

type Dup = { maskedEmail: string | null; walkIn: boolean } | null;

export function ProfileForm({
  tutor,
  userId,
  onSaved,
  submitLabel = "Salvar cadastro",
}: {
  tutor: Tables<"tutors"> | null;
  userId: string;
  onSaved?: () => void;
  submitLabel?: string;
}) {
  const qc = useQueryClient();
  const save = useServerFn(saveTutorProfile);
  const catalog = useCatalog();
  const [f, setF] = useState<TutorFormState>(() => tutorToForm(tutor));
  const [contacts, setContacts] = useState<ContactDraft[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dup, setDup] = useState<Dup>(null);

  const saved = useQuery({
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
  useEffect(() => {
    if (saved.data) {
      setContacts(
        saved.data.map((c) => ({
          id: c.id,
          type: c.type as ContactDraft["type"],
          value: c.value,
          notes: c.notes ?? "",
          notify: c.notify,
          is_primary: c.is_primary,
        })),
      );
    }
  }, [saved.data]);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const pick = (fl: File | undefined) => {
    if (!fl) return;
    if (fl.size > MAX_DOC_BYTES) {
      toast.error("Arquivo maior que 10 MB");
      return;
    }
    if (!DOC_TYPES.includes(fl.type)) {
      toast.error("Envie uma foto ou PDF");
      return;
    }
    setFile(fl);
    setPreview(fl.type.startsWith("image/") ? URL.createObjectURL(fl) : null);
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
    if (!file && !tutor?.doc_path) {
      toast.error("Anexe a foto do RG ou CNH");
      return;
    }
    setBusy(true);
    try {
      let docPath = tutor?.doc_path ?? "";
      if (file) {
        const path = `${userId}/documento.${docExt(file.type)}`;
        const up = await supabase.storage
          .from("documents")
          .upload(path, file, { contentType: file.type, upsert: true });
        if (up.error) throw new Error("Falha ao enviar o documento");
        docPath = path;
      }
      const res = await save({ data: { ...f, doc_path: docPath } });
      if (!res.ok) {
        setDup({ maskedEmail: res.maskedEmail, walkIn: res.walkIn });
        return;
      }
      if (saved.isSuccess || !tutor) await saveContacts(res.id, contacts);
      await qc.invalidateQueries({ queryKey: ["tutor"] });
      await qc.invalidateQueries({ queryKey: ["contacts"] });
      toast.success("Cadastro salvo!");
      setFile(null);
      setPreview(null);
      onSaved?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar");
    } finally {
      setBusy(false);
    }
  }

  const dupMessage = dup && (
    <>
      <p className="font-semibold">Este CPF já possui cadastro.</p>
      {dup.walkIn ? (
        <p className="mt-1">
          Ele foi cadastrado presencialmente pela equipe. Procure a recepção da ABA para vincular o
          seu e-mail.
        </p>
      ) : dup.maskedEmail ? (
        <p className="mt-1">
          Ele está ligado à conta <b>{dup.maskedEmail}</b>. Saia desta conta e{" "}
          <Link to="/entrar" className="underline">
            entre com esse e-mail
          </Link>
          .
        </p>
      ) : (
        <p className="mt-1">Procure a equipe da ABA para ajudar com o acesso.</p>
      )}
    </>
  );

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <TutorFields
        form={f}
        setForm={(next) => {
          if (next.cpf !== f.cpf) setDup(null);
          setF(next);
        }}
        cpfLocked={!!tutor}
        cpfError={dupMessage || undefined}
        referralItems={itemsOf(catalog.data, "referral", null, f.referral_id)}
      />

      <div>
        <Label className="mb-2 block">Outros contatos</Label>
        <ContactsEditor value={contacts} onChange={setContacts} />
      </div>

      <div>
        <Label className="mb-2 block">Documento com foto (RG ou CNH) *</Label>
        {tutor?.doc_path && !file && (
          <p className="mb-2 flex items-center gap-2 text-sm text-success">
            <CheckCircle2 className="size-4" /> Documento já enviado. Envie outro só se quiser
            substituir.
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary/40 p-4 font-medium text-primary hover:bg-muted">
            <Camera className="h-5 w-5" /> Tirar foto
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => pick(e.target.files?.[0])}
            />
          </label>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary/40 p-4 font-medium text-primary hover:bg-muted">
            <ImagePlus className="h-5 w-5" /> Escolher arquivo
            <input
              type="file"
              accept="image/*,application/pdf"
              className="sr-only"
              onChange={(e) => pick(e.target.files?.[0])}
            />
          </label>
        </div>
        {file && (
          <div className="mt-3 overflow-hidden rounded-2xl border bg-muted">
            {preview ? (
              <img
                src={preview}
                alt="Pré-visualização do documento"
                className="max-h-72 w-full object-contain"
              />
            ) : (
              <div className="flex items-center gap-2 p-4">
                <FileText className="h-5 w-5" /> {file.name}
              </div>
            )}
          </div>
        )}
      </div>

      <Button type="submit" size="lg" disabled={busy} className="h-12 rounded-2xl">
        {busy && <Loader2 className="animate-spin" />} {submitLabel}
      </Button>
    </form>
  );
}
