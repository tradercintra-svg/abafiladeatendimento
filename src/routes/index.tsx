import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Cat, Dog, Loader2, PawPrint, Plus, Ticket } from "lucide-react";
import { toast } from "sonner";
import { AbaHeader } from "@/components/AbaHeader";
import { AccountMenu } from "@/components/AccountMenu";
import { SiteFooter } from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useMyTutor } from "@/hooks/use-my-tutor";
import { useSession } from "@/hooks/use-session";
import { SERVICES, isProfileComplete, type Service, type Species } from "@/lib/queue";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Retirar senha — ABA Barretos" },
      {
        name: "description",
        content:
          "Entre ou cadastre-se e retire sua senha para atendimento veterinário, castração ou vacinação na ABA.",
      },
      { property: "og:title", content: "Retirar senha — ABA Barretos" },
      {
        property: "og:description",
        content:
          "Cadastre-se e retire sua senha de atendimento na ABA - Amigos Barretenses dos Animais.",
      },
    ],
  }),
  component: Home,
});

function Loading() {
  return (
    <div className="min-h-screen bg-background">
      <AbaHeader />
      <Loader2 className="mx-auto mt-12 size-8 animate-spin text-primary" />
    </div>
  );
}

function Home() {
  const session = useSession();
  if (session === undefined) return <Loading />;
  if (!session) return <Welcome />;
  return <Logged userId={session.user.id} />;
}

function Welcome() {
  return (
    <div className="min-h-screen bg-background">
      <AbaHeader />
      <main className="mx-auto max-w-md px-4 py-10 text-center">
        <div className="mx-auto mb-5 flex size-20 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
          <PawPrint className="size-10" />
        </div>
        <h2 className="font-display text-2xl text-primary">Bem-vindo(a)!</h2>
        <p className="mt-2 text-muted-foreground">
          Para retirar sua senha de atendimento, entre na sua conta ou faça seu cadastro. Você
          preenche seus dados e os do seu animal uma única vez.
        </p>
        <Button asChild size="lg" className="mt-6 h-14 w-full rounded-2xl text-lg">
          <Link to="/entrar">
            <Ticket /> Entrar ou cadastrar
          </Link>
        </Button>
        <p className="mt-4 text-sm text-muted-foreground">
          Você pode entrar com e-mail e senha ou com um código enviado por e-mail.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}

function Logged({ userId }: { userId: string }) {
  const navigate = useNavigate();
  const tutor = useMyTutor(userId);
  const complete = isProfileComplete(tutor.data);

  useEffect(() => {
    if (!tutor.isLoading && !tutor.isError && !complete) navigate({ to: "/cadastro" });
  }, [tutor.isLoading, tutor.isError, complete, navigate]);

  if (tutor.isLoading || (!complete && !tutor.isError)) return <Loading />;
  if (tutor.isError || !tutor.data) {
    return (
      <div className="min-h-screen bg-background">
        <AbaHeader right={<AccountMenu />} />
        <p className="mx-auto max-w-md px-4 py-12 text-center">
          Não foi possível carregar seu cadastro. Tente novamente em instantes.
        </p>
      </div>
    );
  }
  return <RetirarSenha tutor={tutor.data} />;
}

function RetirarSenha({ tutor }: { tutor: Tables<"tutors"> }) {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const active = useQuery({
    queryKey: ["active-ticket", tutor.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tickets")
        .select("id, code, status")
        .eq("tutor_id", tutor.id)
        .in("status", ["waiting", "called"])
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const animals = useQuery({
    queryKey: ["animals", tutor.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("animals")
        .select("*")
        .eq("tutor_id", tutor.id)
        .order("name");
      if (error) throw error;
      return data;
    },
  });

  const [animalId, setAnimalId] = useState<string>("");
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newSpecies, setNewSpecies] = useState<Species>("cao");
  const [service, setService] = useState<Service>("consulta");
  const [declared, setDeclared] = useState(false);
  const [busy, setBusy] = useState(false);

  const list = useMemo(() => animals.data ?? [], [animals.data]);
  const mustAdd = animals.isSuccess && list.length === 0;
  const showAdd = adding || mustAdd;

  useEffect(() => {
    if (!animalId && list.length > 0 && !adding) setAnimalId(list[0]!.id);
  }, [list, animalId, adding]);

  if (active.isLoading || animals.isLoading) return <Loading />;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (showAdd && newName.trim().length < 1) {
      toast.error("Informe o nome do animal");
      return;
    }
    if (!showAdd && !animalId) {
      toast.error("Escolha o animal");
      return;
    }
    if (!declared) {
      toast.error("Confirme a declaração para continuar");
      return;
    }
    setBusy(true);
    try {
      let id = animalId;
      if (showAdd) {
        const { data, error } = await supabase
          .from("animals")
          .insert({ tutor_id: tutor.id, name: newName.trim(), species: newSpecies })
          .select("id")
          .single();
        if (error) throw new Error("Não foi possível cadastrar o animal");
        id = data.id;
        await qc.invalidateQueries({ queryKey: ["animals"] });
      }
      const { data, error } = await supabase.rpc("create_ticket", {
        p_animal_id: id,
        p_service: service,
      });
      if (error) throw new Error(error.message);
      const row = data?.[0];
      if (!row) throw new Error("Falha ao gerar senha");
      await qc.invalidateQueries({ queryKey: ["active-ticket"] });
      navigate({ to: "/senha/$id", params: { id: row.id } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível gerar a senha");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <AbaHeader right={<AccountMenu />} />
      <main className="mx-auto max-w-2xl px-4 py-6">
        <p className="mb-5 text-muted-foreground">
          Olá, <b>{tutor.name?.split(" ")[0]}</b>! Escolha o animal e o tipo de atendimento para
          retirar sua senha.
        </p>

        {active.data ? (
          <Link
            to="/senha/$id"
            params={{ id: active.data.id }}
            className="flex items-center gap-3 rounded-2xl bg-secondary p-4 text-secondary-foreground"
          >
            <Ticket className="h-6 w-6" />
            <span className="flex-1 font-medium">
              Você já tem a senha <b>{active.data.code}</b>. Toque para acompanhar.
            </span>
          </Link>
        ) : (
          <form onSubmit={onSubmit} className="grid gap-5">
            <section className="rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
              <h2 className="mb-4 font-display text-lg text-primary">Animal</h2>
              <div className="grid gap-3">
                {list.length > 0 && (
                  <RadioGroup
                    value={showAdd ? "" : animalId}
                    onValueChange={(v) => {
                      setAnimalId(v);
                      setAdding(false);
                    }}
                    className="grid gap-2"
                  >
                    {list.map((a) => (
                      <label
                        key={a.id}
                        className={cn(
                          "flex cursor-pointer items-center gap-3 rounded-xl border p-3",
                          !showAdd && animalId === a.id && "border-primary bg-secondary/60",
                        )}
                      >
                        <RadioGroupItem value={a.id} />
                        {a.species === "gato" ? (
                          <Cat className="size-5 text-primary" />
                        ) : (
                          <Dog className="size-5 text-primary" />
                        )}
                        <span className="font-medium">{a.name}</span>
                      </label>
                    ))}
                  </RadioGroup>
                )}
                {!showAdd && (
                  <Button type="button" variant="outline" onClick={() => setAdding(true)}>
                    <Plus /> Cadastrar outro animal
                  </Button>
                )}
                {showAdd && (
                  <div className="grid gap-3 rounded-2xl bg-muted p-4">
                    <div className="grid gap-1.5">
                      <Label htmlFor="animal_name">Nome do animal</Label>
                      <Input
                        id="animal_name"
                        value={newName}
                        maxLength={60}
                        onChange={(e) => setNewName(e.target.value)}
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
                          onClick={() => setNewSpecies(v)}
                          aria-pressed={newSpecies === v}
                          className={cn(
                            "flex items-center justify-center gap-2 rounded-2xl border-2 p-3 font-semibold transition",
                            newSpecies === v
                              ? "border-primary bg-secondary text-secondary-foreground"
                              : "border-border bg-card",
                          )}
                        >
                          <Icon className="size-5" /> {l}
                        </button>
                      ))}
                    </div>
                    {!mustAdd && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setAdding(false)}
                      >
                        Cancelar
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
              <h2 className="mb-4 font-display text-lg text-primary">Tipo de atendimento</h2>
              <RadioGroup
                value={service}
                onValueChange={(v) => setService(v as Service)}
                className="grid gap-2"
              >
                {(Object.keys(SERVICES) as Service[]).map((s) => (
                  <label
                    key={s}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-xl border p-3",
                      service === s && "border-primary bg-secondary/60",
                    )}
                  >
                    <RadioGroupItem value={s} /> {SERVICES[s].label}
                  </label>
                ))}
              </RadioGroup>
            </section>

            <label className="flex items-start gap-3 rounded-2xl bg-muted p-4">
              <Checkbox
                checked={declared}
                onCheckedChange={(v) => setDeclared(v === true)}
                className="mt-0.5"
              />
              <span className="text-sm">
                Declaro que as informações são verdadeiras e que resido em Barretos-SP.
              </span>
            </label>

            <Button type="submit" size="lg" disabled={busy} className="h-14 rounded-2xl text-lg">
              {busy ? <Loader2 className="animate-spin" /> : <Ticket />} Gerar minha senha
            </Button>
          </form>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
