/** Traduz mensagens do Supabase Auth para português. */
export function authErrorMessage(message: string | undefined): string {
  const m = (message ?? "").toLowerCase();
  if (m.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (m.includes("email not confirmed"))
    return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "Este e-mail já tem conta. Use a aba Entrar.";
  if (m.includes("token has expired") || (m.includes("invalid") && m.includes("otp")))
    return "Código inválido ou expirado. Peça um novo.";
  if (m.includes("rate limit") || m.includes("security purposes"))
    return "Muitas tentativas. Aguarde um minuto e tente de novo.";
  if (m.includes("password should be at least")) return "A senha deve ter pelo menos 8 caracteres.";
  if (m.includes("weak") || m.includes("pwned")) return "Escolha uma senha mais forte.";
  return message || "Não foi possível concluir. Tente novamente.";
}
