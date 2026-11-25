import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, FileText, Loader2, PawPrint } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import {
  SERVICES,
  SPECIES,
  STATUS_LABEL,
  type Service,
  type Species,
  type TicketStatus,
} from "@/lib/queue";

type Ticket = Tables<"tickets">;
const fmtTime = (s: string) =>
  new Date(s).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export function TicketDialog({ ticket, onClose }: { ticket: Ticket | null; onClose: () => void }) {
  const doc = useQuery({
    queryKey: ["doc", ticket?.doc_path],
    enabled: !!ticket?.doc_path,
    queryFn: async () =>
      (await supabase.storage.from("documents").createSignedUrl(ticket!.doc_path!, 600)).data
        ?.signedUrl ?? null,
  });
  const [zoom, setZoom] = useState(false);
  const isPdf = ticket?.doc_path?.endsWith(".pdf");
  return (
    <Dialog open={!!ticket} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        {ticket && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-3xl text-primary">
                {ticket.code}
              </DialogTitle>
            </DialogHeader>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Tutor</dt>
              <dd className="font-medium">{ticket.tutor_name}</dd>
              <dt className="text-muted-foreground">CPF</dt>
              <dd>{ticket.cpf}</dd>
              <dt className="text-muted-foreground">Telefone</dt>
              <dd>{ticket.phone}</dd>
              <dt className="text-muted-foreground">Endereço</dt>
              <dd>
                {ticket.street}, {ticket.number} — {ticket.neighborhood}, Barretos/SP · CEP{" "}
                {ticket.cep}
              </dd>
              <dt className="text-muted-foreground">Animal</dt>
              <dd>
                {ticket.animal_name} ({SPECIES[ticket.species as Species]})
              </dd>
              <dt className="text-muted-foreground">Serviço</dt>
              <dd>{SERVICES[ticket.service as Service].label}</dd>
              <dt className="text-muted-foreground">Entrada</dt>
              <dd>
                {fmtTime(ticket.created_at)}{" "}
                <Badge variant="secondary" className="ml-1">
                  {STATUS_LABEL[ticket.status as TicketStatus] ?? ticket.status}
                </Badge>
              </dd>
            </dl>
            <div>
              <p className="mb-2 text-sm font-semibold">Documento com foto</p>
              {!ticket.doc_path ? (
                <div className="flex items-center gap-2 rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
                  <PawPrint className="size-5" /> Cadastro de exemplo — sem documento anexado.
                </div>
              ) : doc.isLoading ? (
                <Loader2 className="animate-spin" />
              ) : !doc.data ? (
                <p className="text-sm text-destructive">Não foi possível abrir o documento.</p>
              ) : isPdf ? (
                <Button asChild variant="outline">
                  <a href={doc.data} target="_blank" rel="noreferrer">
                    <FileText /> Abrir PDF <ExternalLink />
                  </a>
                </Button>
              ) : (
                <>
                  <button
                    onClick={() => setZoom(true)}
                    className="block w-full overflow-hidden rounded-2xl border bg-muted"
                  >
                    <img
                      src={doc.data}
                      alt="Documento do tutor"
                      className="max-h-64 w-full object-contain"
                    />
                  </button>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Toque na imagem para ampliar.
                  </p>
                  <Dialog open={zoom} onOpenChange={setZoom}>
                    <DialogContent className="max-w-5xl p-2">
                      <DialogHeader className="sr-only">
                        <DialogTitle>Documento ampliado</DialogTitle>
                      </DialogHeader>
                      <img
                        src={doc.data}
                        alt="Documento ampliado"
                        className="max-h-[85vh] w-full object-contain"
                      />
                    </DialogContent>
                  </Dialog>
                </>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
