import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Cat, Dog, Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import {
  SPECIES,
  formatAge,
  friendlyDbError,
  maskCpf,
  onlyDigits,
  type Species,
} from "@/lib/queue";

type AnimalRow = Tables<"animals"> & { tutors: { name: string | null; cpf: string } | null };

export function AnimalsTab({ isAdmin }: { isAdmin: boolean }) {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<{ open: boolean; animal: Tables<"animals"> | null }>({
    open: false,
    animal: null,
  });
  const [toDelete, setToDelete] = useState<AnimalRow | null>(null);

  const animals = useQuery({
    queryKey: ["admin-animals"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("animals")
        .select("*, tutors(name, cpf)")
        .order("name");
      if (error) throw error;
      return data as AnimalRow[];
    },
  });
  const tutorOptions = useQuery({
    queryKey: ["admin-tutor-options"],
    queryFn: async () => {
      const { data, error } = await supabase.from("tutors").select("id, name, cpf").order("name");
      if (error) throw error;
      return data;
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const digits = onlyDigits(search);
    if (!q) return animals.data ?? [];
    return (animals.data ?? []).filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        (a.microchip ?? "").toLowerCase().includes(q) ||
        a.tags.some((g) => g.toLowerCase().includes(q)) ||
        (a.tutors?.name ?? "").toLowerCase().includes(q) ||
        (digits.length > 0 && (a.tutors?.cpf ?? "").includes(digits)),
    );
  }, [animals.data, search]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-animals"] });
    qc.invalidateQueries({ queryKey: ["admin-animal-counts"] });
  };

  async function confirmDelete() {
    if (!toDelete) return;
    const { count } = await supabase
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .eq("animal_id", toDelete.id)
      .in("status", ["waiting", "called"]);
    if ((count ?? 0) > 0) {
      toast.error("Este animal tem uma senha ativa. Cancele-a antes de excluir.");
      return;
    }
    const { error } = await supabase.from("animals").delete().eq("id", toDelete.id);
    if (error) {
      toast.error(friendlyDbError(error));
      return;
    }
    if (toDelete.photo_path)
      await supabase.storage.from("animal-photos").remove([toDelete.photo_path]);
    toast.success("Animal excluído");
    setToDelete(null);
    refresh();
  }

  return (
    <section className="rounded-3xl border bg-card p-4 shadow-soft sm:p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-display text-xl text-primary">Animais ({animals.data?.length ?? 0})</h2>
        <div className="flex gap-2">
          <div className="relative flex-1 sm:w-72">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar animal, tutor, CPF, chip ou marcação"
              className="pl-9"
            />
          </div>
          <Button onClick={() => setForm({ open: true, animal: null })}>
            <Plus /> <span className="hidden sm:inline">Novo animal</span>
          </Button>
        </div>
      </div>
      {animals.isLoading ? (
        <Loader2 className="mx-auto animate-spin" />
      ) : filtered.length === 0 ? (
        <p className="py-6 text-center text-muted-foreground">Nenhum animal encontrado.</p>
      ) : (
        <ul className="divide-y">
          {filtered.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-3">
              {a.species === "gato" ? (
                <Cat className="size-6 text-primary" />
              ) : (
                <Dog className="size-6 text-primary" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {a.name}{" "}
                  <span className="font-normal text-muted-foreground">
                    ({SPECIES[a.species as Species]})
                    {formatAge(a.birth_date) && ` · ${formatAge(a.birth_date)}`}
                  </span>
                  {!a.active && (
                    <Badge variant="secondary" className="ml-2">
                      Inativo
                    </Badge>
                  )}
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  Tutor: {a.tutors?.name ?? "—"} · {a.tutors ? maskCpf(a.tutors.cpf) : ""}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Editar"
                onClick={() => setForm({ open: true, animal: a })}
              >
                <Pencil />
              </Button>
              {isAdmin && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Excluir"
                  onClick={() => setToDelete(a)}
                >
                  <Trash2 className="text-destructive" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <AnimalFormDialog
        staff
        open={form.open}
        animal={form.animal}
        tutorOptions={tutorOptions.data ?? []}
        onOpenChange={(o) => setForm((p) => ({ ...p, open: o }))}
        onSaved={refresh}
      />
      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir {toDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              O animal será removido do cadastro do tutor. O histórico de senhas é mantido.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Sim, excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
