import { supabase } from "@/integrations/supabase/client";
import type { ContactType } from "./queue";

export type ContactDraft = {
  id?: string | undefined;
  type: ContactType;
  value: string;
  notes: string;
  notify: boolean;
  is_primary: boolean;
};

/** Grava a lista de contatos do tutor: apaga os removidos, atualiza e insere os demais. */
export async function saveContacts(tutorId: string, drafts: ContactDraft[]): Promise<void> {
  const list = drafts.filter((c) => c.value.trim().length > 0);
  // No máximo um principal: se vier mais de um marcado, vale o primeiro.
  let primarySeen = false;
  const fixed = list.map((c) => {
    const primary = c.is_primary && !primarySeen;
    if (primary) primarySeen = true;
    return { ...c, is_primary: primary };
  });

  const { data: existing, error: e0 } = await supabase
    .from("tutor_contacts")
    .select("id")
    .eq("tutor_id", tutorId);
  if (e0) throw new Error("Não foi possível salvar os contatos");
  const keep = new Set(fixed.filter((c) => c.id).map((c) => c.id!));
  const toDelete = (existing ?? []).map((r) => r.id).filter((id) => !keep.has(id));
  if (toDelete.length) {
    const { error } = await supabase.from("tutor_contacts").delete().in("id", toDelete);
    if (error) throw new Error("Não foi possível remover um contato");
  }
  // Libera o "principal" antes de gravar, por causa do índice de um principal por tutor.
  const { error: e1 } = await supabase
    .from("tutor_contacts")
    .update({ is_primary: false })
    .eq("tutor_id", tutorId);
  if (e1) throw new Error("Não foi possível salvar os contatos");

  for (const c of fixed) {
    const row = {
      tutor_id: tutorId,
      type: c.type,
      value: c.value.trim(),
      notes: c.notes.trim() || null,
      notify: c.notify,
      is_primary: c.is_primary,
    };
    const { error } = c.id
      ? await supabase.from("tutor_contacts").update(row).eq("id", c.id)
      : await supabase.from("tutor_contacts").insert(row);
    if (error) throw new Error("Não foi possível salvar um contato");
  }
}
