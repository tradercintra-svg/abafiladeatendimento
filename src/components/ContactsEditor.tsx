import { Bell, Heart, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CONTACT_TYPES, maskPhone, type ContactType } from "@/lib/queue";
import type { ContactDraft } from "@/lib/contacts";
import { cn } from "@/lib/utils";

export const emptyContact = (): ContactDraft => ({
  type: "whatsapp",
  value: "",
  notes: "",
  notify: false,
  is_primary: false,
});

/** Contatos extras do tutor: tipo, número, observação, aceita avisos (sino), principal (coração) e remover (X). */
export function ContactsEditor({
  value,
  onChange,
}: {
  value: ContactDraft[];
  onChange: (v: ContactDraft[]) => void;
}) {
  const set = (i: number, patch: Partial<ContactDraft>) =>
    onChange(
      value.map((c, idx) =>
        idx === i ? { ...c, ...patch } : patch.is_primary ? { ...c, is_primary: false } : c,
      ),
    );

  return (
    <div className="grid gap-3">
      {value.map((c, i) => (
        <div key={c.id ?? `new-${i}`} className="grid gap-2 rounded-2xl border p-3">
          <div className="grid gap-2 sm:grid-cols-[10rem_1fr]">
            <Select
              value={c.type}
              onValueChange={(v) => set(i, { type: v as ContactType, value: "" })}
            >
              <SelectTrigger aria-label="Tipo de contato">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(CONTACT_TYPES) as ContactType[]).map((t) => (
                  <SelectItem key={t} value={t}>
                    {CONTACT_TYPES[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              aria-label="Número ou e-mail do contato"
              type={c.type === "email" ? "email" : "text"}
              inputMode={c.type === "email" ? "email" : "tel"}
              placeholder={c.type === "email" ? "nome@exemplo.com" : "(17) 99999-9999"}
              value={c.value}
              maxLength={120}
              onChange={(e) =>
                set(i, {
                  value:
                    c.type === "email" || c.type === "outro"
                      ? e.target.value
                      : maskPhone(e.target.value),
                })
              }
            />
          </div>
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2">
            <Input
              aria-label="Observação do contato"
              placeholder="Observações"
              value={c.notes}
              maxLength={200}
              onChange={(e) => set(i, { notes: e.target.value })}
            />
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label="Aceita receber avisos"
              aria-pressed={c.notify}
              title="Aceita receber avisos"
              className={cn(
                c.notify && "border-success bg-success text-success-foreground hover:bg-success/90",
              )}
              onClick={() => set(i, { notify: !c.notify })}
            >
              <Bell />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label="Contato principal"
              aria-pressed={c.is_primary}
              title="Contato principal"
              className={cn(
                c.is_primary &&
                  "border-primary bg-primary text-primary-foreground hover:bg-primary/90",
              )}
              onClick={() => set(i, { is_primary: !c.is_primary })}
            >
              <Heart />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label="Remover contato"
              title="Remover contato"
              className="text-destructive"
              onClick={() => onChange(value.filter((_, idx) => idx !== i))}
            >
              <X />
            </Button>
          </div>
        </div>
      ))}
      <Button type="button" variant="outline" onClick={() => onChange([...value, emptyContact()])}>
        <Plus /> Novo contato / telefone
      </Button>
    </div>
  );
}
