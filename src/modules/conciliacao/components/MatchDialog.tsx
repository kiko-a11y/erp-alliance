import { useState, useEffect } from 'react'
import { X, Search, CheckCircle2, Building2, User, Briefcase } from 'lucide-react'
import { useBuscarCandidatos } from '../useConciliacao'
import { formatBRL } from '@/lib/formatters'
import type { ExtratoLancamento } from '@/types'

interface Props {
  lancamento: ExtratoLancamento
  onMatch: (input: { contaPagarId?: string; contaReceberId?: string }) => void
  onClose: () => void
}

export default function MatchDialog({ lancamento, onMatch, onClose }: Props) {
  const buscar = useBuscarCandidatos()
  const [toleranciaDias, setToleranciaDias] = useState(7)
  const [toleranciaValor, setToleranciaValor] = useState(0.1) // 10%

  useEffect(() => {
    buscar.mutate({
      tipo: lancamento.tipo,
      valor: lancamento.valor,
      data: lancamento.data,
      toleranciaDias,
      toleranciaValor,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lancamento.id, toleranciaDias, toleranciaValor])

  function handleSelect(candidato: { id: string; tipo: 'pagar' | 'receber' }) {
    onMatch({
      contaPagarId: candidato.tipo === 'pagar' ? candidato.id : undefined,
      contaReceberId: candidato.tipo === 'receber' ? candidato.id : undefined,
    })
  }

  const candidatos = buscar.data || []

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="mx-4 w-full max-w-2xl rounded-lg bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b px-6 py-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Conciliar Lancamento</h3>
            <p className="text-sm text-slate-500">Selecione a conta correspondente</p>
          </div>
          <button onClick={onClose} className="rounded-md p-1 hover:bg-slate-100">
            <X className="h-5 w-5 text-slate-400" />
          </button>
        </div>

        {/* Lancamento info */}
        <div className="border-b bg-slate-50 px-6 py-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-sm text-slate-500">{lancamento.data}</span>
              <span className="mx-2 text-slate-300">|</span>
              <span className="text-sm font-medium text-slate-700">{lancamento.descricao}</span>
            </div>
            <span
              className={`text-sm font-bold ${
                lancamento.tipo === 'credito' ? 'text-green-700' : 'text-red-700'
              }`}
            >
              {lancamento.tipo === 'debito' ? '-' : '+'}{formatBRL(lancamento.valor)}
            </span>
          </div>
        </div>

        {/* Filtros de tolerância */}
        <div className="flex gap-4 border-b px-6 py-3">
          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-500">Tolerancia dias:</label>
            <select
              value={toleranciaDias}
              onChange={(e) => setToleranciaDias(Number(e.target.value))}
              className="rounded border px-2 py-1 text-sm"
            >
              <option value={3}>±3 dias</option>
              <option value={7}>±7 dias</option>
              <option value={15}>±15 dias</option>
              <option value={30}>±30 dias</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-500">Tolerancia valor:</label>
            <select
              value={toleranciaValor}
              onChange={(e) => setToleranciaValor(Number(e.target.value))}
              className="rounded border px-2 py-1 text-sm"
            >
              <option value={0}>Exato</option>
              <option value={0.05}>±5%</option>
              <option value={0.1}>±10%</option>
              <option value={0.2}>±20%</option>
            </select>
          </div>
        </div>

        {/* Lista de candidatos */}
        <div className="max-h-96 overflow-auto px-6 py-4">
          {buscar.isPending ? (
            <div className="py-8 text-center text-sm text-slate-500">Buscando candidatos...</div>
          ) : candidatos.length === 0 ? (
            <div className="py-8 text-center">
              <Search className="mx-auto mb-2 h-8 w-8 text-slate-300" />
              <p className="text-sm text-slate-500">Nenhum candidato encontrado.</p>
              <p className="text-xs text-slate-400">Tente aumentar a tolerancia de data ou valor.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {candidatos.map((c) => {
                const valorMatch = c.valor === lancamento.valor
                return (
                  <button
                    key={c.id}
                    onClick={() => handleSelect(c)}
                    className="w-full rounded-lg border p-3 text-left transition-colors hover:border-blue-300 hover:bg-blue-50"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          {c.tipo === 'pagar' ? (
                            <Building2 className="h-4 w-4 text-orange-500" />
                          ) : (
                            <User className="h-4 w-4 text-blue-500" />
                          )}
                          <span className="text-sm font-medium text-slate-900">
                            {c.tipo === 'pagar'
                              ? c.fornecedor || 'Fornecedor'
                              : c.cliente || 'Cliente'}
                          </span>
                          {valorMatch && (
                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                          )}
                        </div>
                        <div className="mt-1 flex items-center gap-3 text-xs text-slate-500">
                          <span>{c.descricao}</span>
                          <span>|</span>
                          <span>{c.data}</span>
                          {c.projeto && (
                            <>
                              <span>|</span>
                              <span className="flex items-center gap-1">
                                <Briefcase className="h-3 w-3" />
                                {c.projeto}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`text-sm font-bold ${valorMatch ? 'text-green-700' : 'text-amber-700'}`}>
                          {formatBRL(c.valor)}
                        </div>
                        <div className="text-xs text-slate-400">
                          {c.tipo === 'pagar' ? 'Conta a Pagar' : 'Conta a Receber'}
                        </div>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t px-6 py-3">
          <button
            onClick={onClose}
            className="rounded-md border px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  )
}
