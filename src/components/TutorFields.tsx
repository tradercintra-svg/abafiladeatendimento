import { useRef } from "react";
import { TriangleAlert } from "lucide-react";
import { CatalogSelect } from "@/components/CatalogSelect";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Tables } from "@/integrations/supabase/types";
import type { CatalogItem } from "@/lib/catalog";
import { isValidCpf, maskCep, maskCpf, maskPhone } from "@/lib/queue";

export type TutorFormState = {
  name: string;
  cpf: string;
  phone: string;
  birth_date: string;
  rg: string;
  referral_id: string;
  cep: string;
  street: string;
  number: string;
  neighborhood: string;
  notes: string;
};

export function tutorToForm(t: Tables<"tutors"> | null): TutorFormState {
  return {
    name: t?.name ?? "",
    cpf: maskCpf(t?.cpf ?? ""),
    phone: t?.phone ?? "",
    birth_date: t?.birth_date ?? "",
    rg: t?.rg ?? "",
    referral_id: t?.referral_id ?? "",
    cep: t?.cep ?? "",
    street: t?.street ?? "",
    number: t?.number ?? "",
    neighborhood: t?.neighborhood ?? "",
    notes: t?.notes ?? "",
  };
}

export const todayISO = () => new Date().toISOString().slice(0, 10);

function Field({
  label,
  id,
  hint,
  error,
  children,
}: {
  label: string;
  id: string;
  hint?: string | undefined;
  error?: string | undefined;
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

/** Dados pessoais do tutor, iguais para o próprio tutor e para a equipe. */
export function TutorFields({
  form,
  setForm,
  cpfLocked = false,
  cpfError,
  referralItems,
  canAddCatalog = false,
  children,
}: {
  form: TutorFormState;
  setForm: (f: TutorFormState) => void;
  cpfLocked?: boolean;
  /** Mensagem de CPF duplicado, mostrada logo abaixo do CPF. */
  cpfError?: React.ReactNode;
  referralItems: CatalogItem[];
  canAddCatalog?: boolean;
  /** Conteúdo extra mostrado depois do CPF (ex.: aviso de duplicidade). */
  children?: React.ReactNode;
}) {
  const lastCep = useRef("");
  const set = (k: keyof TutorFormState, v: string) => setForm({ ...form, [k]: v });
  const cpfInvalid = form.cpf.length === 14 && !isValidCpf(form.cpf);

  async function lookupCep(cep: string, current: TutorFormState) {
    if (cep.length !== 9 || lastCep.current === cep) return;
    lastCep.current = cep;
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep.replace("-", "")}/json/`);
      if (!r.ok) return;
      const d = (await r.json()) as { erro?: boolean; logradouro?: string; bairro?: string };
      if (d.erro) return;
      setForm({
        ...current,
        cep,
        street: current.street || d.logradouro || "",
        neighborhood: current.neighborhood || d.bairro || "",
      });
    } catch {
      /* sem internet ou serviço fora do ar: a pessoa preenche à mão */
    }
  }

  return (
    <div className="grid gap-4">
      <Field label="Nome completo *" id="name">
        <Input
          id="name"
          required
          maxLength={120}
          value={form.name}
          onChange={(e) => set("name", e.target.value)}
          autoComplete="name"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Data de nascimento" id="birth_date">
          <Input
            id="birth_date"
            type="date"
            max={todayISO()}
            value={form.birth_date}
            onChange={(e) => set("birth_date", e.target.value)}
          />
        </Field>
        <Field label="Telefone / WhatsApp *" id="phone">
          <Input
            id="phone"
            required
            inputMode="tel"
            placeholder="(17) 99999-9999"
            value={form.phone}
            onChange={(e) => set("phone", maskPhone(e.target.value))}
            autoComplete="tel"
          />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="CPF *"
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
            value={form.cpf}
            disabled={cpfLocked}
            aria-invalid={cpfInvalid || !!cpfError}
            onChange={(e) => set("cpf", maskCpf(e.target.value))}
          />
        </Field>
        <Field label="RG" id="rg">
          <Input
            id="rg"
            maxLength={20}
            value={form.rg}
            onChange={(e) => set("rg", e.target.value)}
          />
        </Field>
      </div>
      {cpfError && (
        <div
          role="alert"
          className="flex gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm"
        >
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div>{cpfError}</div>
        </div>
      )}
      {children}
      <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
        <Field label="CEP *" id="cep">
          <Input
            id="cep"
            required
            inputMode="numeric"
            placeholder="14780-000"
            value={form.cep}
            onChange={(e) => {
              const cep = maskCep(e.target.value);
              const next = { ...form, cep };
              setForm(next);
              void lookupCep(cep, next);
            }}
          />
          <a
            href="https://buscacepinter.correios.com.br/app/endereco/index.php"
            target="_blank"
            rel="noreferrer"
            className="text-xs text-primary underline"
          >
            Não sei o CEP
          </a>
        </Field>
        <Field label="Rua *" id="street">
          <Input
            id="street"
            required
            maxLength={120}
            value={form.street}
            onChange={(e) => set("street", e.target.value)}
          />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
        <Field label="Número *" id="number">
          <Input
            id="number"
            required
            maxLength={10}
            value={form.number}
            onChange={(e) => set("number", e.target.value)}
          />
        </Field>
        <Field label="Bairro *" id="neighborhood">
          <Input
            id="neighborhood"
            required
            maxLength={80}
            value={form.neighborhood}
            onChange={(e) => set("neighborhood", e.target.value)}
          />
        </Field>
      </div>
      <p className="-mt-2 text-sm text-muted-foreground">Cidade: Barretos / SP</p>
      <CatalogSelect
        label="Como conheceu a gente?"
        kind="referral"
        items={referralItems}
        value={form.referral_id}
        onChange={(v) => set("referral_id", v)}
        canAdd={canAddCatalog}
      />
      <Field label="Observações" id="notes">
        <Textarea
          id="notes"
          maxLength={1000}
          rows={3}
          value={form.notes}
          onChange={(e) => set("notes", e.target.value)}
        />
      </Field>
    </div>
  );
}
