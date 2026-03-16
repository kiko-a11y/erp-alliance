import { useNavigate } from 'react-router-dom'
import { Loader2, FileText } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { formatBRL } from '@/lib/formatters'
import { STATUS_LABELS, STATUS_COLORS } from '@/modules/contas-a-pagar/useContasPagar'
import type { MinhaContaPagarRow } from '../useMeuPainel'

interface Props {
  data: MinhaContaPagarRow[] | undefined
  isLoading: boolean
  isError?: boolean
  mesAno: string
  onMesAnoChange: (mes: string) => void
}

function formatDate(d: string | null): string {
  if (!d) return '—'
  return new Date(d + 'T00:00:00').toLocaleDateString('pt-BR')
}

export default function MinhasContasSection({ data, isLoading, isError, mesAno, onMesAnoChange }: Props) {
  const navigate = useNavigate()

  return (
    <div className="rounded-lg border bg-white p-4">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-700">Minhas Programacoes</h3>
        </div>
        <input
          type="month"
          value={mesAno}
          onChange={(e) => onMesAnoChange(e.target.value)}
          className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400"
        />
      </div>

      {isLoading ? (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-slate-300" />
        </div>
      ) : isError ? (
        <div className="flex h-40 items-center justify-center">
          <p className="text-sm text-slate-400">Erro ao carregar programacoes.</p>
        </div>
      ) : !data || data.length === 0 ? (
        <div className="flex h-40 items-center justify-center">
          <p className="text-sm text-slate-400">Nenhuma programacao neste mes.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs font-medium text-slate-500">
                <th className="pb-2 pr-3">Projeto</th>
                <th className="pb-2 pr-3">Fornecedor</th>
                <th className="pb-2 pr-3">Descricao</th>
                <th className="pb-2 pr-3 text-right">Valor</th>
                <th className="pb-2 pr-3">Data</th>
                <th className="pb-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => {
                const isDevolvido = r.status === 'devolvido' || r.status === 'rejeitado'
                return (
                <tr
                  key={r.id}
                  className={`border-b border-slate-50 hover:bg-slate-50 cursor-pointer transition-colors ${
                    isDevolvido ? 'bg-red-50/60 border-l-3 border-l-red-400' : ''
                  }`}
                  onClick={() => navigate(`/contas-a-pagar/${r.id}`)}
                >
                  <td className="py-2 pr-3 text-slate-700">{r.projeto_nome}</td>
                  <td className="py-2 pr-3 text-slate-600">{r.fornecedor_nome}</td>
                  <td className="py-2 pr-3 text-slate-600 max-w-[200px] truncate">{r.descricao || '—'}</td>
                  <td className="py-2 pr-3 text-right font-mono text-slate-700">{formatBRL(r.valor)}</td>
                  <td className="py-2 pr-3 text-slate-500">{formatDate(r.data_pagamento_desejada)}</td>
                  <td className="py-2">
                    <Badge variant={(STATUS_COLORS[r.status] || 'secondary') as 'warning' | 'info' | 'success' | 'secondary' | 'destructive'}>
                      {STATUS_LABELS[r.status] || r.status}
                    </Badge>
                    {isDevolvido && (
                      <p className="text-[10px] font-semibold text-red-600 mt-0.5">
                        {r.status === 'devolvido' ? 'Devolvido — verifique' : 'Rejeitado — verifique'}
                      </p>
                    )}
                  </td>
                </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
