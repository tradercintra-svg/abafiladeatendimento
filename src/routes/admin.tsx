import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AbaHeader } from "@/components/AbaHeader";
import { SignOutButton } from "@/components/AccountMenu";
import { AnimalsTab } from "@/components/admin/AnimalsTab";
import { CatalogTab } from "@/components/admin/CatalogTab";
import { HistoryTab } from "@/components/admin/HistoryTab";
import { QueueTab } from "@/components/admin/QueueTab";
import { SettingsTab } from "@/components/admin/SettingsTab";
import { TeamTab } from "@/components/admin/TeamTab";
import { TutorsTab } from "@/components/admin/TutorsTab";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { getMyRole } from "@/lib/admin.functions";
import { authErrorMessage } from "@/lib/auth-errors";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Painel da Equipe — ABA Barretos" },
      {
        name: "description",
        content:
          "Painel de recepção da ABA para chamar senhas, conferir documentos e gerenciar cadastros.",
      },
      { property: "og:title", content: "Painel da Equipe — ABA Barretos" },
      { property: "og:description", content: "Painel de recepção e controle de fila da ABA." },
      { name: "robots", content: "noindex" },
    ],
  }),
  ssr: false,
  component: AdminPage,
});

function Center({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <AbaHeader />
      <div className="flex justify-center px-4 py-12">{children}</div>
    </div>
  );
}

function AdminPage() {
  const session = useSession();
  if (session === undefined)
    return (
      <Center>
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </Center>
    );
  if (!session) return <Login />;
  return <RoleGate userId={session.user.id} email={session.user.email ?? ""} />;
}

function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error, data } =
      mode === "in"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: `${window.location.origin}/admin` },
          });
    setBusy(false);
    if (error) {
      toast.error(authErrorMessage(error.message));
      return;
    }
    if (mode === "up" && !data.session)
      toast.success("Conta criada! Confirme pelo link enviado ao seu e-mail.");
  }
  return (
    <Center>
      <form
        onSubmit={onSubmit}
        className="grid w-full max-w-sm gap-4 rounded-3xl border bg-card p-6 shadow-soft"
      >
        <h2 className="font-display text-2xl text-primary">
          {mode === "in" ? "Acesso da equipe" : "Criar conta"}
        </h2>
        <div className="grid gap-1.5">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="pw">Senha</Label>
          <Input
            id="pw"
            type="password"
            required
            minLength={mode === "up" ? 8 : 1}
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={busy} className="h-11 rounded-xl">
          {busy && <Loader2 className="animate-spin" />}
          {mode === "in" ? "Entrar" : "Criar conta"}
        </Button>
        <button
          type="button"
          onClick={() => setMode(mode === "in" ? "up" : "in")}
          className="text-sm text-muted-foreground underline"
        >
          {mode === "in" ? "Primeiro acesso? Criar conta" : "Já tenho conta"}
        </button>
        <p className="text-xs text-muted-foreground">
          Quem recebeu convite da ABA entra com o e-mail convidado. O acesso ao painel é liberado
          por um administrador. Sem senha? Entre com um código por e-mail em{" "}
          <a href="/entrar" className="underline">
            Entrar
          </a>{" "}
          e depois volte para esta página.
        </p>
      </form>
    </Center>
  );
}

function RoleGate({ userId, email }: { userId: string; email: string }) {
  const qc = useQueryClient();
  const fetchRole = useServerFn(getMyRole);
  const role = useQuery({ queryKey: ["role", userId], queryFn: () => fetchRole() });
  const adminExists = useQuery({
    queryKey: ["admin-exists"],
    enabled: role.isSuccess && !role.data?.role,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_exists");
      if (error) throw error;
      return data;
    },
  });
  const [claiming, setClaiming] = useState(false);

  if (role.isLoading || (role.isSuccess && !role.data.role && adminExists.isLoading)) {
    return (
      <Center>
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </Center>
    );
  }
  if (role.isError) {
    return (
      <div className="min-h-screen bg-background">
        <AbaHeader right={<SignOutButton to="/admin" />} />
        <p className="mx-auto max-w-md px-4 py-12 text-center">
          Não foi possível verificar seu acesso. Recarregue a página.
        </p>
      </div>
    );
  }

  const myRole = role.data?.role;
  if (!myRole) {
    if (adminExists.data === false) {
      return (
        <div className="min-h-screen bg-background">
          <AbaHeader right={<SignOutButton to="/admin" />} />
          <div className="mx-auto max-w-md px-4 py-12">
            <div className="rounded-3xl border bg-card p-6 text-center shadow-soft">
              <ShieldCheck className="mx-auto size-10 text-primary" />
              <h2 className="mt-3 font-display text-2xl text-primary">Primeiro acesso</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Ainda não existe nenhum administrador. Ao continuar, a conta <b>{email}</b> passa a
                ser administradora do painel da ABA. Faça isso apenas se você for o responsável pelo
                sistema: esta opção some assim que o primeiro administrador for definido.
              </p>
              <Button
                className="mt-5 h-12 w-full rounded-2xl"
                disabled={claiming}
                onClick={async () => {
                  setClaiming(true);
                  const { error } = await supabase.rpc("claim_first_admin");
                  setClaiming(false);
                  if (error) {
                    toast.error(error.message);
                    return;
                  }
                  toast.success("Você agora é administrador(a)!");
                  await qc.invalidateQueries({ queryKey: ["role"] });
                  await qc.invalidateQueries({ queryKey: ["admin-exists"] });
                }}
              >
                {claiming && <Loader2 className="animate-spin" />} Tornar esta conta administradora
              </Button>
            </div>
          </div>
        </div>
      );
    }
    return (
      <div className="min-h-screen bg-background">
        <AbaHeader right={<SignOutButton to="/admin" />} />
        <p className="mx-auto max-w-md px-4 py-12 text-center">
          A conta <b>{email}</b> ainda não tem acesso ao painel. Peça a um administrador da ABA para
          liberar seu acesso.
        </p>
      </div>
    );
  }
  return <Panel role={myRole} userId={userId} />;
}

function Panel({ role, userId }: { role: "admin" | "staff"; userId: string }) {
  const isAdmin = role === "admin";
  return (
    <div className="min-h-screen bg-background">
      <AbaHeader
        right={
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="hidden sm:inline-flex">
              {isAdmin ? "Administrador" : "Equipe"}
            </Badge>
            <SignOutButton to="/admin" />
          </div>
        }
      />
      <main className="mx-auto max-w-5xl px-4 py-6">
        <Tabs defaultValue="fila">
          <TabsList className="mb-5 h-auto w-full justify-start overflow-x-auto">
            <TabsTrigger value="fila">Fila</TabsTrigger>
            <TabsTrigger value="tutores">Tutores</TabsTrigger>
            <TabsTrigger value="animais">Animais</TabsTrigger>
            <TabsTrigger value="historico">Histórico</TabsTrigger>
            <TabsTrigger value="listas">Listas</TabsTrigger>
            {isAdmin && <TabsTrigger value="equipe">Equipe</TabsTrigger>}
            {isAdmin && <TabsTrigger value="config">Configurações</TabsTrigger>}
          </TabsList>
          <TabsContent value="fila">
            <QueueTab />
          </TabsContent>
          <TabsContent value="tutores">
            <TutorsTab isAdmin={isAdmin} />
          </TabsContent>
          <TabsContent value="animais">
            <AnimalsTab isAdmin={isAdmin} />
          </TabsContent>
          <TabsContent value="historico">
            <HistoryTab isAdmin={isAdmin} />
          </TabsContent>
          <TabsContent value="listas">
            <CatalogTab isAdmin={isAdmin} />
          </TabsContent>
          {isAdmin && (
            <TabsContent value="equipe">
              <TeamTab currentUserId={userId} />
            </TabsContent>
          )}
          {isAdmin && (
            <TabsContent value="config">
              <SettingsTab />
            </TabsContent>
          )}
        </Tabs>
      </main>
    </div>
  );
}
