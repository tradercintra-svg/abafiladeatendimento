REVOKE EXECUTE ON FUNCTION public.claim_first_admin() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_first_admin() TO service_role;
DROP POLICY IF EXISTS "catalog read" ON public.catalog_items;
CREATE POLICY "catalog read" ON public.catalog_items FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "auth read settings" ON public.settings;
CREATE POLICY "auth read settings" ON public.settings FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);