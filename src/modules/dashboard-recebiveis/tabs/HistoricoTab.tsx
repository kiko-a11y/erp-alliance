import { Link } from 'react-router-dom'
import { formatBRL } from '@/lib/formatters'
import { Badge } from '@/components/ui/badge'
import { Loader2, FileText, FileX } from 'lucide-react'
import { useHistoricoRecebimentos } from '../useDashboardRecebiveis'

export default function HistoricoTab() {
  const { data, isLoading, isError } = useHistoricoRecebimentos()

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
        Nenhum recebimento registrado.
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="border-b text-left text-xs text-slate-500">
            <th className="pb-2 pr-4 font-medium">Cliente</th>
            <th className="pb-2 pr-4 font-medium">Descricao</th>
            <th className="pb-2 pr-4 font-medium">Projeto</th>
            <th className="pb-2 pr-4 font-medium text-right">Valor</th>
            <th className="pb-2 pr-4 font-medium text-right">Recebido</th>
            <th className="pb-2 pr-4 font-medium">Data</th>
            <th className="pb-2 pr-4 font-medium">NF</th>
            <th className="pb-2 font-medium">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {data.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50">
              <td className="py-2.5 pr-4 font-medium text-slate-700">
                <Link to={`/contas-a-receber/${r.id}`} className="hover:text-blue-600 hover:underline">
                  {r.cliente_nome}
                </Link>
              </td>
              <td className="py-2.5 pr-4 text-slate-600 max-w-[200px] truncate">{r.descricao}</td>
              <td className="py-2.5 pr-4 text-slate-500">{r.projeto_nome}</td>
              <td className="py-2.5 pr-4 text-right text-slate-600">{formatBRL(r.valor)}</td>
              <td className="py-2.5 pr-4 text-right font-medium text-emerald-600">{formatBRL(r.valor_recebido)}</td>
              <td className="py-2.5 pr-4 text-slate-500">
                {new Date(r.data_prevista + 'T00:00:00').toLocaleDateString('pt-BR')}
              </td>
              <td className="py-2.5 pr-4">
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
              <td className="py-2.5">
                <Badge variant="success">
                  {r.status === 'conciliado' ? 'Conciliado' : 'Recebido'}
                </Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
