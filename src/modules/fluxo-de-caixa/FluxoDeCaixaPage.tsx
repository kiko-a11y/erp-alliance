import { useState, useMemo } from 'react'
import { TrendingUp, Loader2, Calendar, Landmark } from 'lucide-react'
import { useFluxoCaixa, useFluxoDetalhes, useSaldoPorConta } from './useFluxoCaixa'
import { useEmpresasSelect } from '@/modules/empresas/useEmpresas'
import type { Agrupamento, FluxoFiltros } from './useFluxoCaixa'
import ResumoCards from './components/ResumoCards'
import FluxoTimeline from './components/FluxoTimeline'
import FluxoTabela from './components/FluxoTabela'
import { cn } from '@/lib/utils'
import { formatBRL } from '@/lib/formatters'
import HelpButton from '@/components/HelpButton'

// ─── BUs hook (reuse from existing) ────────────────────

import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

function useBUs() {
  return useQuery({
    queryKey: ['business-units'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('business_units')
        .select('id, nome')
        .eq('ativo', true)
        .order('nome')
      if (error) throw error
      return data as { id: string; nome: string }[]
    },
  })
}

// ─── Date helpers ───────────────────────────────────────

function formatISO(d: Date): string {
  return d.toISOString().substring(0, 10)
}

function getPresetDates(preset: string): { inicio: string; fim: string } {
  const hoje = new Date()
  const y = hoje.getFullYear()
  const m = hoje.getMonth()
  const d = hoje.getDate()

  switch (preset) {
    case 'semana': {
      const dayOfWeek = hoje.getDay() || 7
      const monday = new Date(y, m, d - dayOfWeek + 1)
      const sunday = new Date(y, m, d - dayOfWeek + 7)
      return { inicio: formatISO(monday), fim: formatISO(sunday) }
    }
    case 'mes': {
      const first = new Date(y, m, 1)
      const last = new Date(y, m + 1, 0)
      return { inicio: formatISO(first), fim: formatISO(last) }
    }
    case '30dias': {
      const fim = new Date(y, m, d + 30)
      return { inicio: formatISO(hoje), fim: formatISO(fim) }
    }
    case '90dias': {
      const fim = new Date(y, m, d + 90)
      return { inicio: formatISO(hoje), fim: formatISO(fim) }
    }
    case 'trimestre': {
      const qStart = new Date(y, Math.floor(m / 3) * 3, 1)
      const qEnd = new Date(y, Math.floor(m / 3) * 3 + 3, 0)
      return { inicio: formatISO(qStart), fim: formatISO(qEnd) }
    }
    default: {
      return { inicio: formatISO(hoje), fim: formatISO(new Date(y, m, d + 30)) }
    }
  }
}

// ─── Component ──────────────────────────────────────────

const ATALHOS = [
  { id: 'semana', label: 'Esta semana' },
  { id: 'mes', label: 'Este mes' },
  { id: '30dias', label: 'Proximos 30 dias' },
  { id: '90dias', label: 'Proximos 90 dias' },
  { id: 'trimestre', label: 'Trimestre atual' },
]

export default function FluxoDeCaixaPage() {
  const defaultDates = getPresetDates('30dias')
  const [dataInicio, setDataInicio] = useState(defaultDates.inicio)
  const [dataFim, setDataFim] = useState(defaultDates.fim)
  const [agrupamento, setAgrupamento] = useState<Agrupamento>('semanal')
  const [buId, setBuId] = useState('')
  const [contaBancariaId, setContaBancariaId] = useState('')
  const [empresaId, setEmpresaId] = useState('')
  const [presetAtivo, setPresetAtivo] = useState('30dias')

  const { data: bus } = useBUs()
  const { data: empresas } = useEmpresasSelect()
  const { data: saldos } = useSaldoPorConta()

  const filtros: FluxoFiltros = useMemo(
    () => ({
      dataInicio,
      dataFim,
      agrupamento,
      buId: buId || undefined,
      contaBancariaId: contaBancariaId || undefined,
      empresaId: empresaId || undefined,
    }),
    [dataInicio, dataFim, agrupamento, buId, contaBancariaId, empresaId]
  )

  const { data: fluxoData, isLoading } = useFluxoCaixa(filtros)
  const { data: detalhes, isLoading: loadingDetalhes } = useFluxoDetalhes(filtros)

  const saldoTotal = saldos?.reduce((s, c) => s + c.saldo, 0) ?? 0
  const contaSelecionada = saldos?.find((c) => c.contaId === contaBancariaId)

  function handlePreset(preset: string) {
    const dates = getPresetDates(preset)
    setDataInicio(dates.inicio)
    setDataFim(dates.fim)
    setPresetAtivo(preset)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <TrendingUp className="h-6 w-6" />
            Fluxo de Caixa
          </h1>
          <p className="text-sm text-slate-500">
            {contaSelecionada
              ? `Conta: ${contaSelecionada.nome} (${contaSelecionada.bancoNome})`
              : 'Visao consolidada de todas as contas'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpButton pageId="fluxo-de-caixa" />
          {contaBancariaId && (
            <button
              onClick={() => setContaBancariaId('')}
              className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Ver todas as contas
            </button>
          )}
        </div>
      </div>

      {/* Cards de saldo por conta */}
      {saldos && saldos.length > 0 && (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {/* Card consolidado */}
          <button
            onClick={() => setContaBancariaId('')}
            className={cn(
              'flex min-w-[180px] flex-col rounded-lg border p-3 text-left transition-colors',
              !contaBancariaId
                ? 'border-blue-500 bg-blue-50'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            )}
          >
            <span className="text-xs font-medium text-slate-500">Todas as contas</span>
            <span className={cn(
              'mt-1 text-lg font-bold font-mono',
              saldoTotal >= 0 ? 'text-emerald-700' : 'text-red-600'
            )}>
              {formatBRL(saldoTotal)}
            </span>
          </button>

          {saldos.map((c) => (
            <button
              key={c.contaId}
              onClick={() => setContaBancariaId(c.contaId)}
              className={cn(
                'flex min-w-[180px] flex-col rounded-lg border p-3 text-left transition-colors',
                contaBancariaId === c.contaId
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              )}
            >
              <div className="flex items-center gap-1.5">
                <Landmark className="h-3.5 w-3.5 text-slate-400" />
                <span className="text-xs font-medium text-slate-600 truncate max-w-[140px]">
                  {c.nome}
                </span>
              </div>
              <span className={cn(
                'mt-1 text-lg font-bold font-mono',
                c.saldo >= 0 ? 'text-emerald-700' : 'text-red-600'
              )}>
                {formatBRL(c.saldo)}
              </span>
              <span className="text-[10px] text-slate-400">{c.bancoNome}</span>
            </button>
          ))}
        </div>
      )}

      {/* Filtros */}
      <div className="rounded-lg border bg-white p-4">
        {/* Atalhos de período */}
        <div className="mb-4 flex flex-wrap gap-2">
          {ATALHOS.map((a) => (
            <button
              key={a.id}
              onClick={() => handlePreset(a.id)}
              className={cn(
                'rounded-md border px-3 py-1.5 text-xs font-medium transition-colors',
                presetAtivo === a.id
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              )}
            >
              {a.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Data Inicio</label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="date"
                value={dataInicio}
                onChange={(e) => { setDataInicio(e.target.value); setPresetAtivo('') }}
                className="w-full rounded-md border py-2 pl-10 pr-3 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Data Fim</label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="date"
                value={dataFim}
                onChange={(e) => { setDataFim(e.target.value); setPresetAtivo('') }}
                className="w-full rounded-md border py-2 pl-10 pr-3 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Agrupamento</label>
            <select
              value={agrupamento}
              onChange={(e) => setAgrupamento(e.target.value as Agrupamento)}
              className="w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="semanal">Semanal</option>
              <option value="mensal">Mensal</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Business Unit</label>
            <select
              value={buId}
              onChange={(e) => setBuId(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="">Todas as BUs</option>
              {(bus || []).map((bu) => (
                <option key={bu.id} value={bu.id}>
                  {bu.nome}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Empresa</label>
            <select
              value={empresaId}
              onChange={(e) => setEmpresaId(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="">Todas as empresas</option>
              {(empresas || []).map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.razao_social}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Loading */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
        </div>
      ) : fluxoData ? (
        <>
          {/* Cards de resumo */}
          <ResumoCards resumo={fluxoData.resumo} />

          {/* Timeline */}
          <div>
            <h2 className="mb-2 text-sm font-semibold text-slate-700">
              Timeline por {agrupamento === 'semanal' ? 'Semana' : 'Mes'}
            </h2>
            <FluxoTimeline periodos={fluxoData.periodos} />
          </div>

          {/* Tabela detalhada */}
          {loadingDetalhes ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
            </div>
          ) : (
            <FluxoTabela lancamentos={detalhes || []} />
          )}
        </>
      ) : null}
    </div>
  )
}
