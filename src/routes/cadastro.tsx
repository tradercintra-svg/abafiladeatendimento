import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { AbaHeader } from "@/components/AbaHeader";
import { AccountMenu } from "@/components/AccountMenu";
import { ProfileForm } from "@/components/ProfileForm";
import { useMyTutor } from "@/hooks/use-my-tutor";
import { useSession } from "@/hooks/use-session";
import { isProfileComplete } from "@/lib/queue";

export const Route = createFileRoute("/cadastro")({
  head: () => ({
    meta: [
      { title: "Complete seu cadastro — ABA Barretos" },
      { name: "robots", content: "noindex" },
    ],
  }),
  ssr: false,
  component: CadastroPage,
});

function CadastroPage() {
  const session = useSession();
  const navigate = useNavigate();
  const userId = session?.user.id;
  const tutor = useMyTutor(userId);

  useEffect(() => {
    if (session === null) navigate({ to: "/entrar" });
  }, [session, navigate]);
  useEffect(() => {
    if (tutor.data && isProfileComplete(tutor.data)) navigate({ to: "/" });
  }, [tutor.data, navigate]);

  if (!session || tutor.isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AbaHeader />
        <Loader2 className="mx-auto mt-12 size-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AbaHeader right={<AccountMenu />} />
      <main className="mx-auto max-w-2xl px-4 py-6">
        <h2 className="font-display text-2xl text-primary">Complete seu cadastro</h2>
        <p className="mb-5 mt-1 text-muted-foreground">
          Falta pouco! Preencha os dados uma única vez. Da próxima vez, é só entrar e retirar a
          senha. Todos os campos são obrigatórios.
        </p>
        <section className="rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
          <ProfileForm
            tutor={tutor.data ?? null}
            userId={session.user.id}
            submitLabel="Salvar e continuar"
            onSaved={() => navigate({ to: "/" })}
          />
        </section>
      </main>
    </div>
  );
}
