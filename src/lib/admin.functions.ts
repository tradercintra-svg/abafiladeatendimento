import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isValidCpf, isWalkInEmail, maskEmail, onlyDigits, WALK_IN_EMAIL_DOMAIN } from "./queue";

export const getMyRole = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { getRole } = await import("./tutor-cleanup.server");
    return { role: await getRole(context.userId) };
  });

const tutorInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(3, "Informe o nome completo").max(120),
  cpf: z.string().trim().refine(isValidCpf, "CPF inválido"),
  phone: z.string().trim().min(14, "Telefone inválido").max(16),
  cep: z
    .string()
    .trim()
    .regex(/^\d{5}-\d{3}$/, "CEP inválido"),
  street: z.string().trim().min(2).max(120),
  number: z.string().trim().min(1).max(10),
  neighborhood: z.string().trim().min(2).max(80),
  email: z.string().trim().email("E-mail inválido").max(200).or(z.literal("")).optional(),
  birth_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida")
    .refine((d) => d <= new Date().toISOString().slice(0, 10), "A data não pode ser futura")
    .or(z.literal(""))
    .optional(),
  rg: z.string().trim().max(20).optional(),
  referral_id: z.string().uuid().or(z.literal("")).optional(),
  notes: z.string().trim().max(1000).optional(),
  active: z.boolean().optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(10).optional(),
});

export type AdminSaveTutorResult =
  | { ok: true; id: string; userId: string }
  | { ok: false; code: "cpf_duplicate" | "email_in_use"; message: string };

/** Cadastro presencial: a equipe cria ou edita um tutor, com CPF único. */
export const adminSaveTutor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => tutorInput.parse(d))
  .handler(async ({ data, context }): Promise<AdminSaveTutorResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { assertRole, findUserByEmail } = await import("./tutor-cleanup.server");
    await assertRole(context.userId, "staff");

    const cpf = onlyDigits(data.cpf);
    const dupQuery = supabaseAdmin.from("tutors").select("id, name").eq("cpf", cpf);
    const { data: dup } = await (data.id ? dupQuery.neq("id", data.id) : dupQuery).maybeSingle();
    if (dup) {
      return {
        ok: false,
        code: "cpf_duplicate",
        message: `Este CPF já está cadastrado para ${dup.name ?? "outro tutor"}.`,
      };
    }

    const fields = {
      name: data.name,
      phone: data.phone,
      cep: data.cep,
      street: data.street,
      number: data.number,
      neighborhood: data.neighborhood,
      birth_date: data.birth_date || null,
      rg: data.rg || null,
      referral_id: data.referral_id || null,
      notes: data.notes || null,
      active: data.active ?? true,
      tags: data.tags ?? [],
    };
    const email = data.email?.toLowerCase() || "";

    if (data.id) {
      const { data: cur } = await supabaseAdmin
        .from("tutors")
        .select("id, user_id")
        .eq("id", data.id)
        .maybeSingle();
      if (!cur) throw new Error("Tutor não encontrado");
      if (email) {
        const clash = await findUserByEmail(email);
        if (clash && clash.id !== cur.user_id) {
          return {
            ok: false,
            code: "email_in_use",
            message: "Este e-mail já pertence a outra conta.",
          };
        }
        if (!clash) {
          const up = await supabaseAdmin.auth.admin.updateUserById(cur.user_id, {
            email,
            email_confirm: true,
          });
          if (up.error) throw new Error("Não foi possível atualizar o e-mail de acesso");
        }
      }
      const { error } = await supabaseAdmin
        .from("tutors")
        .update({ ...fields, cpf })
        .eq("id", cur.id);
      if (error) throw new Error("Não foi possível salvar o tutor");
      return { ok: true, id: cur.id, userId: cur.user_id };
    }

    if (email && (await findUserByEmail(email))) {
      return {
        ok: false,
        code: "email_in_use",
        message: "Este e-mail já possui conta. Peça para o tutor entrar e completar o cadastro.",
      };
    }
    const created = await supabaseAdmin.auth.admin.createUser({
      email: email || `${cpf}@${WALK_IN_EMAIL_DOMAIN}`,
      email_confirm: true,
    });
    if (created.error || !created.data.user)
      throw new Error("Não foi possível criar o acesso do tutor");
    const userId = created.data.user.id;
    const { data: row, error } = await supabaseAdmin
      .from("tutors")
      .insert({ ...fields, cpf, user_id: userId })
      .select("id")
      .single();
    if (error || !row) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw new Error("Não foi possível salvar o tutor");
    }
    return { ok: true, id: row.id, userId };
  });

/** Dados de acesso do tutor (e-mail) — só para a equipe. */
export const adminGetTutorEmail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { assertRole } = await import("./tutor-cleanup.server");
    await assertRole(context.userId, "staff");
    const u = await supabaseAdmin.auth.admin.getUserById(data.userId);
    const email = u.data.user?.email ?? null;
    return {
      email: isWalkInEmail(email) ? null : email,
      masked: email && !isWalkInEmail(email) ? maskEmail(email) : null,
    };
  });

export const adminDeleteTutor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { assertRole, purgeTutor } = await import("./tutor-cleanup.server");
    await assertRole(context.userId, "admin");
    await purgeTutor(data.id);
    return { ok: true };
  });

export type TeamMember = { userId: string; email: string; role: "admin" | "staff" };

export const listTeam = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<TeamMember[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { assertRole } = await import("./tutor-cleanup.server");
    await assertRole(context.userId, "admin");
    const { data: rows } = await supabaseAdmin.from("user_roles").select("user_id, role");
    const members = await Promise.all(
      (rows ?? []).map(async (r) => {
        const u = await supabaseAdmin.auth.admin.getUserById(r.user_id);
        return {
          userId: r.user_id,
          email: u.data.user?.email ?? "(sem e-mail)",
          role: r.role as "admin" | "staff",
        };
      }),
    );
    return members.sort((a, b) => a.email.localeCompare(b.email));
  });

const roleInput = z.object({
  email: z.string().trim().email("E-mail inválido"),
  role: z.enum(["admin", "staff"]),
  origin: z.string().url(),
});

/** Dá (ou troca) o papel de um e-mail. Se a conta não existir, envia um convite. */
export const setTeamRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => roleInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { assertRole, findUserByEmail, countAdmins } = await import("./tutor-cleanup.server");
    await assertRole(context.userId, "admin");

    let user = await findUserByEmail(data.email);
    let invited = false;
    if (!user) {
      const inv = await supabaseAdmin.auth.admin.inviteUserByEmail(data.email, {
        redirectTo: `${data.origin}/admin`,
      });
      if (inv.error || !inv.data.user) throw new Error("Não foi possível enviar o convite");
      user = inv.data.user;
      invited = true;
    }

    const { data: current } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);
    const wasAdmin = (current ?? []).some((r) => r.role === "admin");
    if (wasAdmin && data.role !== "admin" && (await countAdmins()) <= 1) {
      throw new Error("Não é possível rebaixar o último administrador.");
    }
    await supabaseAdmin.from("user_roles").delete().eq("user_id", user.id);
    const { error } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: user.id, role: data.role });
    if (error) throw new Error("Não foi possível salvar o acesso");
    return { ok: true, invited };
  });

export const removeTeamRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { assertRole, countAdmins } = await import("./tutor-cleanup.server");
    await assertRole(context.userId, "admin");
    const { data: current } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", data.userId);
    if ((current ?? []).some((r) => r.role === "admin") && (await countAdmins()) <= 1) {
      throw new Error("Não é possível remover o último administrador.");
    }
    const { error } = await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
    if (error) throw new Error("Não foi possível remover o acesso");
    return { ok: true };
  });
