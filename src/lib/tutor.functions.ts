import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isValidCpf, isWalkInEmail, maskEmail, onlyDigits } from "./queue";

export const profileSchema = z.object({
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
  doc_path: z.string().trim().min(1, "Anexe o documento com foto").max(300),
});

export type SaveProfileResult =
  | { ok: true; id: string }
  | { ok: false; code: "cpf_duplicate"; maskedEmail: string | null; walkIn: boolean };

/** Cria ou atualiza o cadastro do tutor logado, garantindo CPF único. */
export const saveTutorProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => profileSchema.parse(d))
  .handler(async ({ data, context }): Promise<SaveProfileResult> => {
    const { supabase, userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    if (!data.doc_path.startsWith(`${userId}/`)) throw new Error("Documento inválido");
    const cpf = onlyDigits(data.cpf);

    const duplicate = async (): Promise<SaveProfileResult> => {
      const { data: other } = await supabaseAdmin
        .from("tutors")
        .select("user_id")
        .eq("cpf", cpf)
        .neq("user_id", userId)
        .maybeSingle();
      let email: string | null = null;
      if (other) {
        const u = await supabaseAdmin.auth.admin.getUserById(other.user_id);
        email = u.data.user?.email ?? null;
      }
      const walkIn = isWalkInEmail(email);
      return {
        ok: false,
        code: "cpf_duplicate",
        walkIn,
        maskedEmail: email && !walkIn ? maskEmail(email) : null,
      };
    };

    const { data: other } = await supabaseAdmin
      .from("tutors")
      .select("id")
      .eq("cpf", cpf)
      .neq("user_id", userId)
      .maybeSingle();
    if (other) return duplicate();

    const { data: mine } = await supabase
      .from("tutors")
      .select("id, cpf")
      .eq("user_id", userId)
      .maybeSingle();
    const fields = {
      name: data.name,
      phone: data.phone,
      cep: data.cep,
      street: data.street,
      number: data.number,
      neighborhood: data.neighborhood,
      doc_path: data.doc_path,
    };

    if (mine) {
      if (mine.cpf !== cpf)
        throw new Error("O CPF não pode ser alterado. Procure a equipe da ABA.");
      const { error } = await supabase.from("tutors").update(fields).eq("id", mine.id);
      if (error) throw new Error("Não foi possível salvar o cadastro");
      return { ok: true, id: mine.id };
    }

    const { data: row, error } = await supabase
      .from("tutors")
      .insert({ ...fields, cpf, user_id: userId })
      .select("id")
      .single();
    if (error) {
      if (error.code === "23505") return duplicate();
      throw new Error("Não foi possível salvar o cadastro");
    }
    return { ok: true, id: row.id };
  });

/** Exclui o cadastro do próprio tutor (LGPD): dados, documento, animais e login. */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { purgeTutor, getRole, countAdmins } = await import("./tutor-cleanup.server");
    const { data: tutor } = await supabaseAdmin
      .from("tutors")
      .select("id")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!tutor) throw new Error("Cadastro não encontrado");
    if ((await getRole(context.userId)) === "admin" && (await countAdmins()) <= 1) {
      throw new Error("Você é o único administrador. Nomeie outro antes de excluir seu cadastro.");
    }
    await purgeTutor(tutor.id);
    return { ok: true };
  });

/** O tutor não tem permissão de exclusão direta no banco; esta função confere o dono. */
export const deleteMyAnimal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // A leitura usa o login do tutor, então a regra de segurança só devolve animais dele.
    const { data: animal } = await supabase
      .from("animals")
      .select("id")
      .eq("id", data.id)
      .maybeSingle();
    if (!animal) throw new Error("Animal não encontrado no seu cadastro.");
    const { count } = await supabaseAdmin
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .eq("animal_id", animal.id)
      .in("status", ["waiting", "called"]);
    if ((count ?? 0) > 0)
      throw new Error("Este animal tem uma senha ativa. Cancele-a antes de excluir.");
    const { error } = await supabaseAdmin.from("animals").delete().eq("id", animal.id);
    if (error) throw new Error("Não foi possível excluir o animal");
    return { ok: true };
  });
