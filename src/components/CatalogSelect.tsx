import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
import { friendlyDbError } from "@/lib/queue";
import type { CatalogItem, CatalogKind } from "@/lib/catalog";

const NONE = "__none__";

/** Lista do catálogo. A equipe vê o botão "+" para cadastrar um item novo na hora. */
export function CatalogSelect({
  label,
  kind,
  items,
  value,
  onChange,
  canAdd = false,
  species = null,
  placeholder = "Não informado",
}: {
  label: string;
  kind: CatalogKind;
  items: CatalogItem[];
  value: string;
  onChange: (id: string) => void;
  canAdd?: boolean;
  /** Para raças: espécie do animal, gravada no item novo. */
  species?: string | null;
  placeholder?: string;
}) {
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function add() {
    const n = name.trim();
    if (!n) return;
    setBusy(true);
    const { data, error } = await supabase
      .from("catalog_items")
      .insert({ kind, name: n, species: kind === "breed" ? species : null })
      .select("id")
      .single();
    setBusy(false);
    if (error) {
      toast.error(friendlyDbError(error));
      return;
    }
    await qc.invalidateQueries({ queryKey: ["catalog"] });
    onChange(data.id);
    setName("");
    setAdding(false);
    toast.success("Item adicionado à lista");
  }

  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      <div className="flex gap-2">
        <Select value={value || NONE} onValueChange={(v) => onChange(v === NONE ? "" : v)}>
          <SelectTrigger className="flex-1">
            <SelectValue placeholder={placeholder} />
          </SelectTrigger>
          <SelectContent className="max-h-72">
            <SelectItem value={NONE}>{placeholder}</SelectItem>
            {items.map((i) => (
              <SelectItem key={i.id} value={i.id}>
                {i.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {canAdd && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={`Adicionar em ${label}`}
            onClick={() => setAdding((a) => !a)}
          >
            {adding ? <X /> : <Plus />}
          </Button>
        )}
      </div>
      {adding && (
        <div className="flex gap-2">
          <Input
            value={name}
            maxLength={80}
            placeholder="Nome do novo item"
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
          <Button type="button" onClick={add} disabled={busy || !name.trim()}>
            {busy && <Loader2 className="animate-spin" />} Adicionar
          </Button>
        </div>
      )}
    </div>
  );
}
