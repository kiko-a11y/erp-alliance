import { useState, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { formatBRL } from '@/lib/formatters'
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Users,
  Calendar,
  Target,
  ArrowLeft,
  ArrowRight,
  Percent,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Receipt,
} from 'lucide-react'
import { useRelatorioCompetencia, type RCBuData, type DespAdmItem } from './useRelatorioCompetencia'

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const TRIMESTRES = [
  { label: 'Q1', meses: [0, 1, 2] },
  { label: 'Q2', meses: [3, 4, 5] },
  { label: 'Q3', meses: [6, 7, 8] },
  { label: 'Q4', meses: [9, 10, 11] },
]

export default function RelatorioCompetenciaPage() {
  const navigate = useNavigate()
  const [ano, setAno] = useState(new Date().getFullYear())
  const [buIdx, setBuIdx] = useState(-1) // -1 = Total naSala
  const [metaSimulacao, setMetaSimulacao] = useState('')
  const [expandedMes, setExpandedMes] = useState<number | null>(null)
  const [expandedQ, setExpandedQ] = useState<string | null>(null)

  const toggleMes = useCallback((mes: number) => {
    setExpandedMes(prev => prev === mes ? null : mes)
  }, [])
  const toggleQ = useCallback((q: string) => {
    setExpandedQ(prev => prev === q ? null : q)
  }, [])

  const { data: buData, isLoading, error } = useRelatorioCompetencia(ano)

  // Agregar Total naSala
  const totalNaSala = useMemo<RCBuData | null>(() => {
    if (!buData || buData.length === 0) return null
    const faturamentoPorMes = new Array(12).fill(0) as number[]
    const margemPorMes = new Array(12).fill(0) as number[]
    const projetosPorMes = Array.from({ length: 12 }, () => [] as { id: string; nome: string; faturamento: number; custo: number; margem: number }[])
    const despAdmPorMes = new Array(12).fill(0) as number[]
    let faturamentoRealizado = 0
    let margemRealizada = 0
    let projetosRealizados = 0
    let eventosFechados = 0
    let faturamentoFuturo = 0
    let totalAReceber = 0
    let despesaAdministrativa = 0
    const clienteMap = new Map<string, number>()
    const custoMap = new Map<string, number>()
    const allDespDetalhes: { descricao: string; valor: number; categoria: string }[] = []

    for (const bu of buData) {
      faturamentoRealizado += bu.faturamentoRealizado
      margemRealizada += bu.margemRealizada
      projetosRealizados += bu.projetosRealizados
      eventosFechados += bu.eventosFechados
      faturamentoFuturo += bu.faturamentoFuturo
      totalAReceber += bu.totalAReceber
      despesaAdministrativa += bu.despesaAdministrativa
      for (let i = 0; i < 12; i++) {
        faturamentoPorMes[i] += bu.faturamentoPorMes[i]
        margemPorMes[i] += bu.margemPorMes[i]
        if (bu.projetosPorMes) projetosPorMes[i].push(...bu.projetosPorMes[i])
        despAdmPorMes[i] += (bu.despAdmPorMes?.[i] || 0)
      }
      for (const c of bu.topClientes) {
        clienteMap.set(c.nome, (clienteMap.get(c.nome) || 0) + c.valor)
      }
      for (const c of bu.topCustos) {
        custoMap.set(c.nome, (custoMap.get(c.nome) || 0) + c.valor)
      }
      if (bu.despAdmDetalhes) allDespDetalhes.push(...bu.despAdmDetalhes)
    }

    return {
      buId: 'total',
      buNome: 'Total naSala',
      tipoBu: 'total',
      projetosRealizados,
      faturamentoRealizado,
      margemRealizada,
      margemPercentual: faturamentoRealizado > 0 ? Math.round((margemRealizada / faturamentoRealizado) * 10000) / 100 : 0,
      faturamentoPorMes,
      margemPorMes,
      projetosPorMes,
      eventosFechados,
      faturamentoFuturo,
      topClientes: [...clienteMap.entries()].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor).slice(0, 10),
      topCustos: [...custoMap.entries()].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor).slice(0, 10),
      totalAReceber,
      despesaAdministrativa,
      despAdmPorMes,
      despAdmDetalhes: allDespDetalhes,
    }
  }, [buData])

  const current: RCBuData | null = buIdx === -1 ? totalNaSala : (buData?.[buIdx] ?? null)

  // Meta simulacao
  const metaValor = useMemo(() => {
    const v = parseFloat(metaSimulacao.replace(/\./g, '').replace(',', '.'))
    return isNaN(v) ? 0 : Math.round(v * 100)
  }, [metaSimulacao])

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-slate-200 rounded w-64" />
          <div className="grid grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => <div key={i} className="h-28 bg-slate-200 rounded" />)}
          </div>
          <div className="h-64 bg-slate-200 rounded" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="py-10 text-center text-red-600">
            Erro ao carregar dados: {(error as Error).message}
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!buData || buData.length === 0 || !current) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="py-10 text-center text-slate-500">
            Nenhum dado encontrado para {ano}.
          </CardContent>
        </Card>
      </div>
    )
  }

  const tabs = [
    { label: 'Total naSala', idx: -1 },
    ...buData.map((bu, i) => ({ label: bu.buNome, idx: i })),
  ]

  return (
    <div className="p-6 space-y-6 max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BarChart3 className="h-7 w-7 text-blue-600" />
          <h1 className="text-2xl font-bold text-slate-900">Relatorio de Competencia</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setAno(a => a - 1)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <span className="text-lg font-semibold min-w-[60px] text-center">{ano}</span>
          <Button variant="outline" size="sm" onClick={() => setAno(a => a + 1)}>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* BU Tabs */}
      <div className="flex gap-1 flex-wrap border-b border-slate-200 pb-1">
        {tabs.map(tab => (
          <button
            key={tab.idx}
            onClick={() => setBuIdx(tab.idx)}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${
              buIdx === tab.idx
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KPICard
          icon={<DollarSign className="h-5 w-5" />}
          label="Faturamento Realizado"
          value={formatBRL(current.faturamentoRealizado)}
          color="blue"
        />
        <KPICard
          icon={current.margemRealizada >= 0 ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
          label="Margem Realizada"
          value={formatBRL(current.margemRealizada)}
          sub={`${current.margemPercentual.toFixed(2)}%`}
          color={current.margemRealizada >= 0 ? 'green' : 'red'}
        />
        <KPICard
          icon={<Calendar className="h-5 w-5" />}
          label="Projetos Realizados"
          value={String(current.projetosRealizados)}
          color="purple"
        />
        <KPICard
          icon={<Target className="h-5 w-5" />}
          label="Faturamento Futuro"
          value={formatBRL(current.faturamentoFuturo)}
          sub={`${current.eventosFechados} evento(s) fechado(s)`}
          color="amber"
        />
      </div>

      {/* Secondary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <KPICard
          icon={<Users className="h-5 w-5" />}
          label="Total a Receber"
          value={formatBRL(current.totalAReceber)}
          color="teal"
        />
        <KPICard
          icon={<Percent className="h-5 w-5" />}
          label="Despesa Administrativa"
          value={formatBRL(current.despesaAdministrativa)}
          color="slate"
        />
        <KPICard
          icon={<DollarSign className="h-5 w-5" />}
          label="Resultado (Margem - Adm)"
          value={formatBRL(current.margemRealizada - current.despesaAdministrativa)}
          color={current.margemRealizada - current.despesaAdministrativa >= 0 ? 'green' : 'red'}
        />
      </div>

      {/* Monthly Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Faturamento e Margem Mensal</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="text-left py-2 px-3 font-medium text-slate-500 w-8"></th>
                <th className="text-left py-2 px-3 font-medium text-slate-500">Periodo</th>
                <th className="text-right py-2 px-3 font-medium text-slate-500">Faturamento</th>
                <th className="text-right py-2 px-3 font-medium text-slate-500">Margem</th>
                <th className="text-right py-2 px-3 font-medium text-slate-500">Margem %</th>
                <th className="text-right py-2 px-3 font-medium text-slate-500">Desp. Adm</th>
              </tr>
            </thead>
            <tbody>
              {MESES.map((mes, i) => {
                const fat = current.faturamentoPorMes[i]
                const mg = current.margemPorMes[i]
                const pct = fat > 0 ? (mg / fat) * 100 : 0
                const adm = current.despAdmPorMes?.[i] || 0
                const projetos = current.projetosPorMes?.[i] || []
                const isOpen = expandedMes === i
                const hasProjetos = projetos.length > 0
                return (
                  <>
                    <tr
                      key={i}
                      className={`border-b border-slate-100 ${hasProjetos ? 'cursor-pointer hover:bg-blue-50' : 'hover:bg-slate-50'}`}
                      onClick={() => hasProjetos && toggleMes(i)}
                    >
                      <td className="py-2 px-3 text-slate-400">
                        {hasProjetos && (isOpen
                          ? <ChevronDown className="h-3.5 w-3.5" />
                          : <ChevronRight className="h-3.5 w-3.5" />
                        )}
                      </td>
                      <td className="py-2 px-3 font-medium">{mes}</td>
                      <td className="py-2 px-3 text-right">{formatBRL(fat)}</td>
                      <td className={`py-2 px-3 text-right ${mg >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                        {formatBRL(mg)}
                      </td>
                      <td className={`py-2 px-3 text-right ${pct >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                        {pct.toFixed(1)}%
                      </td>
                      <td className="py-2 px-3 text-right text-slate-500">
                        {adm > 0 ? formatBRL(adm) : '—'}
                      </td>
                    </tr>
                    {isOpen && projetos.map(p => (
                      <tr
                        key={p.id}
                        className="bg-blue-50/60 border-b border-blue-100 cursor-pointer hover:bg-blue-100"
                        onClick={(e) => { e.stopPropagation(); navigate(`/projetos/${p.id}`) }}
                      >
                        <td className="py-1.5 px-3"></td>
                        <td className="py-1.5 px-3 pl-6 text-blue-700 flex items-center gap-1">
                          <ExternalLink className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate max-w-[220px]">{p.nome}</span>
                        </td>
                        <td className="py-1.5 px-3 text-right text-slate-600">{formatBRL(p.faturamento)}</td>
                        <td className={`py-1.5 px-3 text-right ${p.margem >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                          {formatBRL(p.margem)}
                        </td>
                        <td className={`py-1.5 px-3 text-right text-xs ${p.faturamento > 0 && (p.margem / p.faturamento) * 100 >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                          {p.faturamento > 0 ? `${((p.margem / p.faturamento) * 100).toFixed(1)}%` : '—'}
                        </td>
                        <td className="py-1.5 px-3 text-right text-slate-400">—</td>
                      </tr>
                    ))}
                  </>
                )
              })}

              {/* Quarters */}
              {TRIMESTRES.map(q => {
                const fat = q.meses.reduce((s, m) => s + current.faturamentoPorMes[m], 0)
                const mg = q.meses.reduce((s, m) => s + current.margemPorMes[m], 0)
                const pct = fat > 0 ? (mg / fat) * 100 : 0
                const adm = q.meses.reduce((s, m) => s + (current.despAdmPorMes?.[m] || 0), 0)
                const projetosQ = q.meses.flatMap(m => current.projetosPorMes?.[m] || [])
                const isOpenQ = expandedQ === q.label
                const hasProjetos = projetosQ.length > 0
                return (
                  <>
                    <tr
                      key={q.label}
                      className={`bg-slate-100 font-semibold border-b border-slate-200 ${hasProjetos ? 'cursor-pointer hover:bg-blue-100' : ''}`}
                      onClick={() => hasProjetos && toggleQ(q.label)}
                    >
                      <td className="py-2 px-3 text-slate-400">
                        {hasProjetos && (isOpenQ
                          ? <ChevronDown className="h-3.5 w-3.5" />
                          : <ChevronRight className="h-3.5 w-3.5" />
                        )}
                      </td>
                      <td className="py-2 px-3">{q.label}</td>
                      <td className="py-2 px-3 text-right">{formatBRL(fat)}</td>
                      <td className={`py-2 px-3 text-right ${mg >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                        {formatBRL(mg)}
                      </td>
                      <td className={`py-2 px-3 text-right ${pct >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                        {pct.toFixed(1)}%
                      </td>
                      <td className="py-2 px-3 text-right text-slate-500">
                        {adm > 0 ? formatBRL(adm) : '—'}
                      </td>
                    </tr>
                    {isOpenQ && projetosQ.map(p => (
                      <tr
                        key={p.id}
                        className="bg-blue-50/60 border-b border-blue-100 cursor-pointer hover:bg-blue-100"
                        onClick={(e) => { e.stopPropagation(); navigate(`/projetos/${p.id}`) }}
                      >
                        <td className="py-1.5 px-3"></td>
                        <td className="py-1.5 px-3 pl-6 text-blue-700 flex items-center gap-1">
                          <ExternalLink className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate max-w-[220px]">{p.nome}</span>
                        </td>
                        <td className="py-1.5 px-3 text-right text-slate-600">{formatBRL(p.faturamento)}</td>
                        <td className={`py-1.5 px-3 text-right ${p.margem >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                          {formatBRL(p.margem)}
                        </td>
                        <td className={`py-1.5 px-3 text-right text-xs ${p.faturamento > 0 && (p.margem / p.faturamento) * 100 >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                          {p.faturamento > 0 ? `${((p.margem / p.faturamento) * 100).toFixed(1)}%` : '—'}
                        </td>
                        <td className="py-1.5 px-3 text-right text-slate-400">—</td>
                      </tr>
                    ))}
                  </>
                )
              })}

              {/* Year total */}
              <tr className="font-bold border-t-2 border-slate-300">
                <td className="py-2 px-3"></td>
                <td className="py-2 px-3">Total {ano}</td>
                <td className="py-2 px-3 text-right">{formatBRL(current.faturamentoRealizado)}</td>
                <td className={`py-2 px-3 text-right ${current.margemRealizada >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                  {formatBRL(current.margemRealizada)}
                </td>
                <td className={`py-2 px-3 text-right ${current.margemPercentual >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                  {current.margemPercentual.toFixed(1)}%
                </td>
                <td className="py-2 px-3 text-right text-slate-600">
                  {formatBRL(current.despesaAdministrativa)}
                </td>
              </tr>
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Despesa Administrativa Detalhada */}
      {(current.despAdmDetalhes?.length ?? 0) > 0 && (
        <DespAdmDetalhe detalhes={current.despAdmDetalhes!} despAdmPorMes={current.despAdmPorMes || new Array(12).fill(0)} />
      )}

      {/* Simulation */}
      <Card className="border-blue-200 bg-blue-50/50">
        <CardHeader>
          <CardTitle className="text-base text-blue-800 flex items-center gap-2">
            <Target className="h-5 w-5" />
            Simulacao de Meta Anual
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 mb-4">
            <label className="text-sm font-medium text-blue-700">Meta de faturamento (R$):</label>
            <Input
              className="max-w-[200px] bg-white"
              placeholder="Ex: 5.000.000,00"
              value={metaSimulacao}
              onChange={e => setMetaSimulacao(e.target.value)}
            />
          </div>
          {metaValor > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-4">
                <span className="text-sm text-blue-700 w-40">Atingido:</span>
                <div className="flex-1 bg-blue-100 rounded-full h-5 relative overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full transition-all"
                    style={{ width: `${Math.min((current.faturamentoRealizado / metaValor) * 100, 100)}%` }}
                  />
                </div>
                <span className="text-sm font-semibold text-blue-800 min-w-[60px] text-right">
                  {((current.faturamentoRealizado / metaValor) * 100).toFixed(1)}%
                </span>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-sm text-blue-700 w-40">Atingido + Futuro:</span>
                <div className="flex-1 bg-blue-100 rounded-full h-5 relative overflow-hidden">
                  <div
                    className="h-full bg-green-500 rounded-full transition-all"
                    style={{ width: `${Math.min(((current.faturamentoRealizado + current.faturamentoFuturo) / metaValor) * 100, 100)}%` }}
                  />
                </div>
                <span className="text-sm font-semibold text-green-700 min-w-[60px] text-right">
                  {(((current.faturamentoRealizado + current.faturamentoFuturo) / metaValor) * 100).toFixed(1)}%
                </span>
              </div>
              <div className="grid grid-cols-3 gap-4 mt-4 text-sm">
                <div className="bg-white rounded-lg p-3">
                  <div className="text-slate-500">Meta</div>
                  <div className="font-bold text-blue-800">{formatBRL(metaValor)}</div>
                </div>
                <div className="bg-white rounded-lg p-3">
                  <div className="text-slate-500">Falta (realizado)</div>
                  <div className="font-bold text-amber-700">{formatBRL(Math.max(0, metaValor - current.faturamentoRealizado))}</div>
                </div>
                <div className="bg-white rounded-lg p-3">
                  <div className="text-slate-500">Falta (c/ futuro)</div>
                  <div className="font-bold text-green-700">
                    {formatBRL(Math.max(0, metaValor - current.faturamentoRealizado - current.faturamentoFuturo))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Rankings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Top Clientes */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4 text-blue-500" />
              Top 10 Clientes por Faturamento
            </CardTitle>
          </CardHeader>
          <CardContent>
            {current.topClientes.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-4">Sem dados</p>
            ) : (
              <div className="space-y-2">
                {current.topClientes.map((c, i) => {
                  const maxVal = current.topClientes[0]?.valor || 1
                  return (
                    <div key={i} className="flex items-center gap-2">
                      <span className="text-xs text-slate-400 w-5 text-right">{i + 1}.</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between mb-0.5">
                          <span className="text-sm truncate">{c.nome}</span>
                          <span className="text-sm font-medium ml-2 whitespace-nowrap">{formatBRL(c.valor)}</span>
                        </div>
                        <div className="bg-slate-100 rounded-full h-2">
                          <div
                            className="h-full bg-blue-500 rounded-full"
                            style={{ width: `${(c.valor / maxVal) * 100}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top Custos */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-red-500" />
              Top 10 Categorias de Custo
            </CardTitle>
          </CardHeader>
          <CardContent>
            {current.topCustos.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-4">Sem dados</p>
            ) : (
              <div className="space-y-2">
                {current.topCustos.map((c, i) => {
                  const maxVal = current.topCustos[0]?.valor || 1
                  return (
                    <div key={i} className="flex items-center gap-2">
                      <span className="text-xs text-slate-400 w-5 text-right">{i + 1}.</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between mb-0.5">
                          <span className="text-sm truncate">{c.nome}</span>
                          <span className="text-sm font-medium ml-2 whitespace-nowrap">{formatBRL(c.valor)}</span>
                        </div>
                        <div className="bg-slate-100 rounded-full h-2">
                          <div
                            className="h-full bg-red-400 rounded-full"
                            style={{ width: `${(c.valor / maxVal) * 100}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* CMV Section - only for eventos_cidade BUs */}
      {current.cmvProjetos && current.cmvProjetos.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-orange-500" />
              CMV Bar por Projeto
              <Badge variant="outline" className="ml-2">eventos</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="text-left py-2 px-3 font-medium text-slate-500">Projeto</th>
                  <th className="text-right py-2 px-3 font-medium text-slate-500">Receita Bar</th>
                  <th className="text-right py-2 px-3 font-medium text-slate-500">Custo CMV</th>
                  <th className="text-right py-2 px-3 font-medium text-slate-500">CMV %</th>
                </tr>
              </thead>
              <tbody>
                {current.cmvProjetos.map((p, i) => (
                  <tr key={i} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-2 px-3">{p.nome}</td>
                    <td className="py-2 px-3 text-right">{formatBRL(p.receitaBar)}</td>
                    <td className="py-2 px-3 text-right text-red-600">{formatBRL(p.custoCMV)}</td>
                    <td className={`py-2 px-3 text-right font-medium ${p.percentual <= 35 ? 'text-green-700' : 'text-red-600'}`}>
                      {p.percentual.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Socios info */}
      {current.projetosComSocios !== undefined && current.projetosComSocios > 0 && (
        <Card>
          <CardContent className="py-4">
            <p className="text-sm text-slate-600">
              <Users className="inline h-4 w-4 mr-1 text-purple-500" />
              <strong>{current.projetosComSocios}</strong> projeto(s) com socios externos no periodo.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ─── Despesa Adm Detalhe Component ────────────────────────

function DespAdmDetalhe({ detalhes, despAdmPorMes }: { detalhes: DespAdmItem[]; despAdmPorMes: number[] }) {
  const [expandedCat, setExpandedCat] = useState<string | null>(null)

  const porCategoria = useMemo(() => {
    const map = new Map<string, { total: number; itens: DespAdmItem[] }>()
    for (const d of detalhes) {
      const cat = d.categoria || 'Outros'
      const existing = map.get(cat) || { total: 0, itens: [] }
      existing.total += d.valor
      existing.itens.push(d)
      map.set(cat, existing)
    }
    return [...map.entries()].map(([cat, v]) => ({ cat, ...v })).sort((a, b) => b.total - a.total)
  }, [detalhes])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Receipt className="h-4 w-4 text-slate-500" />
          Despesas Administrativas — Detalhamento
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Resumo por mes */}
        <div>
          <p className="text-xs font-semibold uppercase text-slate-400 mb-2">Distribuicao mensal</p>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {MESES.map((mes, i) => {
              const val = despAdmPorMes[i] || 0
              return (
                <div key={i} className={`rounded-lg p-2 text-center ${val > 0 ? 'bg-slate-100' : 'bg-slate-50 opacity-40'}`}>
                  <div className="text-xs text-slate-500">{mes}</div>
                  <div className="text-sm font-semibold text-slate-700">{val > 0 ? formatBRL(val) : '—'}</div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Por categoria — expandivel */}
        <div>
          <p className="text-xs font-semibold uppercase text-slate-400 mb-2">Por categoria (clique para expandir)</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="text-left py-1.5 px-3 font-medium text-slate-500 w-8"></th>
                <th className="text-left py-1.5 px-3 font-medium text-slate-500">Categoria</th>
                <th className="text-right py-1.5 px-3 font-medium text-slate-500">Total</th>
              </tr>
            </thead>
            <tbody>
              {porCategoria.map(({ cat, total, itens }) => {
                const isOpen = expandedCat === cat
                return (
                  <>
                    <tr
                      key={cat}
                      className="border-b border-slate-100 cursor-pointer hover:bg-blue-50"
                      onClick={() => setExpandedCat(prev => prev === cat ? null : cat)}
                    >
                      <td className="py-1.5 px-3 text-slate-400">
                        {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                      </td>
                      <td className="py-1.5 px-3 font-medium">{cat}</td>
                      <td className="py-1.5 px-3 text-right font-semibold">{formatBRL(total)}</td>
                    </tr>
                    {isOpen && itens.map((item, idx) => (
                      <tr key={idx} className="bg-slate-50 border-b border-slate-100">
                        <td className="py-1 px-3"></td>
                        <td className="py-1 px-3 pl-6 text-slate-600">{item.descricao}</td>
                        <td className="py-1 px-3 text-right text-slate-600">{formatBRL(item.valor)}</td>
                      </tr>
                    ))}
                  </>
                )
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}

// ─── KPI Card Component ───────────────────────────────────

function KPICard({
  icon,
  label,
  value,
  sub,
  color,
}: {
  icon: React.ReactNode
  label: string
  value: string
  sub?: string
  color: string
}) {
  const colorMap: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600 border-blue-200',
    green: 'bg-green-50 text-green-600 border-green-200',
    red: 'bg-red-50 text-red-600 border-red-200',
    purple: 'bg-purple-50 text-purple-600 border-purple-200',
    amber: 'bg-amber-50 text-amber-600 border-amber-200',
    teal: 'bg-teal-50 text-teal-600 border-teal-200',
    slate: 'bg-slate-50 text-slate-600 border-slate-200',
  }

  return (
    <Card className={`border ${colorMap[color] || colorMap.slate}`}>
      <CardContent className="py-4">
        <div className="flex items-center gap-2 mb-1">
          {icon}
          <span className="text-xs font-medium uppercase tracking-wide opacity-80">{label}</span>
        </div>
        <div className="text-xl font-bold">{value}</div>
        {sub && <div className="text-xs opacity-70 mt-0.5">{sub}</div>}
      </CardContent>
    </Card>
  )
}
