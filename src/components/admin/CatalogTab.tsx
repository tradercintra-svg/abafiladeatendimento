import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { CATALOG_LABEL, useCatalog, type CatalogItem, type CatalogKind } from "@/lib/catalog";
import { friendlyDbError, SPECIES, type Species } from "@/lib/queue";

const KINDS = Object.keys(CATALOG_LABEL) as CatalogKind[];
const ANY = "__any__";

/** Listas que no sistema antigo tinham o botão "+": raças, pelagens, portes, origens e "como conheceu". */
export function CatalogTab({ isAdmin }: { isAdmin: boolean }) {
  const qc = useQueryClient();
  const catalog = useCatalog();
  const [kind, setKind] = useState<CatalogKind>("breed");
  const [name, setName] = useState("");
  const [species, setSpecies] = useState<string>(ANY);
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<CatalogItem | null>(null);
  const [toDelete, setToDelete] = useState<CatalogItem | null>(null);

  const items = (catalog.data ?? []).filter((i) => i.kind === kind);
  const refresh = () => qc.invalidateQueries({ queryKey: ["catalog"] });

  async function add(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    setBusy(true);
    const { error } = await supabase
      .from("catalog_items")
      .insert({ kind, name: n, species: kind === "breed" && species !== ANY ? species : null });
    setBusy(false);
    if (error) {
      toast.error(friendlyDbError(error));
      return;
    }
    setName("");
    toast.success("Item adicionado");
    refresh();
  }

  async function toggle(i: CatalogItem, active: boolean) {
    const { error } = await supabase.from("catalog_items").update({ active }).eq("id", i.id);
    if (error) toast.error(friendlyDbError(error));
    refresh();
  }

  async function remove() {
    if (!toDelete) return;
    const { error } = await supabase.from("catalog_items").delete().eq("id", toDelete.id);
    if (error) {
      toast.error(friendlyDbError(error));
      return;
    }
    toast.success("Item excluído");
    setToDelete(null);
    refresh();
  }

  return (
    <section className="rounded-3xl border bg-card p-4 shadow-soft sm:p-6">
      <h2 className="mb-1 font-display text-xl text-primary">Listas de cadastro</h2>
      <p className="mb-4 text-sm text-muted-foreground">
        Opções que aparecem nos formulários de tutor e animal. Itens desativados somem das listas,
        mas continuam nos cadastros que já os usam.
      </p>
      <div className="mb-4 grid gap-1.5 sm:max-w-xs">
        <Label>Lista</Label>
        <Select value={kind} onValueChange={(v) => setKind(v as CatalogKind)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {KINDS.map((k) => (
              <SelectItem key={k} value={k}>
                {CATALOG_LABEL[k]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <form onSubmit={add} className="mb-4 flex flex-col gap-2 sm:flex-row">
        <Input
          value={name}
          maxLength={80}
          placeholder={`Novo item em ${CATALOG_LABEL[kind]}`}
          onChange={(e) => setName(e.target.value)}
        />
        {kind === "breed" && (
          <Select value={species} onValueChange={setSpecies}>
            <SelectTrigger className="sm:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>Cão e gato</SelectItem>
              <SelectItem value="cao">Só cão</SelectItem>
              <SelectItem value="gato">Só gato</SelectItem>
            </SelectContent>
          </Select>
        )}
        <Button type="submit" disabled={busy || !name.trim()}>
          {busy ? <Loader2 className="animate-spin" /> : <Plus />} Adicionar
        </Button>
      </form>

      {catalog.isLoading ? (
        <Loader2 className="mx-auto animate-spin" />
      ) : items.length === 0 ? (
        <p className="py-6 text-center text-muted-foreground">Nenhum item nesta lista.</p>
      ) : (
        <ul className="divide-y">
          {items.map((i) => (
            <li key={i.id} className="flex items-center gap-3 py-2.5">
              <span className={i.active ? "flex-1" : "flex-1 text-muted-foreground line-through"}>
                {i.name}
                {i.species && (
                  <Badge variant="outline" className="ml-2">
                    {SPECIES[i.species as Species]}
                  </Badge>
                )}
              </span>
              <Switch
                checked={i.active}
                onCheckedChange={(v) => toggle(i, v)}
                aria-label={`${i.name} ativo`}
              />
              <Button variant="ghost" size="icon" aria-label="Renomear" onClick={() => setEdit(i)}>
                <Pencil />
              </Button>
              {isAdmin && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Excluir"
                  onClick={() => setToDelete(i)}
                >
                  <Trash2 className="text-destructive" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <RenameDialog item={edit} onClose={() => setEdit(null)} onSaved={refresh} />
      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir "{toDelete?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Quem usa este item fica sem essa informação no cadastro. Se só quer tirá-lo das
              listas, prefira desativar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Sim, excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function RenameDialog({
  item,
  onClose,
  onSaved,
}: {
  item: CatalogItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [lastId, setLastId] = useState<string | null>(null);
  if (item && item.id !== lastId) {
    setLastId(item.id);
    setName(item.name);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!item || !name.trim()) return;
    setBusy(true);
    const { error } = await supabase
      .from("catalog_items")
      .update({ name: name.trim() })
      .eq("id", item.id);
    setBusy(false);
    if (error) {
      toast.error(friendlyDbError(error));
      return;
    }
    toast.success("Item renomeado");
    setLastId(null);
    onClose();
    onSaved();
  }

  return (
    <Dialog
      open={!!item}
      onOpenChange={(o) => {
        if (!o) {
          setLastId(null);
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Renomear item</DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="grid gap-3">
          <Input
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            aria-label="Nome do item"
          />
          <Button type="submit" disabled={busy || !name.trim()}>
            {busy && <Loader2 className="animate-spin" />} Salvar
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
