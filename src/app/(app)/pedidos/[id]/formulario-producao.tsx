"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Pedido, Profile } from "@/lib/types";
import { atualizarPedido } from "../_actions";

export function FormularioProducao({
  pedido, equipe,
}: {
  pedido: Pick<Pedido, "id" | "prazo_entrega" | "responsavel_id" | "observacoes">;
  equipe: Profile[];
}) {
  const [resultado, setResultado] = useState<Awaited<ReturnType<typeof atualizarPedido>>>();
  const [salvando, iniciar] = useTransition();

  return (
    <form className="grid gap-4" onSubmit={(evento) => {
      evento.preventDefault();
      const dados = new FormData(evento.currentTarget);
      setResultado(undefined);
      iniciar(async () => {
        setResultado(await atualizarPedido(dados));
      });
    }}>
      <input type="hidden" name="id" value={pedido.id} />
      <div className="grid gap-2">
        <Label htmlFor="prazo_entrega">Prazo de entrega</Label>
        <Input id="prazo_entrega" name="prazo_entrega" type="date"
          defaultValue={pedido.prazo_entrega ?? ""} disabled={salvando} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="responsavel_id">Responsável</Label>
        <select id="responsavel_id" name="responsavel_id"
          defaultValue={pedido.responsavel_id ?? ""} disabled={salvando}
          className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <option value="">Sem responsável</option>
          {pedido.responsavel_id && !equipe.some((r) => r.id === pedido.responsavel_id) && (
            <option value={pedido.responsavel_id}>Responsável inativo</option>
          )}
          {equipe.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
        </select>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="observacoes">Observações</Label>
        <Textarea id="observacoes" name="observacoes" rows={3}
          defaultValue={pedido.observacoes ?? ""} disabled={salvando} />
      </div>
      {resultado?.erro && <p role="alert" className="text-sm text-destructive">{resultado.erro}</p>}
      {resultado?.ok && <p role="status" className="text-sm">Pedido salvo.</p>}
      <Button type="submit" variant="outline" disabled={salvando}>
        {salvando ? "Salvando…" : "Salvar"}
      </Button>
    </form>
  );
}
