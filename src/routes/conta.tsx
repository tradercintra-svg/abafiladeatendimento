import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Cat, Dog, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AbaHeader } from "@/components/AbaHeader";
import { AccountMenu } from "@/components/AccountMenu";
import { AnimalFormDialog } from "@/components/AnimalFormDialog";
import { ProfileForm } from "@/components/ProfileForm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useMyTutor } from "@/hooks/use-my-tutor";
import { useSession } from "@/hooks/use-session";
import { deleteMyAccount, deleteMyAnimal } from "@/lib/tutor.functions";
import {
  SERVICES,
  SPECIES,
  STATUS_LABEL,
  formatAge,
  isProfileComplete,
  type Service,
  type Species,
  type TicketStatus,
} from "@/lib/queue";

export const Route = createFileRoute("/conta")({
  head: () => ({
    meta: [{ title: "Minha conta — ABA Barretos" }, { name: "robots", content: "noindex" }],
  }),
  ssr: false,
  component: ContaPage,
});

const fmtDateTime = (s: string) =>
  new Date(s).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

function ContaPage() {
  const session = useSession();
  const navigate = useNavigate();
  const tutor = useMyTutor(session?.user.id);

  useEffect(() => {
    if (session === null) navigate({ to: "/entrar" });
  }, [session, navigate]);

  if (!session || tutor.isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AbaHeader />
        <Loader2 className="mx-auto mt-12 size-8 animate-spin text-primary" />
      </div>
    );
  }
  const t = tutor.data ?? null;

  return (
    <div className="min-h-screen bg-background">
      <AbaHeader right={<AccountMenu />} />
      <main className="mx-auto max-w-2xl px-4 py-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl text-primary">Minha conta</h2>
          <Button asChild variant="outline" size="sm">
            <Link to="/">Retirar senha</Link>
          </Button>
        </div>
        <p className="mb-4 text-sm text-muted-foreground">Conta: {session.user.email}</p>
        {!isProfileComplete(t) && (
          <p className="mb-4 rounded-2xl bg-secondary p-4 text-sm text-secondary-foreground">
            Complete seu cadastro para poder retirar senhas.
          </p>
        )}
        <Tabs defaultValue="perfil">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="perfil">Meus dados</TabsTrigger>
            <TabsTrigger value="animais" disabled={!t}>
              Animais
            </TabsTrigger>
            <TabsTrigger value="senhas" disabled={!t}>
              Senhas
            </TabsTrigger>
          </TabsList>
          <TabsContent value="perfil" className="mt-4 grid gap-5">
            <section className="rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
              <ProfileForm tutor={t} userId={session.user.id} />
            </section>
            {t && <DeleteAccount />}
          </TabsContent>
          {t && (
            <TabsContent value="animais" className="mt-4">
              <MyAnimals tutorId={t.id} />
            </TabsContent>
          )}
          {t && (
            <TabsContent value="senhas" className="mt-4">
              <MyTickets tutorId={t.id} />
            </TabsContent>
          )}
        </Tabs>
      </main>
    </div>
  );
}

function DeleteAccount() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const del = useServerFn(deleteMyAccount);
  const [busy, setBusy] = useState(false);
  return (
    <section className="rounded-3xl border border-destructive/30 bg-card p-5 sm:p-6">
      <h3 className="font-display text-lg text-destructive">Excluir minha conta</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Apaga seus dados, seu documento e seus animais. O histórico de atendimentos fica sem nenhuma
        informação pessoal. Não dá para desfazer.
      </p>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="outline" className="mt-3 border-destructive/40 text-destructive">
            <Trash2 /> Excluir minha conta
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir sua conta?</AlertDialogTitle>
            <AlertDialogDescription>
              Você perderá o cadastro, os animais e a senha ativa. Para voltar, precisará se
              cadastrar de novo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={async (e) => {
                e.preventDefault();
                setBusy(true);
                try {
                  await del();
                  qc.clear();
                  await supabase.auth.signOut();
                  toast.success("Conta excluída");
                  navigate({ to: "/" });
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Não foi possível excluir");
                  setBusy(false);
                }
              }}
            >
              {busy && <Loader2 className="animate-spin" />} Sim, excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function MyAnimals({ tutorId }: { tutorId: string }) {
  const qc = useQueryClient();
  const remove = useServerFn(deleteMyAnimal);
  const [edit, setEdit] = useState<Tables<"animals"> | null>(null);
  const [open, setOpen] = useState(false);
  const animals = useQuery({
    queryKey: ["animals", tutorId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("animals")
        .select("*")
        .eq("tutor_id", tutorId)
        .order("name");
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["animals"] });

  return (
    <section className="rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-display text-lg text-primary">Meus animais</h3>
        <Button
          size="sm"
          onClick={() => {
            setEdit(null);
            setOpen(true);
          }}
        >
          <Plus /> Adicionar
        </Button>
      </div>
      {animals.isLoading ? (
        <Loader2 className="mx-auto animate-spin" />
      ) : (animals.data ?? []).length === 0 ? (
        <p className="py-6 text-center text-muted-foreground">Nenhum animal cadastrado.</p>
      ) : (
        <ul className="divide-y">
          {animals.data!.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-3">
              {a.species === "gato" ? (
                <Cat className="size-6 text-primary" />
              ) : (
                <Dog className="size-6 text-primary" />
              )}
              <div className="flex-1">
                <p className="font-medium">{a.name}</p>
                <p className="text-sm text-muted-foreground">
                  {SPECIES[a.species as Species]}
                  {formatAge(a.birth_date) && ` · ${formatAge(a.birth_date)}`}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Editar ${a.name}`}
                onClick={() => {
                  setEdit(a);
                  setOpen(true);
                }}
              >
                <Pencil />
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={`Excluir ${a.name}`}>
                    <Trash2 className="text-destructive" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Excluir {a.name}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      O animal será removido do seu cadastro. Não é possível excluir se houver uma
                      senha ativa para ele.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Voltar</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={async () => {
                        try {
                          await remove({ data: { id: a.id } });
                          toast.success("Animal excluído");
                          refresh();
                        } catch (err) {
                          toast.error(
                            err instanceof Error ? err.message : "Não foi possível excluir",
                          );
                        }
                      }}
                    >
                      Sim, excluir
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </li>
          ))}
        </ul>
      )}
      <AnimalFormDialog
        open={open}
        onOpenChange={setOpen}
        animal={edit}
        tutorId={tutorId}
        onSaved={refresh}
      />
    </section>
  );
}

function MyTickets({ tutorId }: { tutorId: string }) {
  const qc = useQueryClient();
  const tickets = useQuery({
    queryKey: ["my-tickets", tutorId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tickets")
        .select("id, code, status, service, animal_name, created_at")
        .eq("tutor_id", tutorId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
    refetchInterval: 10000,
  });

  return (
    <section className="rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
      <h3 className="mb-3 font-display text-lg text-primary">Minhas senhas</h3>
      {tickets.isLoading ? (
        <Loader2 className="mx-auto animate-spin" />
      ) : (tickets.data ?? []).length === 0 ? (
        <p className="py-6 text-center text-muted-foreground">
          Você ainda não retirou nenhuma senha.
        </p>
      ) : (
        <ul className="divide-y">
          {tickets.data!.map((t) => {
            const active = t.status === "waiting" || t.status === "called";
            return (
              <li key={t.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="w-24 font-display text-lg font-bold text-primary">{t.code}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {t.animal_name} · {SERVICES[t.service as Service].label}
                  </p>
                  <p className="text-xs text-muted-foreground">{fmtDateTime(t.created_at)}</p>
                </div>
                <Badge variant={active ? "default" : "secondary"}>
                  {STATUS_LABEL[t.status as TicketStatus]}
                </Badge>
                {active && (
                  <Button asChild size="sm" variant="outline">
                    <Link to="/senha/$id" params={{ id: t.id }}>
                      Acompanhar
                    </Link>
                  </Button>
                )}
                {t.status === "waiting" && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button size="sm" variant="ghost" className="text-destructive">
                        Cancelar
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Cancelar a senha {t.code}?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Você sairá da fila e precisará retirar uma nova senha para ser atendido.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Voltar</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={async () => {
                            const { error } = await supabase.rpc("cancel_my_ticket", {
                              p_ticket_id: t.id,
                            });
                            if (error) toast.error(error.message);
                            else toast.success("Senha cancelada");
                            qc.invalidateQueries({ queryKey: ["my-tickets"] });
                            qc.invalidateQueries({ queryKey: ["active-ticket"] });
                          }}
                        >
                          Sim, cancelar
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
