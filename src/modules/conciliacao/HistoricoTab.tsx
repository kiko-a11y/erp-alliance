import { useState } from 'react'
import { FileText, Trash2, Calendar, Hash, Loader2 } from 'lucide-react'
import { formatBRL } from '@/lib/formatters'
import { useContasBancarias } from '@/modules/contas-bancarias/useContasBancarias'
import { useExtratos, useExcluirExtrato } from './useConciliacao'

interface Props {
  onSelect: () => void
}

export default function HistoricoTab({ onSelect: _onSelect }: Props) {
  const { data: contas } = useContasBancarias()
  const contasAtivas = (contas || []).filter((c) => c.ativa)

  const [contaBancariaId, setContaBancariaId] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 20

  const { data, isLoading } = useExtratos({ contaBancariaId: contaBancariaId || undefined, page, pageSize })
  const extratos = data?.data ?? []
  const total = data?.count ?? 0
  const totalPages = Math.ceil(total / pageSize)

  const excluir = useExcluirExtrato()

  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  function handleDelete(id: string) {
    excluir.mutate(id, {
      onSuccess: () => setConfirmDelete(null),
    })
  }

  return (
    <div className="space-y-4">
      {/* Filtro */}
      <div className="rounded-lg border bg-white p-4">
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <label className="mb-1 block text-sm font-medium text-slate-700">Filtrar por conta</label>
            <select
              value={contaBancariaId}
              onChange={(e) => { setContaBancariaId(e.target.value); setPage(1) }}
              className="w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="">Todas as contas</option>
              {contasAtivas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome} — {c.banco_nome}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Lista */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        </div>
      ) : extratos.length === 0 ? (
        <div className="rounded-lg border bg-white py-16 text-center">
          <FileText className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm text-slate-500">Nenhum extrato importado ainda.</p>
          <p className="text-xs text-slate-400">Use a aba "Importar Extrato" para comecar.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {extratos.map((ex) => (
            <div key={ex.id} className="rounded-lg border bg-white p-4 transition-colors hover:border-slate-300">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-blue-500" />
                    <span className="font-medium text-slate-900">{ex.arquivo_nome || 'Extrato'}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-500">
                      {ex.contas_bancarias?.banco_nome} — {ex.contas_bancarias?.nome}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {ex.periodo_inicio} a {ex.periodo_fim}
                    </span>
                    <span className="flex items-center gap-1">
                      <Hash className="h-3 w-3" />
                      {ex.total_lancamentos} lancamentos
                    </span>
                    {ex.saldo_final !== 0 && (
                      <span>Saldo final: {formatBRL(ex.saldo_final)}</span>
                    )}
                    <span>Importado por: {ex.users?.nome || '—'}</span>
                    <span>{new Date(ex.created_at).toLocaleDateString('pt-BR')}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {confirmDelete === ex.id ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-red-600">Confirmar?</span>
                      <button
                        onClick={() => handleDelete(ex.id)}
                        disabled={excluir.isPending}
                        className="rounded bg-red-600 px-2 py-1 text-xs text-white hover:bg-red-700"
                      >
                        Sim
                      </button>
                      <button
                        onClick={() => setConfirmDelete(null)}
                        className="rounded border px-2 py-1 text-xs hover:bg-slate-50"
                      >
                        Nao
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmDelete(ex.id)}
                      className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      title="Excluir extrato"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}

          {/* Paginação */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="rounded border px-3 py-1.5 text-sm disabled:opacity-50"
              >
                Anterior
              </button>
              <span className="text-sm text-slate-500">
                {page} de {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="rounded border px-3 py-1.5 text-sm disabled:opacity-50"
              >
                Proximo
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
