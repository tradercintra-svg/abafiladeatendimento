
CREATE TABLE public.catalog_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('breed','coat','size','origin','referral')),
  name text NOT NULL CHECK (name = btrim(name) AND char_length(name) BETWEEN 1 AND 80),
  species text NULL CHECK (species IN ('cao','gato')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (species IS NULL OR kind = 'breed')
);
CREATE UNIQUE INDEX catalog_items_uniq ON public.catalog_items (kind, lower(name), coalesce(species,''));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.catalog_items TO authenticated;
GRANT ALL ON public.catalog_items TO service_role;
ALTER TABLE public.catalog_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "catalog read" ON public.catalog_items FOR SELECT TO authenticated USING (true);
CREATE POLICY "catalog insert" ON public.catalog_items FOR INSERT TO authenticated WITH CHECK (public.is_staff_or_admin(auth.uid()));
CREATE POLICY "catalog update" ON public.catalog_items FOR UPDATE TO authenticated USING (public.is_staff_or_admin(auth.uid())) WITH CHECK (public.is_staff_or_admin(auth.uid()));
CREATE POLICY "catalog delete" ON public.catalog_items FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));

INSERT INTO public.catalog_items (kind, name, species) VALUES
 ('size','Mini',NULL),('size','Pequeno',NULL),('size','Médio',NULL),('size','Grande',NULL),('size','Gigante',NULL),
 ('coat','Curta',NULL),('coat','Média',NULL),('coat','Longa',NULL),('coat','Sem pelo',NULL),
 ('origin','Adotado',NULL),('origin','Resgatado',NULL),('origin','Comprado',NULL),('origin','Nascido em casa',NULL),
 ('referral','Indicação',NULL),('referral','Instagram',NULL),('referral','Facebook',NULL),('referral','Google',NULL),('referral','Passou em frente',NULL),('referral','Outro',NULL),
 ('breed','SRD','cao'),('breed','SRD','gato');

-- tutors
ALTER TABLE public.tutors
  ADD COLUMN birth_date date NULL,
  ADD COLUMN rg text NULL,
  ADD COLUMN referral_id uuid NULL REFERENCES public.catalog_items(id) ON DELETE SET NULL,
  ADD COLUMN notes text NULL CHECK (notes IS NULL OR char_length(notes) <= 1000),
  ADD COLUMN tags text[] NOT NULL DEFAULT '{}',
  ADD COLUMN active boolean NOT NULL DEFAULT true;

-- animals
ALTER TABLE public.animals
  ADD COLUMN active boolean NOT NULL DEFAULT true,
  ADD COLUMN photo_path text NULL,
  ADD COLUMN birth_date date NULL,
  ADD COLUMN weight_kg numeric(6,2) NULL CHECK (weight_kg IS NULL OR (weight_kg >= 0 AND weight_kg <= 200)),
  ADD COLUMN sex text NULL CHECK (sex IN ('macho','femea')),
  ADD COLUMN neutered boolean NULL,
  ADD COLUMN breed_id uuid NULL REFERENCES public.catalog_items(id) ON DELETE SET NULL,
  ADD COLUMN coat_id uuid NULL REFERENCES public.catalog_items(id) ON DELETE SET NULL,
  ADD COLUMN size_id uuid NULL REFERENCES public.catalog_items(id) ON DELETE SET NULL,
  ADD COLUMN origin_id uuid NULL REFERENCES public.catalog_items(id) ON DELETE SET NULL,
  ADD COLUMN microchip text NULL CHECK (microchip IS NULL OR char_length(microchip) <= 40),
  ADD COLUMN animal_rg text NULL CHECK (animal_rg IS NULL OR char_length(animal_rg) <= 40),
  ADD COLUMN has_pedigree boolean NULL,
  ADD COLUMN pedigree_number text NULL CHECK (pedigree_number IS NULL OR char_length(pedigree_number) <= 40),
  ADD COLUMN notes text NULL CHECK (notes IS NULL OR char_length(notes) <= 1000),
  ADD COLUMN tags text[] NOT NULL DEFAULT '{}';

CREATE INDEX ON public.tutors(referral_id);
CREATE INDEX ON public.animals(breed_id);
CREATE INDEX ON public.animals(coat_id);
CREATE INDEX ON public.animals(size_id);
CREATE INDEX ON public.animals(origin_id);

-- helper: privileged caller?
CREATE OR REPLACE FUNCTION public.is_privileged_caller()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  select auth.uid() is null
      or coalesce(auth.role(),'') = 'service_role'
      or public.is_staff_or_admin(auth.uid())
$$;

-- tutors protection (insert + update)
CREATE OR REPLACE FUNCTION public.protect_tutor_identity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  if new.birth_date is not null and new.birth_date > current_date then
    raise exception 'A data de nascimento não pode ser no futuro.';
  end if;
  if new.referral_id is not null and not exists
     (select 1 from public.catalog_items where id = new.referral_id and kind = 'referral') then
    raise exception 'Opção de "como conheceu" inválida.';
  end if;
  if public.is_privileged_caller() then return new; end if;
  if tg_op = 'INSERT' then
    new.active := true; new.tags := '{}';
  else
    if new.cpf is distinct from old.cpf or new.user_id is distinct from old.user_id then
      raise exception 'Você não pode alterar o CPF nem a conta vinculada. Procure a equipe da ABA.';
    end if;
    if new.active is distinct from old.active or new.tags is distinct from old.tags then
      raise exception 'Somente a equipe da ABA pode alterar a situação e as etiquetas do cadastro.';
    end if;
  end if;
  return new;
end $$;
DROP TRIGGER IF EXISTS tutors_protect_identity ON public.tutors;
CREATE TRIGGER tutors_protect_identity BEFORE INSERT OR UPDATE ON public.tutors
  FOR EACH ROW EXECUTE FUNCTION public.protect_tutor_identity();

-- animals protection + catalog kind validation
CREATE OR REPLACE FUNCTION public.protect_animal_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  if new.birth_date is not null and new.birth_date > current_date then
    raise exception 'A data de nascimento não pode ser no futuro.';
  end if;
  if new.breed_id is not null and not exists (select 1 from public.catalog_items where id = new.breed_id and kind = 'breed') then
    raise exception 'Raça inválida.'; end if;
  if new.coat_id is not null and not exists (select 1 from public.catalog_items where id = new.coat_id and kind = 'coat') then
    raise exception 'Pelagem inválida.'; end if;
  if new.size_id is not null and not exists (select 1 from public.catalog_items where id = new.size_id and kind = 'size') then
    raise exception 'Porte inválido.'; end if;
  if new.origin_id is not null and not exists (select 1 from public.catalog_items where id = new.origin_id and kind = 'origin') then
    raise exception 'Origem inválida.'; end if;
  if public.is_privileged_caller() then return new; end if;
  if tg_op = 'INSERT' then
    new.active := true; new.tags := '{}';
  elsif new.active is distinct from old.active or new.tags is distinct from old.tags then
    raise exception 'Somente a equipe da ABA pode alterar a situação e as etiquetas do animal.';
  end if;
  return new;
end $$;
CREATE TRIGGER animals_protect_fields BEFORE INSERT OR UPDATE ON public.animals
  FOR EACH ROW EXECUTE FUNCTION public.protect_animal_fields();

-- tutor_contacts
CREATE TABLE public.tutor_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id uuid NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'whatsapp' CHECK (type IN ('whatsapp','celular','telefone','email','outro')),
  value text NOT NULL CHECK (char_length(value) BETWEEN 1 AND 120),
  notes text NULL,
  notify boolean NOT NULL DEFAULT false,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.tutor_contacts(tutor_id);
CREATE UNIQUE INDEX tutor_contacts_one_primary ON public.tutor_contacts(tutor_id) WHERE is_primary;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tutor_contacts TO authenticated;
GRANT ALL ON public.tutor_contacts TO service_role;
ALTER TABLE public.tutor_contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "contacts read" ON public.tutor_contacts FOR SELECT TO authenticated USING (public.owns_tutor(tutor_id) OR public.is_staff_or_admin(auth.uid()));
CREATE POLICY "contacts insert" ON public.tutor_contacts FOR INSERT TO authenticated WITH CHECK (public.owns_tutor(tutor_id) OR public.is_staff_or_admin(auth.uid()));
CREATE POLICY "contacts update" ON public.tutor_contacts FOR UPDATE TO authenticated USING (public.owns_tutor(tutor_id) OR public.is_staff_or_admin(auth.uid())) WITH CHECK (public.owns_tutor(tutor_id) OR public.is_staff_or_admin(auth.uid()));
CREATE POLICY "contacts delete" ON public.tutor_contacts FOR DELETE TO authenticated USING (public.owns_tutor(tutor_id) OR public.is_staff_or_admin(auth.uid()));

-- storage animal-photos
CREATE POLICY "animal photos read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'animal-photos' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_staff_or_admin(auth.uid())));
CREATE POLICY "animal photos insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'animal-photos' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_staff_or_admin(auth.uid())));
CREATE POLICY "animal photos update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'animal-photos' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_staff_or_admin(auth.uid())))
  WITH CHECK (bucket_id = 'animal-photos' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_staff_or_admin(auth.uid())));
CREATE POLICY "animal photos delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'animal-photos' AND public.has_role(auth.uid(),'admin'));

-- create_ticket with active check
CREATE OR REPLACE FUNCTION public.create_ticket(p_animal_id uuid, p_service text)
 RETURNS TABLE(id uuid, code text, status text)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare t public.tutors; a public.animals; v_code text; v_id uuid; v_status text;
begin
  if auth.uid() is null then raise exception 'Faça login para retirar uma senha.'; end if;
  select * into t from public.tutors where user_id = auth.uid();
  if t.id is null then raise exception 'Complete seu cadastro antes de retirar uma senha.'; end if;
  if not t.active then raise exception 'Cadastro inativo. Procure a equipe da ABA.'; end if;
  if coalesce(trim(t.name),'') = '' or coalesce(trim(t.phone),'') = '' or coalesce(trim(t.cep),'') = ''
     or coalesce(trim(t.street),'') = '' or coalesce(trim(t.number),'') = ''
     or coalesce(trim(t.neighborhood),'') = '' or coalesce(trim(t.doc_path),'') = '' then
    raise exception 'Seu cadastro está incompleto. Preencha todos os dados e envie o documento com foto.';
  end if;
  if p_service not in ('consulta','castracao','vacinacao','retorno') then raise exception 'Serviço inválido.'; end if;
  select * into a from public.animals where animals.id = p_animal_id and tutor_id = t.id;
  if a.id is null then raise exception 'Animal não encontrado no seu cadastro.'; end if;
  if not a.active then raise exception 'Cadastro inativo. Procure a equipe da ABA.'; end if;
  perform pg_advisory_xact_lock(hashtext('tutor-ticket-' || t.id::text));
  if exists (select 1 from public.tickets k where k.tutor_id = t.id and k.status in ('waiting','called')) then
    raise exception 'Você já tem uma senha ativa. Cancele-a ou aguarde o atendimento.';
  end if;
  v_code := public.next_ticket_code(p_service);
  begin
    insert into public.tickets (code, service, tutor_name, cpf, phone, cep, street, number, neighborhood,
      animal_name, species, doc_path, tutor_id, animal_id)
    values (v_code, p_service, t.name,
      substr(t.cpf,1,3)||'.'||substr(t.cpf,4,3)||'.'||substr(t.cpf,7,3)||'-'||substr(t.cpf,10,2),
      t.phone, t.cep, t.street, t.number, t.neighborhood, a.name, a.species, t.doc_path, t.id, a.id)
    returning tickets.id, tickets.status into v_id, v_status;
  exception when unique_violation then
    raise exception 'Você já tem uma senha ativa. Cancele-a ou aguarde o atendimento.';
  end;
  return query select v_id, v_code, v_status;
end $function$;
