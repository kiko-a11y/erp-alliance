import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatBRL } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useParcelas, type ContaPagarPainel } from './usePainelFinanceiro'
import {
  Search,
  Loader2,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Circle,
  Layers,
  ExternalLink,
} from 'lucide-react'

// ---------- Helpers ----------

function formatDate(d: string | null): string {
  if (!d) return '-'
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}

function getParcelaStatus(cp: ContaPagarPainel): { icon: typeof CheckCircle2; color: string; label: string } {
  const hoje = new Date().toISOString().split('T')[0]

  if (['pago', 'conciliado'].includes(cp.status)) {
    return { icon: CheckCircle2, color: 'text-green-600', label: 'Pago' }
  }
  if (['aprovado_gerente', 'aprovado_diretoria', 'processado'].includes(cp.status)) {
    if (cp.data_pagamento_desejada < hoje) {
      return { icon: AlertTriangle, color: 'text-red-600', label: 'Atrasado' }
    }
    return { icon: Clock, color: 'text-amber-600', label: 'Aprovado' }
  }
  if (cp.status === 'pendente') {
    return { icon: Circle, color: 'text-slate-400', label: 'Pendente' }
  }
  return { icon: Circle, color: 'text-slate-300', label: cp.status }
}

// ---------- Component ----------

export default function ParcelasTab() {
  const navigate = useNavigate()
  const [busca, setBusca] = useState('')
  const [expandido, setExpandido] = useState<number | null>(null)

  const { data: grupos, isLoading } = useParcelas({ busca })

  return (
    <div className="space-y-4">
      {/* Busca */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          placeholder="Buscar por descricao ou fornecedor..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Lista de grupos */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        </div>
      ) : !grupos?.length ? (
        <div className="flex flex-col items-center justify-center py-16 text-center rounded-xl border bg-white">
          <Layers className="mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm text-slate-500">Nenhum pagamento parcelado encontrado</p>
        </div>
      ) : (
        <div className="space-y-3">
          {grupos.map((parcelas, idx) => {
            const primeira = parcelas[0]
            const totalGrupo = parcelas.reduce((s, p) => s + p.valor, 0)
            const totalPago = parcelas.filter((p) => ['pago', 'conciliado'].includes(p.status)).reduce((s, p) => s + p.valor, 0)
            const qtdPagas = parcelas.filter((p) => ['pago', 'conciliado'].includes(p.status)).length
            const progresso = totalGrupo > 0 ? (totalPago / totalGrupo) * 100 : 0
            const isExpanded = expandido === idx

            return (
              <div key={idx} className="rounded-xl border bg-white shadow-sm overflow-hidden">
                {/* Header do grupo */}
                <button
                  onClick={() => setExpandido(isExpanded ? null : idx)}
                  className="w-full flex items-center gap-3 p-4 hover:bg-slate-50 transition-colors text-left"
                >
                  {isExpanded ? (
                    <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-slate-800 truncate">
                        {primeira.fornecedor?.razao_social || '-'}
                      </p>
                      <Badge variant="secondary" className="text-[10px] shrink-0">
                        {parcelas.length} parcelas
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {primeira.descricao} — {primeira.projeto?.nome || primeira.plano_contas_admin?.nome || '-'}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-slate-800">{formatBRL(totalGrupo)}</p>
                    <p className="text-[10px] text-slate-400">
                      {qtdPagas}/{parcelas.length} pagas
                    </p>
                  </div>

                  {/* Barra de progresso */}
                  <div className="w-24 shrink-0">
                    <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all',
                          progresso >= 100 ? 'bg-green-500' : progresso > 0 ? 'bg-blue-500' : 'bg-slate-200'
                        )}
                        style={{ width: `${Math.min(progresso, 100)}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-center text-slate-400 mt-0.5">
                      {Math.round(progresso)}%
                    </p>
                  </div>
                </button>

                {/* Detalhes das parcelas */}
                {isExpanded && (
                  <div className="border-t bg-slate-50/50 px-4 pb-4">
                    <div className="divide-y">
                      {parcelas.map((parcela) => {
                        const status = getParcelaStatus(parcela)
                        const Icon = status.icon

                        return (
                          <div key={parcela.id} className="flex items-center gap-3 py-3">
                            <Icon className={cn('h-5 w-5 shrink-0', status.color)} />

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium text-slate-700">
                                  Parcela {parcela.parcela_numero}/{parcela.parcela_total}
                                </p>
                                <Badge
                                  variant={
                                    status.label === 'Pago' ? 'default' :
                                    status.label === 'Atrasado' ? 'destructive' :
                                    status.label === 'Aprovado' ? 'warning' : 'secondary'
                                  }
                                  className="text-[10px]"
                                >
                                  {status.label}
                                </Badge>
                              </div>
                              <p className="text-xs text-slate-500">
                                Pgto: {formatDate(parcela.data_pagamento_desejada)}
                                {parcela.data_pagamento_real && (
                                  <> — Pago em: {formatDate(parcela.data_pagamento_real)}</>
                                )}
                              </p>
                            </div>

                            <p className={cn(
                              'text-sm font-semibold shrink-0',
                              ['pago', 'conciliado'].includes(parcela.status) ? 'text-green-600' : 'text-slate-800'
                            )}>
                              {formatBRL(parcela.valor)}
                            </p>

                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => navigate(`/contas-a-pagar/${parcela.id}`)}
                            >
                              <ExternalLink className="h-3 w-3" />
                            </Button>
                          </div>
                        )
                      })}
                    </div>

                    {/* Resumo do grupo */}
                    <div className="mt-2 flex justify-between rounded-lg bg-white border p-3 text-xs">
                      <span className="text-slate-500">
                        Total pago: <span className="font-bold text-green-600">{formatBRL(totalPago)}</span>
                      </span>
                      <span className="text-slate-500">
                        Restante: <span className="font-bold text-slate-800">{formatBRL(totalGrupo - totalPago)}</span>
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
