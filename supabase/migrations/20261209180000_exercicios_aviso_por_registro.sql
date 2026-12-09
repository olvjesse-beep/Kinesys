-- Avisos de exercícios em casa: o aviso aparece já no primeiro exercício registrado
-- na sessão ("registrou 1 de 6") e o mesmo aviso é atualizado até "sessão concluída".
-- Antes só havia aviso quando TODOS os exercícios da sessão eram marcados.
-- Uma falha no aviso nunca pode impedir o registro do paciente (bloco de exceção).
begin;

create or replace function public.kinesys_exercicios_avisar_conclusao()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  programa public.exercicios_programas%rowtype; destinatario public.equipe%rowtype;
  paciente_nome text; total integer; feitos integer; concluida boolean; titulo_aviso text; mensagem_aviso text;
begin
  begin
    select p.* into programa from public.exercicios_programas p
      join public.exercicios_programa_itens i on i.programa_id=p.id where i.id=new.item_id;
    if programa.id is null or new.sessao > greatest(coalesce(programa.vezes_dia,1),1) then return new; end if;

    select count(*) into total from public.exercicios_programa_itens i where i.programa_id=programa.id;
    select count(distinct e.item_id) into feitos from public.exercicios_execucoes e
      join public.exercicios_programa_itens i on i.id=e.item_id
     where i.programa_id=programa.id and e.dia=new.dia and e.sessao=new.sessao;
    if total=0 or feitos=0 then return new; end if;

    select e.* into destinatario from public.equipe e
      where e.clinica_id=programa.clinica_id and e.ativo
        and (e.id=programa.profissional_responsavel_id or (
          programa.profissional_responsavel_id is null and e.auth_user_id=programa.criado_por
          and (select count(*) from public.equipe x where x.clinica_id=e.clinica_id and x.auth_user_id=e.auth_user_id)=1
        ));
    if destinatario.id is null then return new; end if;
    select p.nome into paciente_nome from public.pacientes p where p.id=programa.paciente_id and p.clinica_id=programa.clinica_id;
    if paciente_nome is null then return new; end if;

    concluida := feitos >= total;
    titulo_aviso := case when concluida then 'Sessão de exercícios concluída' else 'Exercícios registrados' end;
    mensagem_aviso := case when concluida
      then paciente_nome || ' concluiu uma sessão de ' || programa.titulo || ' (' || total || ' de ' || total || ').'
      else paciente_nome || ' registrou ' || feitos || ' de ' || total || ' exercícios de ' || programa.titulo || '.' end;

    insert into public.notificacoes_internas as n (clinica_id,destinatario_profissional_id,destinatario_email,tipo,titulo,mensagem,
        origem_chave,exercicio_programa_id,exercicio_paciente_id)
      values (programa.clinica_id,destinatario.id,null,'exercicio_concluido',titulo_aviso,mensagem_aviso,
        'exercicio_concluido:' || programa.id || ':' || new.dia || ':' || new.sessao,
        programa.id,programa.paciente_id)
      on conflict (origem_chave) do update
        set titulo=excluded.titulo, mensagem=excluded.mensagem,
            -- ao concluir a sessão o aviso volta a aparecer como novo
            lida=case when n.titulo is distinct from excluded.titulo then false else n.lida end,
            lida_em=case when n.titulo is distinct from excluded.titulo then null else n.lida_em end,
            criada_em=case when n.titulo is distinct from excluded.titulo then now() else n.criada_em end;
  exception when others then
    raise warning 'kinesys_exercicios_avisar_conclusao: %', sqlerrm;
  end;
  return new;
end
$$;
revoke all on function public.kinesys_exercicios_avisar_conclusao() from public, anon, authenticated;

commit;
