import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type CatalogKind = "breed" | "coat" | "size" | "origin" | "referral";
export type CatalogItem = Tables<"catalog_items">;

export const CATALOG_LABEL: Record<CatalogKind, string> = {
  breed: "Raças",
  coat: "Pelagens",
  size: "Portes",
  origin: "Origens",
  referral: "Como conheceu a gente",
};

export function useCatalog() {
  return useQuery({
    queryKey: ["catalog"],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("catalog_items").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });
}

export function itemsOf(
  items: CatalogItem[] | undefined,
  kind: CatalogKind,
  species?: string | null,
  keepId?: string | null,
) {
  return (items ?? []).filter(
    (i) =>
      i.kind === kind &&
      (i.active || i.id === keepId) &&
      (kind !== "breed" || !species || !i.species || i.species === species),
  );
}
