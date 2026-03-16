import { useState } from 'react'
import {
  Search,
  Wand2,
  CheckCircle2,
  Clock,
  EyeOff,
  Link2,
  Undo2,
  ArrowDownCircle,
  ArrowUpCircle,
  Loader2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatBRL } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import { useContasBancarias } from '@/modules/contas-bancarias/useContasBancarias'
import {
  useExtratos,
  useLancamentos,
  useConciliarLancamento,
  useIgnorarLancamento,
  useDesfazerConciliacao,
  useAutoMatch,
} from './useConciliacao'
import MatchDialog from './components/MatchDialog'
import type { ExtratoLancamento, StatusConciliacao } from '@/types'

export default function ConciliacaoTab() {
  const { user } = useAuth()
  const { data: contas } = useContasBancarias()
  const contasAtivas = (contas || []).filter((c) => c.ativa)

  const [contaBancariaId, setContaBancariaId] = useState('')
  const [extratoId, setExtratoId] = useState('')
  const [filtroStatus, setFiltroStatus] = useState<StatusConciliacao | 'todos'>('todos')
  const [filtroTipo, setFiltroTipo] = useState<'credito' | 'debito' | 'todos'>('todos')
  const [busca, setBusca] = useState('')

  const [matchLancamento, setMatchLancamento] = useState<ExtratoLancamento | null>(null)

  const { data: extratosData } = useExtratos({
    contaBancariaId: contaBancariaId || undefined,
    page: 1,
    pageSize: 50,
  })
  const extratos = extratosData?.data ?? []

  const { data: lancamentos, isLoading: loadingLanc } = useLancamentos({
    extratoId,
    status: filtroStatus === 'todos' ? undefined : filtroStatus,
    tipo: filtroTipo === 'todos' ? undefined : filtroTipo,
    busca: busca || undefined,
  })

  const conciliar = useConciliarLancamento()
  const ignorar = useIgnorarLancamento()
  const desfazer = useDesfazerConciliacao()
  const autoMatchMut = useAutoMatch()

  // Resumo
  const totalLanc = lancamentos?.length ?? 0
  const conciliados = lancamentos?.filter((l) => l.status === 'conciliado').length ?? 0
  const pendentes = lancamentos?.filter((l) => l.status === 'pendente').length ?? 0
  const totalCreditos = lancamentos?.filter((l) => l.tipo === 'credito').reduce((s, l) => s + l.valor, 0) ?? 0
  const totalDebitos = lancamentos?.filter((l) => l.tipo === 'debito').reduce((s, l) => s + l.valor, 0) ?? 0

  function handleAutoMatch() {
    if (!extratoId || !user) return
    autoMatchMut.mutate({ extratoId, userId: user.id })
  }

  function handleConciliar(lancamento: ExtratoLancamento, match: { contaPagarId?: string; contaReceberId?: string }) {
    if (!user) return
    conciliar.mutate(
      { lancamentoId: lancamento.id, ...match, userId: user.id },
      { onSuccess: () => setMatchLancamento(null) }
    )
  }

  function handleIgnorar(id: string) {
    ignorar.mutate(id)
  }

  function handleDesfazer(id: string) {
    desfazer.mutate(id)
  }

  return (
    <div className="space-y-4">
      {/* Seletores */}
      <div className="rounded-lg border bg-white p-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Conta Bancaria</label>
            <select
              value={contaBancariaId}
              onChange={(e) => { setContaBancariaId(e.target.value); setExtratoId('') }}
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

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Extrato</label>
            <select
              value={extratoId}
              onChange={(e) => setExtratoId(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="">Selecione um extrato...</option>
              {extratos.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.arquivo_nome} ({ex.periodo_inicio} a {ex.periodo_fim}) — {ex.total_lancamentos} lanc.
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              onClick={handleAutoMatch}
              disabled={!extratoId || autoMatchMut.isPending}
              className="flex items-center gap-2 rounded-md bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700 disabled:opacity-50"
            >
              {autoMatchMut.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Wand2 className="h-4 w-4" />
              )}
              Auto-Match
            </button>
          </div>
        </div>

        {/* Auto-match resultado */}
        {autoMatchMut.isSuccess && (
          <div className="mt-3 rounded-md bg-purple-50 p-3 text-sm text-purple-700">
            Auto-match concluido: <strong>{autoMatchMut.data.conciliados}</strong> conciliados,{' '}
            <strong>{autoMatchMut.data.pendentes}</strong> pendentes.
          </div>
        )}
      </div>

      {/* Cards resumo */}
      {extratoId && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <div className="rounded-lg border bg-white p-3">
            <div className="text-xs text-slate-500">Total</div>
            <div className="text-lg font-bold text-slate-900">{totalLanc}</div>
          </div>
          <div className="rounded-lg border bg-white p-3">
            <div className="flex items-center gap-1 text-xs text-green-600">
              <CheckCircle2 className="h-3 w-3" /> Conciliados
            </div>
            <div className="text-lg font-bold text-green-700">{conciliados}</div>
          </div>
          <div className="rounded-lg border bg-white p-3">
            <div className="flex items-center gap-1 text-xs text-amber-600">
              <Clock className="h-3 w-3" /> Pendentes
            </div>
            <div className="text-lg font-bold text-amber-700">{pendentes}</div>
          </div>
          <div className="rounded-lg border bg-white p-3">
            <div className="text-xs text-green-600">Creditos</div>
            <div className="text-sm font-bold text-green-700">{formatBRL(totalCreditos)}</div>
          </div>
          <div className="rounded-lg border bg-white p-3">
            <div className="text-xs text-red-600">Debitos</div>
            <div className="text-sm font-bold text-red-700">{formatBRL(totalDebitos)}</div>
          </div>
        </div>
      )}

      {/* Filtros */}
      {extratoId && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-white px-4 py-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar na descricao..."
              className="w-full rounded-md border py-2 pl-10 pr-3 text-sm"
            />
          </div>

          <select
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value as any)}
            className="rounded-md border px-3 py-2 text-sm"
          >
            <option value="todos">Todos status</option>
            <option value="pendente">Pendentes</option>
            <option value="conciliado">Conciliados</option>
            <option value="ignorado">Ignorados</option>
          </select>

          <select
            value={filtroTipo}
            onChange={(e) => setFiltroTipo(e.target.value as any)}
            className="rounded-md border px-3 py-2 text-sm"
          >
            <option value="todos">Todos tipos</option>
            <option value="credito">Creditos</option>
            <option value="debito">Debitos</option>
          </select>
        </div>
      )}

      {/* Tabela de lançamentos */}
      {extratoId && (
        <div className="overflow-hidden rounded-lg border bg-white">
          {loadingLanc ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
            </div>
          ) : !lancamentos || lancamentos.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Nenhum lancamento encontrado.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-slate-600">Data</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-600">Descricao</th>
                  <th className="px-4 py-3 text-center font-medium text-slate-600">Tipo</th>
                  <th className="px-4 py-3 text-right font-medium text-slate-600">Valor</th>
                  <th className="px-4 py-3 text-center font-medium text-slate-600">Status</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-600">Vinculado a</th>
                  <th className="px-4 py-3 text-right font-medium text-slate-600">Acoes</th>
                </tr>
              </thead>
              <tbody>
                {lancamentos.map((lanc) => (
                  <tr
                    key={lanc.id}
                    className={cn(
                      'border-t transition-colors',
                      lanc.status === 'conciliado' && 'bg-green-50/50',
                      lanc.status === 'ignorado' && 'bg-slate-50/50 opacity-60'
                    )}
                  >
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-700">{lanc.data}</td>
                    <td className="max-w-xs truncate px-4 py-2.5 text-slate-700" title={lanc.descricao}>
                      {lanc.descricao}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      {lanc.tipo === 'credito' ? (
                        <ArrowUpCircle className="mx-auto h-4 w-4 text-green-500" />
                      ) : (
                        <ArrowDownCircle className="mx-auto h-4 w-4 text-red-500" />
                      )}
                    </td>
                    <td
                      className={cn(
                        'whitespace-nowrap px-4 py-2.5 text-right font-mono',
                        lanc.tipo === 'credito' ? 'text-green-700' : 'text-red-700'
                      )}
                    >
                      {lanc.tipo === 'debito' ? '-' : '+'}{formatBRL(lanc.valor)}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      {lanc.status === 'conciliado' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                          <CheckCircle2 className="h-3 w-3" /> Conciliado
                        </span>
                      )}
                      {lanc.status === 'pendente' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                          <Clock className="h-3 w-3" /> Pendente
                        </span>
                      )}
                      {lanc.status === 'ignorado' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
                          <EyeOff className="h-3 w-3" /> Ignorado
                        </span>
                      )}
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-2.5 text-xs text-slate-500">
                      {lanc.contas_pagar && (
                        <span title={lanc.contas_pagar.descricao}>
                          {lanc.contas_pagar.fornecedores?.razao_social || lanc.contas_pagar.descricao}
                        </span>
                      )}
                      {lanc.contas_receber && (
                        <span title={lanc.contas_receber.descricao}>
                          {lanc.contas_receber.clientes?.razao_social || lanc.contas_receber.descricao}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {lanc.status === 'pendente' && (
                          <>
                            <button
                              onClick={() => setMatchLancamento(lanc)}
                              className="rounded p-1 text-blue-600 hover:bg-blue-50"
                              title="Conciliar manualmente"
                            >
                              <Link2 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleIgnorar(lanc.id)}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100"
                              title="Ignorar"
                            >
                              <EyeOff className="h-4 w-4" />
                            </button>
                          </>
                        )}
                        {(lanc.status === 'conciliado' || lanc.status === 'ignorado') && (
                          <button
                            onClick={() => handleDesfazer(lanc.id)}
                            className="rounded p-1 text-amber-600 hover:bg-amber-50"
                            title="Desfazer"
                          >
                            <Undo2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Mensagem quando não selecionou extrato */}
      {!extratoId && (
        <div className="rounded-lg border bg-white py-16 text-center">
          <Search className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm text-slate-500">
            Selecione uma conta bancaria e um extrato para iniciar a conciliacao.
          </p>
        </div>
      )}

      {/* Match Dialog */}
      {matchLancamento && (
        <MatchDialog
          lancamento={matchLancamento}
          onMatch={(match) => handleConciliar(matchLancamento, match)}
          onClose={() => setMatchLancamento(null)}
        />
      )}
    </div>
  )
}
