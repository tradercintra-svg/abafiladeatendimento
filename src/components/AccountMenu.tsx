import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function SignOutButton({ to = "/" }: { to?: "/" | "/admin" }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={async () => {
        await qc.cancelQueries();
        qc.clear();
        await supabase.auth.signOut();
        navigate({ to });
      }}
    >
      <LogOut /> <span className="hidden sm:inline">Sair</span>
    </Button>
  );
}

export function AccountMenu() {
  return (
    <div className="flex gap-2">
      <Button asChild variant="secondary" size="sm">
        <Link to="/conta">
          <UserRound /> <span className="hidden sm:inline">Minha conta</span>
        </Link>
      </Button>
      <SignOutButton />
    </div>
  );
}
