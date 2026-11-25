import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Trash2, UserPlus } from "lucide-react";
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
import { listTeam, removeTeamRole, setTeamRole, type TeamMember } from "@/lib/admin.functions";

type Role = "admin" | "staff";
const ROLE_LABEL: Record<Role, string> = { admin: "Administrador", staff: "Equipe (atendimento)" };

export function TeamTab({ currentUserId }: { currentUserId: string }) {
  const qc = useQueryClient();
  const list = useServerFn(listTeam);
  const setRole = useServerFn(setTeamRole);
  const remove = useServerFn(removeTeamRole);
  const [email, setEmail] = useState("");
  const [role, setNewRole] = useState<Role>("staff");
  const [busy, setBusy] = useState(false);
  const [toRemove, setToRemove] = useState<TeamMember | null>(null);

  const team = useQuery({ queryKey: ["team"], queryFn: () => list() });
  const refresh = () => qc.invalidateQueries({ queryKey: ["team"] });

  async function add(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await setRole({ data: { email, role, origin: window.location.origin } });
      toast.success(res.invited ? "Convite enviado por e-mail" : "Acesso liberado");
      setEmail("");
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível liberar o acesso");
    }
    setBusy(false);
  }

  async function change(m: TeamMember, next: Role) {
    try {
      await setRole({ data: { email: m.email, role: next, origin: window.location.origin } });
      toast.success("Acesso atualizado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível alterar");
    }
    refresh();
  }

  return (
    <div className="grid gap-5">
      <section className="rounded-3xl border bg-card p-4 shadow-soft sm:p-6">
        <h2 className="mb-1 font-display text-xl text-primary">Liberar acesso ao painel</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Informe o e-mail da pessoa. Se ela já tem conta, o acesso é liberado na hora; se não,
          enviamos um convite.
        </p>
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <div className="grid gap-1.5">
            <Label htmlFor="team-email">E-mail</Label>
            <Input
              id="team-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>Papel</Label>
            <Select value={role} onValueChange={(v) => setNewRole(v as Role)}>
              <SelectTrigger className="sm:w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                  <SelectItem key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <UserPlus />} Liberar
          </Button>
        </form>
      </section>

      <section className="rounded-3xl border bg-card p-4 shadow-soft sm:p-6">
        <h2 className="mb-3 font-display text-xl text-primary">
          Equipe ({team.data?.length ?? 0})
        </h2>
        {team.isLoading ? (
          <Loader2 className="mx-auto animate-spin" />
        ) : team.isError ? (
          <p className="py-4 text-center text-destructive">Não foi possível carregar a equipe.</p>
        ) : (
          <ul className="divide-y">
            {team.data!.map((m) => (
              <li key={m.userId} className="flex flex-wrap items-center gap-3 py-3">
                <span className="min-w-0 flex-1 basis-48 truncate font-medium">
                  {m.email}
                  {m.userId === currentUserId && (
                    <span className="ml-2 text-xs text-muted-foreground">(você)</span>
                  )}
                </span>
                <Select value={m.role} onValueChange={(v) => change(m, v as Role)}>
                  <SelectTrigger className="w-52">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                      <SelectItem key={r} value={r}>
                        {ROLE_LABEL[r]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remover acesso"
                  onClick={() => setToRemove(m)}
                >
                  <Trash2 className="text-destructive" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AlertDialog open={!!toRemove} onOpenChange={(o) => !o && setToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover o acesso de {toRemove?.email}?</AlertDialogTitle>
            <AlertDialogDescription>
              A pessoa deixa de entrar no painel, mas a conta continua existindo. O último
              administrador não pode ser removido.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!toRemove) return;
                try {
                  await remove({ data: { userId: toRemove.userId } });
                  toast.success("Acesso removido");
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Não foi possível remover");
                }
                setToRemove(null);
                refresh();
              }}
            >
              Sim, remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
