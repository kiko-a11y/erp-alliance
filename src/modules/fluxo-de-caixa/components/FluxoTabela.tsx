import { useState } from 'react'
import { ArrowUpCircle, ArrowDownCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatBRL } from '@/lib/formatters'
import type { LancamentoFluxo } from '../useFluxoCaixa'

interface Props {
  lancamentos: LancamentoFluxo[]
}

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pendente: { label: 'Pendente', color: 'bg-amber-100 text-amber-700' },
  aprovado_gerente: { label: 'Aprov. Gerente', color: 'bg-blue-100 text-blue-700' },
  aprovado_diretoria: { label: 'Aprov. Diretoria', color: 'bg-indigo-100 text-indigo-700' },
  processado: { label: 'Processado', color: 'bg-purple-100 text-purple-700' },
  pago: { label: 'Pago', color: 'bg-green-100 text-green-700' },
  parcial: { label: 'Parcial', color: 'bg-teal-100 text-teal-700' },
  conciliado: { label: 'Conciliado', color: 'bg-emerald-100 text-emerald-700' },
  a_faturar: { label: 'A Faturar', color: 'bg-slate-100 text-slate-600' },
  faturado: { label: 'Faturado', color: 'bg-sky-100 text-sky-700' },
  a_receber: { label: 'A Receber', color: 'bg-amber-100 text-amber-700' },
  recebido: { label: 'Recebido', color: 'bg-green-100 text-green-700' },
}

type FiltroTipo = 'todos' | 'entrada' | 'saida'

export default function FluxoTabela({ lancamentos }: Props) {
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('todos')

  const filtered = filtroTipo === 'todos'
    ? lancamentos
    : lancamentos.filter((l) => l.tipo === filtroTipo)

  return (
    <div className="rounded-lg border bg-white">
      {/* Header com filtro */}
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h3 className="text-sm font-semibold text-slate-900">
          Detalhamento ({filtered.length} lancamentos)
        </h3>
        <div className="flex gap-1 rounded-lg bg-slate-100 p-0.5">
          {([
            { value: 'todos', label: 'Todos' },
            { value: 'entrada', label: 'Entradas' },
            { value: 'saida', label: 'Saidas' },
          ] as const).map((opt) => (
            <button
              key={opt.value}
              onClick={() => setFiltroTipo(opt.value)}
              className={cn(
                'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                filtroTipo === opt.value
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tabela */}
      {filtered.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Nenhum lancamento encontrado.
        </div>
      ) : (
        <div className="max-h-[500px] overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-slate-50">
              <tr>
                <th className="px-4 py-2.5 text-left font-medium text-slate-600">Data</th>
                <th className="px-4 py-2.5 text-center font-medium text-slate-600">Tipo</th>
                <th className="px-4 py-2.5 text-left font-medium text-slate-600">Descricao</th>
                <th className="px-4 py-2.5 text-left font-medium text-slate-600">Fornecedor/Cliente</th>
                <th className="px-4 py-2.5 text-left font-medium text-slate-600">Projeto</th>
                <th className="px-4 py-2.5 text-right font-medium text-slate-600">Valor</th>
                <th className="px-4 py-2.5 text-right font-medium text-slate-600">Realizado</th>
                <th className="px-4 py-2.5 text-center font-medium text-slate-600">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((lanc) => {
                const statusInfo = STATUS_LABELS[lanc.status] || { label: lanc.status, color: 'bg-slate-100 text-slate-600' }
                return (
                  <tr key={`${lanc.tipo}-${lanc.id}`} className="border-t hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-2 text-slate-700">{lanc.data}</td>
                    <td className="px-4 py-2 text-center">
                      {lanc.tipo === 'entrada' ? (
                        <ArrowUpCircle className="mx-auto h-4 w-4 text-green-500" />
                      ) : (
                        <ArrowDownCircle className="mx-auto h-4 w-4 text-red-500" />
                      )}
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-2 text-slate-700" title={lanc.descricao}>
                      {lanc.descricao}
                    </td>
                    <td className="max-w-[150px] truncate px-4 py-2 text-slate-600">
                      {lanc.entidade}
                    </td>
                    <td className="max-w-[120px] truncate px-4 py-2 text-slate-500">
                      {lanc.projeto || '—'}
                    </td>
                    <td className={cn(
                      'whitespace-nowrap px-4 py-2 text-right font-mono',
                      lanc.tipo === 'entrada' ? 'text-green-700' : 'text-red-600'
                    )}>
                      {formatBRL(lanc.valor)}
                    </td>
                    <td className={cn(
                      'whitespace-nowrap px-4 py-2 text-right font-mono',
                      lanc.valorRealizado > 0
                        ? lanc.tipo === 'entrada' ? 'text-emerald-700' : 'text-rose-700'
                        : 'text-slate-300'
                    )}>
                      {lanc.valorRealizado > 0 ? formatBRL(lanc.valorRealizado) : '—'}
                    </td>
                    <td className="px-4 py-2 text-center">
                      <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${statusInfo.color}`}>
                        {statusInfo.label}
                      </span>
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
