import { useState } from 'react'
import { Loader2, HandCoins, ArrowDownCircle, CheckCircle2, Clock, ChevronDown, ChevronUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatBRL } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import {
  useCreditosFornecedor,
  useResumoCreditos,
  useCreditoMovimentos,
  type CreditoFornecedor,
} from './useCreditosFornecedor'
import BaixaCreditoDialog from './BaixaCreditoDialog'

// ---------- Status ----------

const STATUS_LABELS: Record<string, string> = {
  pendente: 'Pendente',
  parcial: 'Parcial',
  quitado: 'Quitado',
}

const STATUS_COLORS: Record<string, string> = {
  pendente: 'bg-amber-100 text-amber-800',
  parcial: 'bg-blue-100 text-blue-800',
  quitado: 'bg-emerald-100 text-emerald-800',
}

// ---------- Movimentações inline ----------

function MovimentacoesRow({ creditoId }: { creditoId: string }) {
  const { data: movs, isLoading } = useCreditoMovimentos(creditoId)

  if (isLoading) return <Loader2 className="h-4 w-4 animate-spin text-slate-300 mx-auto my-2" />
  if (!movs || movs.length === 0) return <p className="text-xs text-slate-400 py-2 text-center">Nenhuma movimentacao registrada.</p>

  return (
    <div className="divide-y">
      {movs.map((m) => (
        <div key={m.id} className="flex items-center gap-3 px-4 py-2 text-xs">
          <Badge className={cn('text-[9px]', m.tipo === 'recebimento_caixa' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700')}>
            {m.tipo === 'recebimento_caixa' ? 'Recebido' : 'Desconto'}
          </Badge>
          <span className="font-mono font-semibold text-slate-700">{formatBRL(m.valor)}</span>
          <span className="text-slate-400">{new Date(m.data + 'T12:00:00').toLocaleDateString('pt-BR')}</span>
          {m.conta_bancaria_nome && <span className="text-slate-400">({m.conta_bancaria_nome})</span>}
          {m.observacao && <span className="text-slate-400 truncate max-w-[200px]">{m.observacao}</span>}
        </div>
      ))}
    </div>
  )
}

// ---------- Page ----------

export default function CreditosFornecedorPage() {
  const { data: creditos, isLoading } = useCreditosFornecedor()
  const { data: resumo } = useResumoCreditos()
  const [filtroStatus, setFiltroStatus] = useState<string>('todos')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [baixaCredito, setBaixaCredito] = useState<CreditoFornecedor | null>(null)

  const creditosFiltrados = (creditos || []).filter((c) => {
    if (filtroStatus === 'todos') return true
    return c.status === filtroStatus
  })

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <HandCoins className="h-6 w-6 text-emerald-600" />
          Creditos com Fornecedores
        </h1>
        <p className="text-sm text-slate-500">
          Gerencie savings e creditos originados de pagamentos diretos (baixa direta)
        </p>
      </div>

      {/* Cards resumo */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="rounded-lg border bg-white p-4">
          <p className="text-xs text-slate-500">Saldo Pendente</p>
          <p className="text-xl font-bold text-amber-600 font-mono">{formatBRL(resumo?.totalPendente || 0)}</p>
        </div>
        <div className="rounded-lg border bg-white p-4">
          <p className="text-xs text-slate-500">Total Recebido</p>
          <p className="text-xl font-bold text-emerald-600 font-mono">{formatBRL(resumo?.totalQuitado || 0)}</p>
        </div>
        <div className="rounded-lg border bg-white p-4">
          <p className="text-xs text-slate-500">Total Creditos</p>
          <p className="text-xl font-bold text-slate-700">{resumo?.totalCreditos || 0}</p>
        </div>
        <div className="rounded-lg border bg-white p-4">
          <p className="text-xs text-slate-500">Fornecedores com Credito</p>
          <p className="text-xl font-bold text-slate-700">{resumo?.qtdFornecedores || 0}</p>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex items-center gap-2">
        {['todos', 'pendente', 'parcial', 'quitado'].map((s) => (
          <Button
            key={s}
            variant={filtroStatus === s ? 'default' : 'outline'}
            size="sm"
            className="text-xs"
            onClick={() => setFiltroStatus(s)}
          >
            {s === 'todos' ? 'Todos' : STATUS_LABELS[s]}
            {s !== 'todos' && creditos && (
              <span className="ml-1 opacity-70">
                ({creditos.filter((c) => c.status === s).length})
              </span>
            )}
          </Button>
        ))}
      </div>

      {/* Tabela */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        </div>
      ) : creditosFiltrados.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <HandCoins className="h-10 w-10 text-slate-300 mb-2" />
          <p className="text-sm text-slate-400">Nenhum credito encontrado.</p>
          <p className="text-xs text-slate-400 mt-1">Creditos sao criados automaticamente ao confirmar uma baixa direta com saving.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-slate-50 text-left text-xs font-medium text-slate-500">
                <th className="px-4 py-3">Fornecedor</th>
                <th className="px-4 py-3">Projeto</th>
                <th className="px-4 py-3">BU</th>
                <th className="px-4 py-3 text-right">Valor</th>
                <th className="px-4 py-3 text-right">Utilizado</th>
                <th className="px-4 py-3 text-right">Saldo</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3 text-center">Acoes</th>
              </tr>
            </thead>
            <tbody>
              {creditosFiltrados.map((c) => {
                const saldo = c.valor - c.valor_utilizado
                const isExpanded = expandedId === c.id

                return (
                  <>
                    <tr
                      key={c.id}
                      className={cn(
                        'border-b transition-colors',
                        isExpanded ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                      )}
                    >
                      <td className="px-4 py-3 font-medium text-slate-700">{c.fornecedor_nome}</td>
                      <td className="px-4 py-3 text-slate-600">{c.projeto_nome}</td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{c.bu_nome || '-'}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-700">{formatBRL(c.valor)}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-500">{formatBRL(c.valor_utilizado)}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-amber-700">{formatBRL(saldo)}</td>
                      <td className="px-4 py-3 text-center">
                        <Badge className={cn('text-[10px]', STATUS_COLORS[c.status])}>
                          {c.status === 'pendente' && <Clock className="h-3 w-3 mr-0.5" />}
                          {c.status === 'quitado' && <CheckCircle2 className="h-3 w-3 mr-0.5" />}
                          {STATUS_LABELS[c.status]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-400">
                        {new Date(c.created_at).toLocaleDateString('pt-BR')}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {c.status !== 'quitado' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 gap-1 text-xs text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                              onClick={() => setBaixaCredito(c)}
                            >
                              <ArrowDownCircle className="h-3.5 w-3.5" />
                              Baixa
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-slate-400"
                            onClick={() => setExpandedId(isExpanded ? null : c.id)}
                          >
                            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          </Button>
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr key={`${c.id}-mov`} className="bg-slate-50/50">
                        <td colSpan={9} className="px-4 py-2">
                          <p className="text-xs font-semibold text-slate-500 mb-1">Movimentacoes</p>
                          <MovimentacoesRow creditoId={c.id} />
                          {c.observacao && (
                            <p className="text-xs text-slate-400 mt-2 italic">Obs: {c.observacao}</p>
                          )}
                        </td>
                      </tr>
                    )}
                  </>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Dialog de baixa */}
      <BaixaCreditoDialog
        credito={baixaCredito}
        open={!!baixaCredito}
        onOpenChange={(v) => { if (!v) setBaixaCredito(null) }}
      />
    </div>
  )
}
