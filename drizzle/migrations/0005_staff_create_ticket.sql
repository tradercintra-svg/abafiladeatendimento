CREATE OR REPLACE FUNCTION public.staff_create_ticket(p_tutor_id uuid, p_animal_id uuid, p_service text)
 RETURNS TABLE(id uuid, code text, status text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t public.tutors; a public.animals; v_code text; v_id uuid; v_status text; v_active text;
begin
  if auth.uid() is null or not public.is_staff_or_admin(auth.uid()) then raise exception 'Sem permissão.'; end if;
  select * into t from public.tutors where tutors.id = p_tutor_id;
  if t.id is null then raise exception 'Tutor não encontrado.'; end if;
  if not t.active then raise exception 'Cadastro inativo. Procure a equipe da ABA.'; end if;
  if coalesce(trim(t.name),'') = '' or coalesce(trim(t.cpf),'') = '' or coalesce(trim(t.phone),'') = '' or coalesce(trim(t.cep),'') = ''
     or coalesce(trim(t.street),'') = '' or coalesce(trim(t.number),'') = '' or coalesce(trim(t.neighborhood),'') = '' then
    raise exception 'O cadastro do tutor está incompleto. Preencha nome, CPF, telefone, CEP, rua, número e bairro.';
  end if;
  if p_service not in ('consulta','castracao','vacinacao','retorno') then raise exception 'Serviço inválido.'; end if;
  select * into a from public.animals where animals.id = p_animal_id and animals.tutor_id = t.id;
  if a.id is null then raise exception 'Animal não encontrado para este tutor.'; end if;
  if not a.active then raise exception 'Cadastro inativo. Procure a equipe da ABA.'; end if;
  perform pg_advisory_xact_lock(hashtext('tutor-ticket-' || t.id::text));
  select k.code into v_active from public.tickets k where k.tutor_id = t.id and k.status in ('waiting','called') limit 1;
  if v_active is not null then raise exception 'Este tutor já tem uma senha ativa: %.', v_active; end if;
  v_code := public.next_ticket_code(p_service);
  begin
    insert into public.tickets (code, service, tutor_name, cpf, phone, cep, street, number, neighborhood,
      animal_name, species, doc_path, tutor_id, animal_id)
    values (v_code, p_service, t.name,
      substr(t.cpf,1,3)||'.'||substr(t.cpf,4,3)||'.'||substr(t.cpf,7,3)||'-'||substr(t.cpf,10,2),
      t.phone, t.cep, t.street, t.number, t.neighborhood, a.name, a.species, t.doc_path, t.id, a.id)
    returning tickets.id, tickets.status into v_id, v_status;
  exception when unique_violation then
    raise exception 'Este tutor já tem uma senha ativa.';
  end;
  return query select v_id, v_code, v_status;
end $function$;

REVOKE EXECUTE ON FUNCTION public.staff_create_ticket(uuid, uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.staff_create_ticket(uuid, uuid, text) TO authenticated, service_role;