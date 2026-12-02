import { supabaseAdmin } from "@/integrations/supabase/client.server";

/**
 * Remove os dados de um tutor: cancela senhas ativas, anonimiza o histórico, apaga o
 * documento, os animais (em cascata) e o cadastro. A conta de login só é apagada se o
 * usuário não fizer parte da equipe.
 */
export async function purgeTutor(tutorId: string): Promise<void> {
  const { data: tutor, error } = await supabaseAdmin
    .from("tutors")
    .select("id, user_id")
    .eq("id", tutorId)
    .maybeSingle();
  if (error) throw new Error("Falha ao localizar o cadastro");
  if (!tutor) throw new Error("Cadastro não encontrado");

  const { data: roles } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", tutor.user_id);
  const isTeam = (roles ?? []).length > 0;

  const now = new Date().toISOString();
  await supabaseAdmin
    .from("tickets")
    .update({ status: "cancelled", finished_at: now })
    .eq("tutor_id", tutor.id)
    .in("status", ["waiting", "called"]);
  await supabaseAdmin
    .from("tickets")
    .update({
      tutor_name: "Tutor removido",
      cpf: "—",
      phone: "—",
      cep: "—",
      street: "—",
      number: "—",
      neighborhood: "—",
      doc_path: null,
      tutor_id: null,
      animal_id: null,
    })
    .eq("tutor_id", tutor.id);

  const folder = tutor.user_id;
  const { data: files } = await supabaseAdmin.storage.from("documents").list(folder);
  if (files?.length) {
    await supabaseAdmin.storage.from("documents").remove(files.map((f) => `${folder}/${f.name}`));
  }

  const { data: photos } = await supabaseAdmin.storage.from("animal-photos").list(folder);
  if (photos?.length) {
    await supabaseAdmin.storage
      .from("animal-photos")
      .remove(photos.map((f) => `${folder}/${f.name}`));
  }

  const del = await supabaseAdmin.from("tutors").delete().eq("id", tutor.id);
  if (del.error) throw new Error("Falha ao excluir o cadastro");

  if (!isTeam) {
    const u = await supabaseAdmin.auth.admin.deleteUser(tutor.user_id);
    if (u.error)
      throw new Error("Cadastro excluído, mas não foi possível remover a conta de login");
  }
}

export async function getRole(userId: string): Promise<"admin" | "staff" | null> {
  const { data } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId);
  const roles = (data ?? []).map((r) => r.role);
  if (roles.includes("admin")) return "admin";
  if (roles.includes("staff")) return "staff";
  return null;
}

export async function assertRole(
  userId: string,
  need: "staff" | "admin",
): Promise<"admin" | "staff"> {
  const role = await getRole(userId);
  if (!role || (need === "admin" && role !== "admin")) {
    throw new Error("Você não tem permissão para fazer isso.");
  }
  return role;
}

/** Procura uma conta de login pelo e-mail (a base é pequena; pagina até achar). */
export async function findUserByEmail(email: string) {
  const target = email.trim().toLowerCase();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error("Falha ao consultar usuários");
    const hit = data.users.find((u) => u.email?.toLowerCase() === target);
    if (hit) return hit;
    if (data.users.length < 200) break;
  }
  return null;
}

export async function countAdmins(): Promise<number> {
  const { count } = await supabaseAdmin
    .from("user_roles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin");
  return count ?? 0;
}
