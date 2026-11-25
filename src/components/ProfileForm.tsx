import { useEffect, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, CheckCircle2, FileText, ImagePlus, Loader2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { saveTutorProfile } from "@/lib/tutor.functions";
import { DOC_TYPES, MAX_DOC_BYTES, docExt } from "@/lib/documents";
import { isValidCpf, maskCep, maskCpf, maskPhone } from "@/lib/queue";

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
  const [f, setF] = useState({
    name: tutor?.name ?? "",
    cpf: maskCpf(tutor?.cpf ?? ""),
    phone: tutor?.phone ?? "",
    cep: tutor?.cep ?? "",
    street: tutor?.street ?? "",
    number: tutor?.number ?? "",
    neighborhood: tutor?.neighborhood ?? "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dup, setDup] = useState<Dup>(null);
  const cpfLocked = !!tutor;

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => {
    let v = e.target.value;
    if (k === "cpf") {
      v = maskCpf(v);
      setDup(null);
    }
    if (k === "phone") v = maskPhone(v);
    if (k === "cep") v = maskCep(v);
    setF((p) => ({ ...p, [k]: v }));
  };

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

  const cpfInvalid = f.cpf.length === 14 && !isValidCpf(f.cpf);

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
      await qc.invalidateQueries({ queryKey: ["tutor"] });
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

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <Field label="Nome completo" id="name">
        <Input id="name" required value={f.name} onChange={set("name")} autoComplete="name" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="CPF"
          id="cpf"
          error={cpfInvalid ? "CPF inválido" : undefined}
          hint={
            cpfLocked
              ? "O CPF não pode ser alterado. Se estiver errado, procure a equipe da ABA."
              : undefined
          }
        >
          <Input
            id="cpf"
            required
            inputMode="numeric"
            placeholder="000.000.000-00"
            value={f.cpf}
            onChange={set("cpf")}
            aria-invalid={cpfInvalid || !!dup}
            disabled={cpfLocked}
          />
        </Field>
        <Field label="Telefone / WhatsApp" id="phone">
          <Input
            id="phone"
            required
            inputMode="tel"
            placeholder="(17) 99999-9999"
            value={f.phone}
            onChange={set("phone")}
            autoComplete="tel"
          />
        </Field>
      </div>

      {dup && (
        <div
          role="alert"
          className="flex gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm"
        >
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div>
            <p className="font-semibold">Este CPF já possui cadastro.</p>
            {dup.walkIn ? (
              <p className="mt-1">
                Ele foi cadastrado presencialmente pela equipe. Procure a recepção da ABA para
                vincular o seu e-mail.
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
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
        <Field label="CEP" id="cep">
          <Input
            id="cep"
            required
            inputMode="numeric"
            placeholder="14780-000"
            value={f.cep}
            onChange={set("cep")}
          />
        </Field>
        <Field label="Rua" id="street">
          <Input id="street" required value={f.street} onChange={set("street")} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
        <Field label="Número" id="number">
          <Input id="number" required value={f.number} onChange={set("number")} />
        </Field>
        <Field label="Bairro" id="neighborhood">
          <Input id="neighborhood" required value={f.neighborhood} onChange={set("neighborhood")} />
        </Field>
      </div>
      <p className="text-sm text-muted-foreground">Cidade: Barretos / SP</p>

      <div>
        <Label className="mb-2 block">Documento com foto (RG ou CNH)</Label>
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

function Field({
  label,
  id,
  error,
  hint,
  children,
}: {
  label: string;
  id: string;
  error?: string | undefined;
  hint?: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      {error && <span className="text-sm text-destructive">{error}</span>}
    </div>
  );
}
