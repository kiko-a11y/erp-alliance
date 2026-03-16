import { AlertTriangle, Loader2 } from 'lucide-react'
import { formatBRL, formatDate } from '@/lib/formatters'
import type { InadimplenteItem } from '../useDashboard'

interface Props {
  data: InadimplenteItem[] | undefined
  isLoading: boolean
}

export default function Inadimplentes({ data, isLoading }: Props) {
  return (
    <div className="rounded-lg border bg-white">
      <div className="border-b px-4 py-3">
        <h3 className="text-sm font-semibold text-slate-700">Contas a Receber Vencidas</h3>
      </div>

      {isLoading ? (
        <div className="flex h-48 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-slate-300" />
        </div>
      ) : !data || data.length === 0 ? (
        <div className="flex h-48 flex-col items-center justify-center">
          <AlertTriangle className="mb-2 h-8 w-8 text-slate-200" />
          <p className="text-sm text-slate-400">Nenhuma conta vencida.</p>
        </div>
      ) : (
        <div className="divide-y">
          {data.map((item) => {
            const saldo = item.valor - item.valorRecebido

            return (
              <div key={item.id} className="flex items-center justify-between px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800">
                    {item.cliente}
                    {item.projeto && (
                      <span className="ml-1 text-xs text-slate-400">• {item.projeto}</span>
                    )}
                  </p>
                  <p className="truncate text-xs text-slate-400">{item.descricao}</p>
                </div>
                <div className="ml-3 text-right">
                  <p className="text-sm font-semibold text-amber-600">{formatBRL(saldo)}</p>
                  <p className="text-xs text-red-500">
                    {item.diasAtraso}d atraso • {formatDate(item.dataPrevista)}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
