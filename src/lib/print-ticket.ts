/** Comprovante de senha para entregar a quem não tem celular. Largura de 80 mm (impressora térmica ou folha A4). */
export type SlipData = {
  code: string;
  tutorName: string;
  animalName: string;
  serviceLabel: string;
  createdAt: Date;
  ahead: number | null;
  waitMinutes: number | null;
};

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildSlipHtml(d: SlipData): string {
  const when = d.createdAt.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const queue =
    d.ahead == null
      ? ""
      : d.ahead === 0
        ? "<p>Você é o próximo a ser chamado.</p>"
        : `<p>Pessoas na sua frente: <b>${d.ahead}</b>${d.waitMinutes != null ? ` &middot; espera estimada: <b>${d.waitMinutes} min</b>` : ""}</p>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Senha ${escapeHtml(d.code)}</title>
<style>
  @page { size: 80mm auto; margin: 4mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; width: 72mm; margin: 0 auto; text-align: center; color: #000; }
  h1 { font-size: 14px; margin: 0 0 2px; }
  .sub { font-size: 11px; margin: 0 0 8px; }
  .code { font-size: 44px; font-weight: 800; letter-spacing: 1px; margin: 8px 0; border: 3px solid #000; border-radius: 8px; padding: 6px 0; }
  p { font-size: 12px; margin: 4px 0; }
  .small { font-size: 10px; margin-top: 10px; }
</style></head><body>
  <h1>ABA - Amigos Barretenses dos Animais</h1>
  <p class="sub">Atendimento Veterinário, Castração e Vacinação</p>
  <div class="code">${escapeHtml(d.code)}</div>
  <p><b>${escapeHtml(d.serviceLabel)}</b></p>
  <p>Tutor: ${escapeHtml(d.tutorName)}</p>
  <p>Animal: ${escapeHtml(d.animalName)}</p>
  ${queue}
  <p class="small">Emitida em ${escapeHtml(when)}.<br>Aguarde ser chamado(a) pelo código acima.<br>Guarde este papel até o atendimento.</p>
</body></html>`;
}

/** Abre a janela de impressão. Devolve false se o navegador bloqueou a janela. */
export function printSlip(d: SlipData): boolean {
  const w = window.open("", "_blank", "width=380,height=640");
  if (!w) return false;
  w.document.open();
  w.document.write(buildSlipHtml(d));
  w.document.close();
  w.focus();
  setTimeout(() => {
    w.print();
  }, 250);
  return true;
}
