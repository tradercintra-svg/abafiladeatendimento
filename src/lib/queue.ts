export type Service = "consulta" | "castracao" | "vacinacao" | "retorno";
export type Species = "cao" | "gato";
export type TicketStatus = "waiting" | "called" | "done" | "no_show" | "cancelled";

export const SERVICES: Record<Service, { label: string; prefix: string }> = {
  consulta: { label: "Consulta Veterinária", prefix: "VET" },
  castracao: { label: "Castração Agendada", prefix: "CAS" },
  vacinacao: { label: "Vacinação - Parvovirose/Cinomose", prefix: "VAC" },
  retorno: { label: "Pós-operatório/Retorno", prefix: "RET" },
};
export const SPECIES: Record<Species, string> = { cao: "Cão", gato: "Gato" };

export const DEFAULT_AVG_MINUTES = 15;

/** Estimated wait in minutes: people ahead × average minutes per attendance. */
export function estimateWait(ahead: number, avgMinutes: number): number {
  return Math.max(0, ahead) * Math.max(1, avgMinutes);
}

export function onlyDigits(v: string) {
  return v.replace(/\D/g, "");
}

export function maskCpf(v: string) {
  const d = onlyDigits(v).slice(0, 11);
  return d
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}
export function maskPhone(v: string) {
  const d = onlyDigits(v).slice(0, 11);
  if (d.length <= 10) return d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{4})(\d)/, "$1-$2");
  return d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{5})(\d)/, "$1-$2");
}
export function maskCep(v: string) {
  return onlyDigits(v)
    .slice(0, 8)
    .replace(/(\d{5})(\d)/, "$1-$2");
}

/** Validates CPF format and check digits. */
export function isValidCpf(v: string): boolean {
  const d = onlyDigits(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const calc = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
}

export const STATUS_LABEL: Record<TicketStatus, string> = {
  waiting: "Aguardando",
  called: "Em atendimento",
  done: "Finalizado",
  no_show: "Não compareceu",
  cancelled: "Cancelada",
};

/** E-mail usado para tutores cadastrados presencialmente pela equipe, sem e-mail informado. */
export const WALK_IN_EMAIL_DOMAIN = "presencial.aba.invalid";

export function isWalkInEmail(email: string | null | undefined): boolean {
  return !!email && email.toLowerCase().endsWith(`@${WALK_IN_EMAIL_DOMAIN}`);
}

/** jo***@gmail.com — mostra só o começo do e-mail para não expor a conta de outra pessoa. */
export function maskEmail(email: string): string {
  const [user = "", domain = ""] = email.split("@");
  if (!domain) return "***";
  const shown = user.slice(0, Math.min(2, Math.max(1, user.length - 1)));
  return `${shown}***@${domain}`;
}

/** 12345678909 -> 123.456.789-09 */
export function formatCpf(digits: string): string {
  return maskCpf(digits);
}

export type ProfileLike = {
  name?: string | null;
  cpf?: string | null;
  phone?: string | null;
  cep?: string | null;
  street?: string | null;
  number?: string | null;
  neighborhood?: string | null;
  doc_path?: string | null;
};

/** O tutor só pode retirar senha com todos os dados e o documento enviados. */
export function isProfileComplete(t: ProfileLike | null | undefined): boolean {
  if (!t) return false;
  const filled = (v?: string | null) => !!v && v.trim().length > 0;
  return (
    filled(t.name) &&
    isValidCpf(t.cpf ?? "") &&
    filled(t.phone) &&
    filled(t.cep) &&
    filled(t.street) &&
    filled(t.number) &&
    filled(t.neighborhood) &&
    filled(t.doc_path)
  );
}

export const ACTIVE_STATUSES: TicketStatus[] = ["waiting", "called"];

/** Traduz erros comuns do banco para mensagens claras. */
export function friendlyDbError(
  err: { message?: string; code?: string } | null | undefined,
): string {
  if (!err) return "Erro inesperado";
  if (err.code === "23505") {
    if ((err.message ?? "").includes("cpf")) return "Este CPF já possui cadastro.";
    return "Já existe um registro com esses dados.";
  }
  if (err.code === "42501") return "Você não tem permissão para fazer isso.";
  return err.message || "Erro inesperado";
}
