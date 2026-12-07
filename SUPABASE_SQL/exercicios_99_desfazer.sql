-- Desfaz o módulo de exercícios: apaga SOMENTE o que 01_exercicios_criar.sql criou.
-- ATENÇÃO: apaga também os programas e registros de exercícios dos pacientes.
begin;
drop function if exists public.kinesys_exercicios_mensagem(text, text);
drop function if exists public.kinesys_exercicios_conversa(text);
drop table if exists public.exercicios_mensagens;
drop function if exists public.kinesys_exercicios_sessao(text, int, jsonb, text);
drop function if exists public.kinesys_exercicios_publico(text, text);
drop function if exists public.kinesys_exercicios_clinica();
drop table if exists public.exercicios_execucoes;
drop table if exists public.exercicios_retornos;
drop table if exists public.exercicios_programa_itens;
drop table if exists public.exercicios_programas;
drop table if exists public.exercicios_biblioteca;
drop function if exists public.kinesys_exercicios_pode();
commit;
