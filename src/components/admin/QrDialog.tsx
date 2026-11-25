import { QRCodeSVG } from "qrcode.react";
import { PawPrint, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function QrDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const url = typeof window !== "undefined" ? window.location.origin + "/" : "";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader className="no-print">
          <DialogTitle>QR Code da Recepção</DialogTitle>
        </DialogHeader>
        <div id="qr-print" className="rounded-3xl bg-hero p-6 text-center text-primary-foreground">
          <PawPrint className="mx-auto size-10" />
          <p className="mt-2 font-display text-2xl">ABA - Amigos Barretenses dos Animais</p>
          <p className="text-sm opacity-90">Atendimento Veterinário, Castração e Vacinação</p>
          <div className="mx-auto my-5 w-fit rounded-2xl bg-card p-4">
            <QRCodeSVG value={url} size={220} fgColor="#1f4f5c" />
          </div>
          <p className="text-lg font-semibold">Aponte a câmera e retire sua senha</p>
          <p className="mt-1 break-all text-xs opacity-80">{url}</p>
        </div>
        <Button onClick={() => window.print()} className="no-print">
          <Printer /> Imprimir
        </Button>
      </DialogContent>
    </Dialog>
  );
}
