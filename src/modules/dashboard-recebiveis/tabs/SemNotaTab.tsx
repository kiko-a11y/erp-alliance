import { Link } from 'react-router-dom'
import { formatBRL } from '@/lib/formatters'
import { Badge } from '@/components/ui/badge'
import { Loader2, FileX } from 'lucide-react'
import { useSemNotaFiscal } from '../useDashboardRecebiveis'
import { STATUS_CR_LABELS, STATUS_CR_VARIANT } from '@/modules/contas-a-receber/useContasReceber'

export default function SemNotaTab() {
  const { data, isLoading, isError } = useSemNotaFiscal()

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
        Todos os recebiveis possuem nota fiscal.
      </div>
    )
  }

  const totalSemNF = data.reduce((acc, r) => acc + (r.valor - r.valor_recebido), 0)
  const hoje = new Date().toISOString().split('T')[0]

  return (
    <div className="space-y-4">
      {/* Alerta */}
      <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-4 py-2 text-sm">
        <FileX className="h-4 w-4 text-amber-500" />
        <span className="font-medium text-amber-700">
          {data.length} recebivel(is) sem nota fiscal
        </span>
        <span className="text-amber-500">| Total: {formatBRL(totalSemNF)}</span>
      </div>

      {/* Tabela */}
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-slate-500">
              <th className="pb-2 pr-4 font-medium">Cliente</th>
              <th className="pb-2 pr-4 font-medium">Descricao</th>
              <th className="pb-2 pr-4 font-medium">Projeto</th>
              <th className="pb-2 pr-4 font-medium text-right">Valor</th>
              <th className="pb-2 pr-4 font-medium">Vencimento</th>
              <th className="pb-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.map((r) => {
              const saldo = r.valor - r.valor_recebido
              const vencido = r.data_prevista < hoje

              return (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-4 font-medium text-slate-700">
                    <Link to={`/contas-a-receber/${r.id}`} className="hover:text-blue-600 hover:underline">
                      {r.cliente_nome}
                    </Link>
                  </td>
                  <td className="py-2.5 pr-4 text-slate-600 max-w-[200px] truncate">
                    {r.descricao}
                    {r.parcela_numero && r.parcela_total && (
                      <span className="ml-1 text-[10px] text-slate-400">
                        ({r.parcela_numero}/{r.parcela_total})
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-500">{r.projeto_nome}</td>
                  <td className="py-2.5 pr-4 text-right font-medium text-slate-700">{formatBRL(saldo)}</td>
                  <td className="py-2.5 pr-4">
                    <span className={vencido ? 'text-red-500 font-medium' : 'text-slate-500'}>
                      {new Date(r.data_prevista + 'T00:00:00').toLocaleDateString('pt-BR')}
                      {vencido && ' (vencido)'}
                    </span>
                  </td>
                  <td className="py-2.5">
                    <Badge variant={STATUS_CR_VARIANT[r.status] || 'default'}>
                      {STATUS_CR_LABELS[r.status] || r.status}
                    </Badge>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
