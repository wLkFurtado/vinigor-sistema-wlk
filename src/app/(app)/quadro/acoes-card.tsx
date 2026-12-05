"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dataBR, dataHoraBR, hojeSP, qtd } from "@/lib/format";
import type { CardPedido } from "@/lib/types";
import { listarPedidosDoCliente, salvarRecorrencia } from "./_actions";

export function HistoricoCliente({ card }: { card: CardPedido }) {
  const [resultado, setResultado] =
    useState<Awaited<ReturnType<typeof listarPedidosDoCliente>>>();
  const [carregando, iniciar] = useTransition();

  return (
    <Dialog onOpenChange={(aberto) => {
      if (aberto) iniciar(async () => {
        setResultado(await listarPedidosDoCliente(card.cliente_id));
      });
    }}>
      <DialogTrigger render={<Button size="xs" variant="outline" />}>
        Pedidos do cliente
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogTitle>Pedidos do cliente</DialogTitle>
        <DialogDescription>{card.cliente_nome}</DialogDescription>
        <div className="max-h-[65dvh] overflow-y-auto">
          {carregando || !resultado ? (
            <p role="status">Carregando pedidos…</p>
          ) : resultado.erro ? (
            <p role="alert">{resultado.erro}</p>
          ) : resultado.pedidos?.length ? (
            <ul className="grid gap-3">
              {resultado.pedidos.map((pedido) => (
                <li key={pedido.id} className="rounded-md border p-3">
                  <p className="font-semibold">{pedido.numero}</p>
                  <p className="text-xs text-muted-foreground">{dataHoraBR(pedido.created_at)}</p>
                  <ul className="mt-2 list-disc pl-5">
                    {pedido.pedido_itens.map((item) => (
                      <li key={item.id}>{item.descricao} · Qtd. {qtd(item.quantidade)}</li>
                    ))}
                  </ul>
                  {!pedido.pedido_itens.length && <p className="mt-2">Sem itens.</p>}
                </li>
              ))}
            </ul>
          ) : <p>Nenhum pedido encontrado.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function PedidoRecorrente({ card }: { card: CardPedido }) {
  const [aberto, setAberto] = useState(false);
  const [intervalo, setIntervalo] = useState("");
  const [erro, setErro] = useState<string>();
  const [salvando, iniciar] = useTransition();
  const recorrencia = card.recorrencia;
  const vencido = recorrencia && recorrencia.lembrar_em <= hojeSP();

  function salvar(dias: number | null) {
    iniciar(async () => {
      const resultado = await salvarRecorrencia(card.id, dias);
      if (resultado.erro) setErro(resultado.erro);
      else setAberto(false);
    });
  }

  return (
    <Dialog open={aberto} onOpenChange={(proximo) => {
      if (proximo) {
        setErro(undefined);
        setIntervalo(recorrencia ? String(recorrencia.intervalo_dias) : "");
      }
      setAberto(proximo);
    }}>
      <DialogTrigger render={<Button size="xs" variant={vencido ? "default" : "outline"} />}>
        Pedido recorrente
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Pedido recorrente</DialogTitle>
        <DialogDescription>{card.cliente_nome} · {card.numero}</DialogDescription>
        {recorrencia && <p>Lembrete no quadro em {dataBR(recorrencia.lembrar_em)}.</p>}
        <form className="grid gap-3" onSubmit={(evento) => {
          evento.preventDefault();
          salvar(Number(intervalo));
        }}>
          <Label className="grid gap-2">
            Intervalo do lembrete em dias
            <Input type="number" min={1} max={36500} required value={intervalo}
              onChange={(evento) => setIntervalo(evento.target.value)} />
          </Label>
          {erro && <p role="alert" className="text-destructive">{erro}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={salvando}>
              {vencido ? "Agendar próximo lembrete" : "Salvar lembrete"}
            </Button>
            {recorrencia && (
              <Button type="button" variant="outline" disabled={salvando} onClick={() => salvar(null)}>
                Desativar lembrete
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
