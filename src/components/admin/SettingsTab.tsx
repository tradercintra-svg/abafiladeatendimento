import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Settings } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { SERVICES, type Service } from "@/lib/queue";

export function SettingsTab() {
  const qc = useQueryClient();
  const settings = useQuery({
    queryKey: ["settings"],
    queryFn: async () =>
      (await supabase.from("settings").select("avg_minutes").eq("id", 1).single()).data,
  });
  const current = settings.data?.avg_minutes ?? 15;
  const [v, setV] = useState(String(current));
  useEffect(() => setV(String(current)), [current]);

  async function save() {
    const n = Number(v);
    if (!Number.isInteger(n) || n < 1 || n > 180) {
      toast.error("Informe entre 1 e 180 minutos");
      return;
    }
    const { error } = await supabase.from("settings").update({ avg_minutes: n }).eq("id", 1);
    if (error) {
      toast.error("Não foi possível salvar");
      return;
    }
    toast.success("Tempo médio atualizado");
    qc.invalidateQueries({ queryKey: ["settings"] });
  }

  return (
    <div className="grid gap-5">
      <section className="rounded-3xl border bg-card p-4 shadow-soft sm:p-6">
        <h2 className="mb-3 flex items-center gap-2 font-display text-xl text-primary">
          <Settings className="size-5" /> Tempo de atendimento
        </h2>
        <Label htmlFor="avg">Tempo médio estimado por atendimento (minutos)</Label>
        <div className="mt-1.5 flex gap-2">
          <Input
            id="avg"
            type="number"
            min={1}
            max={180}
            value={v}
            onChange={(e) => setV(e.target.value)}
            className="max-w-32"
          />
          <Button onClick={save}>Salvar</Button>
        </div>
      </section>
      <section className="rounded-3xl border bg-card p-4 shadow-soft sm:p-6">
        <h2 className="mb-3 font-display text-xl text-primary">Serviços de atendimento</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(SERVICES) as Service[]).map((s) => (
            <li key={s} className="flex items-center justify-between rounded-xl border p-3 text-sm">
              <span>{SERVICES[s].label}</span>
              <span className="font-display font-bold text-primary">{SERVICES[s].prefix}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">
          A lista de serviços é fixa porque o banco de dados valida estes quatro tipos e as senhas
          usam esses prefixos. Para incluir um novo serviço, é preciso alterar o banco pelo Lovable.
        </p>
      </section>
    </div>
  );
}
