import { Link } from "@tanstack/react-router";

export function SiteFooter() {
  return (
    <footer className="mx-auto max-w-2xl px-4 pb-8 pt-2 text-center text-xs text-muted-foreground">
      <Link to="/admin" className="underline">
        Acesso da equipe
      </Link>
    </footer>
  );
}
