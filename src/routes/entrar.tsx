import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { AbaHeader } from "@/components/AbaHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { authErrorMessage } from "@/lib/auth-errors";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/entrar")({
  head: () => ({
    meta: [
      { title: "Entrar — ABA Barretos" },
      {
        name: "description",
        content: "Entre ou crie sua conta para retirar senha de atendimento na ABA.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  ssr: false,
  component: EntrarPage,
});

type Tab = "in" | "up";

function EntrarPage() {
  const session = useSession();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("in");
  const [useCode, setUseCode] = useState(false);

  useEffect(() => {
    if (session) navigate({ to: "/" });
  }, [session, navigate]);

  return (
    <div className="min-h-screen bg-background">
      <AbaHeader />
      <main className="mx-auto max-w-md px-4 py-8">
        <div className="mb-5 grid grid-cols-2 rounded-2xl bg-muted p-1" role="tablist">
          {(
            [
              ["in", "Entrar"],
              ["up", "Criar conta"],
            ] as const
          ).map(([v, l]) => (
            <button
              key={v}
              role="tab"
              aria-selected={tab === v}
              onClick={() => {
                setTab(v);
                setUseCode(false);
              }}
              className={cn(
                "rounded-xl py-2.5 font-semibold transition",
                tab === v ? "bg-card text-primary shadow-soft" : "text-muted-foreground",
              )}
            >
              {l}
            </button>
          ))}
        </div>

        <div className="rounded-3xl border bg-card p-6 shadow-soft">
          {useCode ? (
            <CodeFlow />
          ) : tab === "in" ? (
            <PasswordForm mode="in" />
          ) : (
            <PasswordForm mode="up" />
          )}
          <div className="mt-5 border-t pt-4 text-center">
            <button
              type="button"
              onClick={() => setUseCode(!useCode)}
              className="inline-flex items-center gap-2 text-sm font-medium text-primary underline"
            >
              <Mail className="size-4" />
              {useCode ? "Usar e-mail e senha" : "Prefiro entrar com código por e-mail (sem senha)"}
            </button>
          </div>
        </div>
        <p className="mt-4 text-center text-sm text-muted-foreground">
          Seu CPF é único: cada tutor tem um só cadastro, o que evita senhas e dados duplicados.
        </p>
        <p className="mt-2 text-center text-sm">
          <Link to="/" className="text-muted-foreground underline">
            Voltar ao início
          </Link>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}

function PasswordForm({ mode }: { mode: Tab }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (mode === "up") {
      if (password.length < 8) {
        toast.error("A senha deve ter pelo menos 8 caracteres.");
        return;
      }
      if (password !== confirm) {
        toast.error("As senhas não conferem.");
        return;
      }
    }
    setBusy(true);
    const { data, error } =
      mode === "in"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: `${window.location.origin}/` },
          });
    setBusy(false);
    if (error) {
      toast.error(authErrorMessage(error.message));
      return;
    }
    if (mode === "up") {
      if (data.user && data.user.identities?.length === 0) {
        toast.error("Este e-mail já tem conta. Use a aba Entrar.");
        return;
      }
      if (!data.session)
        toast.success("Conta criada! Confirme pelo link enviado ao seu e-mail e depois entre.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <h2 className="font-display text-2xl text-primary">
        {mode === "in" ? "Entrar" : "Criar conta"}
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
        {mode === "up" && (
          <span className="text-xs text-muted-foreground">Mínimo de 8 caracteres.</span>
        )}
      </div>
      {mode === "up" && (
        <div className="grid gap-1.5">
          <Label htmlFor="pw2">Repita a senha</Label>
          <Input
            id="pw2"
            type="password"
            required
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </div>
      )}
      <Button type="submit" disabled={busy} className="h-12 rounded-2xl">
        {busy && <Loader2 className="animate-spin" />} {mode === "in" ? "Entrar" : "Criar conta"}
      </Button>
      {mode === "up" && (
        <p className="text-xs text-muted-foreground">
          Depois de criar a conta você completa o cadastro com CPF e documento.
        </p>
      )}
    </form>
  );
}

/** Código de 6 dígitos por e-mail. Se o e-mail trouxer um link em vez do código, o link também entra na conta. */
function CodeFlow() {
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function send(e?: FormEvent) {
    e?.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/` },
    });
    setBusy(false);
    if (error) {
      toast.error(authErrorMessage(error.message));
      return;
    }
    setStep("code");
    setCode("");
    setCooldown(30);
    toast.success("E-mail enviado!");
  }

  async function verify(value: string) {
    if (value.length !== 6) return;
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ email, token: value, type: "email" });
    setBusy(false);
    if (error) {
      toast.error(authErrorMessage(error.message));
      setCode("");
    }
  }

  if (step === "email") {
    return (
      <form onSubmit={send} className="grid gap-4">
        <h2 className="font-display text-2xl text-primary">Entrar com código</h2>
        <p className="text-sm text-muted-foreground">
          Enviamos um e-mail para você entrar sem senha. Se ainda não tem conta, ela é criada na
          hora.
        </p>
        <div className="grid gap-1.5">
          <Label htmlFor="code-email">E-mail</Label>
          <Input
            id="code-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={busy} className="h-12 rounded-2xl">
          {busy && <Loader2 className="animate-spin" />} Enviar código
        </Button>
      </form>
    );
  }

  return (
    <div className="grid gap-4">
      <h2 className="font-display text-2xl text-primary">Confira seu e-mail</h2>
      <p className="text-sm text-muted-foreground">
        Enviamos uma mensagem para <b>{email}</b>. Digite o código de 6 dígitos que está nela. Se o
        e-mail trouxer um link em vez do código, é só tocar no link.
      </p>
      <div className="flex justify-center">
        <InputOTP
          maxLength={6}
          value={code}
          onChange={setCode}
          onComplete={verify}
          disabled={busy}
          autoFocus
        >
          <InputOTPGroup>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <InputOTPSlot key={i} index={i} />
            ))}
          </InputOTPGroup>
        </InputOTP>
      </div>
      <Button
        onClick={() => verify(code)}
        disabled={busy || code.length !== 6}
        className="h-12 rounded-2xl"
      >
        {busy && <Loader2 className="animate-spin" />} Entrar
      </Button>
      <div className="flex justify-between text-sm">
        <button type="button" className="underline" onClick={() => setStep("email")}>
          Trocar e-mail
        </button>
        <button
          type="button"
          className="underline disabled:no-underline disabled:opacity-50"
          disabled={cooldown > 0 || busy}
          onClick={() => send()}
        >
          {cooldown > 0 ? `Reenviar em ${cooldown}s` : "Reenviar código"}
        </button>
      </div>
    </div>
  );
}
