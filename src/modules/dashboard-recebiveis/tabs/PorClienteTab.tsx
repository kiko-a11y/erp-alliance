import { formatBRL } from '@/lib/formatters'
import { Badge } from '@/components/ui/badge'
import { Loader2, Users } from 'lucide-react'
import { useResumoPorCliente } from '../useDashboardRecebiveis'

export default function PorClienteTab() {
  const { data, isLoading, isError } = useResumoPorCliente()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="py-12 text-center text-sm text-slate-400">
        Erro ao carregar dados.
      </div>
    )
  }

  if (!data || data.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-slate-400">
        Nenhum dado encontrado.
      </div>
    )
  }

  const totalGeral = data.reduce((acc, c) => acc + c.total, 0)

  return (
    <div className="space-y-4">
      {/* Resumo */}
      <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-4 py-2 text-sm">
        <Users className="h-4 w-4 text-slate-500" />
        <span className="font-medium text-slate-700">{data.length} clientes</span>
        <span className="text-slate-400">|</span>
        <span className="text-slate-600">Total: {formatBRL(totalGeral)}</span>
      </div>

      {/* Cards por cliente */}
      <div className="space-y-3">
        {data.map((c) => {
          const percentRecebido = c.total > 0 ? Math.round((c.recebido / c.total) * 100) : 0
          const saldoAberto = c.total - c.recebido

          return (
            <div key={c.cliente_id} className="rounded-lg border bg-white p-4 hover:shadow-sm transition-shadow">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium text-slate-800 truncate">{c.cliente_nome}</h3>
                    {c.count_inadimplente > 0 && (
                      <Badge variant="destructive" className="text-[10px]">
                        {c.count_inadimplente} inadimplente{c.count_inadimplente > 1 ? 's' : ''}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">{c.count} recebivel(is)</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold text-slate-700">{formatBRL(c.total)}</p>
                  <p className="text-[10px] text-slate-400">total</p>
                </div>
              </div>

              {/* Barra de progresso */}
              <div className="mt-3">
                <div className="flex items-center justify-between text-[10px] mb-1">
                  <span className="text-emerald-600">Recebido: {formatBRL(c.recebido)} ({percentRecebido}%)</span>
                  <span className="text-slate-500">Em aberto: {formatBRL(saldoAberto)}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${percentRecebido}%` }}
                  />
                </div>
              </div>

              {/* Inadimplente */}
              {c.inadimplente > 0 && (
                <div className="mt-2 flex items-center gap-1 text-[10px] text-red-500">
                  <span className="font-medium">Inadimplente: {formatBRL(c.inadimplente)}</span>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
