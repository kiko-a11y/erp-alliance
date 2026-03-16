import { Link } from 'react-router-dom'
import { formatBRL } from '@/lib/formatters'
import { Badge } from '@/components/ui/badge'
import { Loader2, AlertTriangle, FileText, FileX } from 'lucide-react'
import { useInadimplentes } from '../useDashboardRecebiveis'

export default function InadimplentesTab() {
  const { data, isLoading, isError } = useInadimplentes()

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
        Nenhum recebivel inadimplente. Otimo!
      </div>
    )
  }

  // Agrupar por faixa de atraso
  const faixas = {
    ate7: data.filter((r) => r.dias_atraso <= 7),
    ate30: data.filter((r) => r.dias_atraso > 7 && r.dias_atraso <= 30),
    ate90: data.filter((r) => r.dias_atraso > 30 && r.dias_atraso <= 90),
    mais90: data.filter((r) => r.dias_atraso > 90),
  }

  const totalGeral = data.reduce((acc, r) => acc + (r.valor - r.valor_recebido), 0)

  return (
    <div className="space-y-4">
      {/* Resumo por faixa */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border bg-amber-50 p-3">
          <p className="text-[10px] font-medium text-amber-600">Ate 7 dias</p>
          <p className="text-sm font-bold text-amber-700">
            {formatBRL(faixas.ate7.reduce((s, r) => s + r.valor - r.valor_recebido, 0))}
          </p>
          <p className="text-[10px] text-amber-500">{faixas.ate7.length} itens</p>
        </div>
        <div className="rounded-lg border bg-orange-50 p-3">
          <p className="text-[10px] font-medium text-orange-600">8–30 dias</p>
          <p className="text-sm font-bold text-orange-700">
            {formatBRL(faixas.ate30.reduce((s, r) => s + r.valor - r.valor_recebido, 0))}
          </p>
          <p className="text-[10px] text-orange-500">{faixas.ate30.length} itens</p>
        </div>
        <div className="rounded-lg border bg-red-50 p-3">
          <p className="text-[10px] font-medium text-red-600">31–90 dias</p>
          <p className="text-sm font-bold text-red-700">
            {formatBRL(faixas.ate90.reduce((s, r) => s + r.valor - r.valor_recebido, 0))}
          </p>
          <p className="text-[10px] text-red-500">{faixas.ate90.length} itens</p>
        </div>
        <div className="rounded-lg border bg-red-100 p-3">
          <p className="text-[10px] font-medium text-red-700">+90 dias</p>
          <p className="text-sm font-bold text-red-800">
            {formatBRL(faixas.mais90.reduce((s, r) => s + r.valor - r.valor_recebido, 0))}
          </p>
          <p className="text-[10px] text-red-600">{faixas.mais90.length} itens</p>
        </div>
      </div>

      {/* Total */}
      <div className="flex items-center gap-2 rounded-lg bg-red-50 px-4 py-2 text-sm">
        <AlertTriangle className="h-4 w-4 text-red-500" />
        <span className="font-medium text-red-700">Total inadimplente: {formatBRL(totalGeral)}</span>
        <span className="text-red-500">({data.length} itens)</span>
      </div>

      {/* Tabela */}
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-slate-500">
              <th className="pb-2 pr-4 font-medium">Cliente</th>
              <th className="pb-2 pr-4 font-medium">Descricao</th>
              <th className="pb-2 pr-4 font-medium">Projeto</th>
              <th className="pb-2 pr-4 font-medium text-right">Saldo</th>
              <th className="pb-2 pr-4 font-medium">Vencimento</th>
              <th className="pb-2 pr-4 font-medium">Atraso</th>
              <th className="pb-2 font-medium">NF</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.map((r) => {
              const saldo = r.valor - r.valor_recebido
              const corAtraso =
                r.dias_atraso > 90
                  ? 'text-red-700 bg-red-100'
                  : r.dias_atraso > 30
                    ? 'text-red-600 bg-red-50'
                    : r.dias_atraso > 7
                      ? 'text-orange-600 bg-orange-50'
                      : 'text-amber-600 bg-amber-50'

              return (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-4 font-medium text-slate-700">
                    <Link to={`/contas-a-receber/${r.id}`} className="hover:text-blue-600 hover:underline">
                      {r.cliente_nome}
                    </Link>
                  </td>
                  <td className="py-2.5 pr-4 text-slate-600 max-w-[180px] truncate">{r.descricao}</td>
                  <td className="py-2.5 pr-4 text-slate-500">{r.projeto_nome}</td>
                  <td className="py-2.5 pr-4 text-right font-medium text-red-600">{formatBRL(saldo)}</td>
                  <td className="py-2.5 pr-4 text-slate-500">
                    {new Date(r.data_prevista + 'T00:00:00').toLocaleDateString('pt-BR')}
                  </td>
                  <td className="py-2.5 pr-4">
                    <Badge className={corAtraso}>
                      {r.dias_atraso}d
                    </Badge>
                  </td>
                  <td className="py-2.5">
                    {r.nf_emitida ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600">
                        <FileText className="h-3.5 w-3.5" />
                        <span className="text-xs">{r.numero_nf || 'Sim'}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-500">
                        <FileX className="h-3.5 w-3.5" />
                        <span className="text-xs">Sem NF</span>
                      </span>
                    )}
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
