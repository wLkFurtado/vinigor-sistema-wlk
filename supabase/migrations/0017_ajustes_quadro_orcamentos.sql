-- Lembretes vinculados ao cliente pelo pedido de origem.
create table public.pedido_recorrencias (
  pedido_id uuid primary key references public.pedidos(id),
  intervalo_dias integer not null check (intervalo_dias > 0),
  lembrar_em date not null
);

alter table public.pedido_recorrencias enable row level security;
revoke all on public.pedido_recorrencias from public, anon, authenticated;
grant select, insert, update, delete on public.pedido_recorrencias to authenticated;
create policy pedido_recorrencias_equipe on public.pedido_recorrencias
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- Recupera só datas com evidência de entrada na coluna final.
update public.pedidos p
set concluido_em = (
  select max(e.created_at) from public.pedido_eventos e
  where e.pedido_id = p.id and e.coluna_destino_id = p.coluna_id
    and e.coluna_origem_id is distinct from e.coluna_destino_id
)
from public.colunas c
where c.id = p.coluna_id and c.slug = 'concluido'
  and p.concluido_em is null and p.deleted_at is null
  and exists (
    select 1 from public.pedido_eventos e
    where e.pedido_id = p.id and e.coluna_destino_id = p.coluna_id
      and e.coluna_origem_id is distinct from e.coluna_destino_id
  );

-- Adições e movimentos de itens da mesma proposta usam a mesma trava.
create function public.fn_ordenar_novo_item_orcamento()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.ordem is not null then return new; end if;
  perform 1 from public.orcamentos where id = new.orcamento_id for update;
  select coalesce(max(i.ordem), 0) + 1 into new.ordem
  from public.orcamento_itens i where i.orcamento_id = new.orcamento_id;
  return new;
end
$$;

create trigger tg_orcamento_item_ordem
  before insert on public.orcamento_itens
  for each row execute function public.fn_ordenar_novo_item_orcamento();

create function public.mover_item_orcamento(p_orcamento_id uuid, p_item_id uuid, p_direcao integer)
returns void language plpgsql set search_path = '' as $$
declare
  v_ids uuid[];
  v_de integer;
  v_para integer;
begin
  if not public.is_staff() or p_direcao is null or p_direcao not in (-1, 1) then
    raise exception 'Movimento inválido ou sem permissão.';
  end if;

  perform 1 from public.orcamentos
    where id = p_orcamento_id and status <> 'aprovado' and deleted_at is null
    for update;
  if not found then raise exception 'Orçamento indisponível para edição.'; end if;

  select array_agg(i.id order by i.ordem, i.id) into v_ids
    from public.orcamento_itens i where i.orcamento_id = p_orcamento_id;
  v_de := array_position(v_ids, p_item_id);
  if v_de is null then raise exception 'Item não encontrado.'; end if;
  v_para := v_de + p_direcao;
  if v_para < 1 or v_para > cardinality(v_ids) then return; end if;

  v_ids[v_de] := v_ids[v_para];
  v_ids[v_para] := p_item_id;

  update public.orcamento_itens i set ordem = o.posicao::integer
  from unnest(v_ids) with ordinality as o(id, posicao)
  where i.id = o.id and i.ordem is distinct from o.posicao;
end
$$;

revoke execute on function public.fn_ordenar_novo_item_orcamento() from public, anon, authenticated;
revoke execute on function public.mover_item_orcamento(uuid, uuid, integer) from public, anon;
grant execute on function public.mover_item_orcamento(uuid, uuid, integer) to authenticated;

insert into public.configuracoes (chave, valor, descricao) values
  ('grafica_telefone', '', 'Telefone oficial no orçamento'),
  ('grafica_endereco', '', 'Endereço oficial no orçamento'),
  ('grafica_instagram', '', 'Instagram oficial no orçamento')
on conflict (chave) do nothing;

alter table public.pagamentos
  drop constraint pagamentos_forma_check,
  add constraint pagamentos_forma_check check
    (forma in ('dinheiro','pix','debito','credito','boleto','transferencia','link_pagamento'));

alter table public.contas_pagar
  drop constraint contas_pagar_forma_check,
  add constraint contas_pagar_forma_check check
    (forma in ('dinheiro','pix','debito','credito','boleto','transferencia','link_pagamento'));
