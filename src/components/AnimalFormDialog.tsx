import { useEffect, useState, type FormEvent } from "react";
import { Cat, Dog, Loader2 } from "lucide-react";
import { toast } from "sonner";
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
import { friendlyDbError, maskCpf, type Species } from "@/lib/queue";
import { cn } from "@/lib/utils";

export type TutorOption = { id: string; name: string | null; cpf: string };

/** Criar ou editar um animal. Com `tutorOptions`, a equipe escolhe o tutor; sem, usa `tutorId`. */
export function AnimalFormDialog({
  open,
  onOpenChange,
  animal,
  tutorId,
  tutorOptions,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  animal: Tables<"animals"> | null;
  tutorId?: string;
  tutorOptions?: TutorOption[];
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  const [species, setSpecies] = useState<Species>("cao");
  const [owner, setOwner] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(animal?.name ?? "");
    setSpecies((animal?.species as Species) ?? "cao");
    setOwner(animal?.tutor_id ?? tutorId ?? "");
  }, [open, animal, tutorId]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 1) {
      toast.error("Informe o nome do animal");
      return;
    }
    if (!owner) {
      toast.error("Escolha o tutor");
      return;
    }
    setBusy(true);
    const { error } = animal
      ? await supabase
          .from("animals")
          .update({ name: name.trim(), species, tutor_id: owner })
          .eq("id", animal.id)
      : await supabase.from("animals").insert({ name: name.trim(), species, tutor_id: owner });
    setBusy(false);
    if (error) {
      toast.error(friendlyDbError(error));
      return;
    }
    toast.success(animal ? "Animal atualizado" : "Animal cadastrado");
    onOpenChange(false);
    onSaved();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{animal ? "Editar animal" : "Novo animal"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4">
          {tutorOptions && (
            <div className="grid gap-1.5">
              <Label>Tutor</Label>
              <Select value={owner} onValueChange={setOwner}>
                <SelectTrigger>
                  <SelectValue placeholder="Escolha o tutor" />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {tutorOptions.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name ?? "Sem nome"} · {maskCpf(t.cpf)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor="an-name">Nome do animal</Label>
            <Input
              id="an-name"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ["cao", "Cão", Dog],
                ["gato", "Gato", Cat],
              ] as const
            ).map(([v, l, Icon]) => (
              <button
                type="button"
                key={v}
                onClick={() => setSpecies(v)}
                aria-pressed={species === v}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-2xl border-2 p-3 font-semibold transition",
                  species === v
                    ? "border-primary bg-secondary text-secondary-foreground"
                    : "border-border",
                )}
              >
                <Icon className="size-5" /> {l}
              </button>
            ))}
          </div>
          <Button type="submit" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />} Salvar
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
