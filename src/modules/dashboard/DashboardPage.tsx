import { useState } from 'react'
import { Building2, ChevronDown } from 'lucide-react'
import HelpButton from '@/components/HelpButton'
import { useAuth } from '@/contexts/AuthContext'
import {
  useDashboardBUs,
  useDashboardKPIsComparativo,
  useDashboardFluxo,
  useDashboardResultadoAnual,
  useDashboardVencimentos,
  useDashboardRecebimentos,
  useDashboardProjetosAtivos,
  useDashboardTendenciaMargem,
  useDashboardEvolucaoFaturamento,
} from './useDashboard'
import KPICards from './components/KPICards'
import MargensPorBU from './components/MargensPorBU'
import ResultadoAnual from './components/ResultadoAnual'
import FluxoChart from './components/FluxoChart'
import TendenciaMargem from './components/TendenciaMargem'
import EvolucaoFaturamento from './components/EvolucaoFaturamento'
import ProximosVencimentos from './components/ProximosVencimentos'
import ProximosRecebimentos from './components/ProximosRecebimentos'
import ProjetosAtivos from './components/ProjetosAtivos'
import InsightsIA from './components/InsightsIA'
import { useInsightsIA } from './useInsightsIA'

const ROLES_FINANCEIRO_UP = ['financeiro', 'gerente', 'diretoria']
const ROLES_DIRETORIA = ['diretoria']

export default function DashboardPage() {
  const { user } = useAuth()
  const podeVerFinanceiro = user ? ROLES_FINANCEIRO_UP.includes(user.role) : false

  const [buSelecionada, setBuSelecionada] = useState<string | null>(null)
  const [diasVencimentos, setDiasVencimentos] = useState(7)
  const [diasRecebimentos, setDiasRecebimentos] = useState(30)

  const bus = useDashboardBUs()
  const kpisComparativo = useDashboardKPIsComparativo(buSelecionada)
  const fluxo = useDashboardFluxo(buSelecionada)
  const resultadoAnual = useDashboardResultadoAnual(buSelecionada)
  const vencimentos = useDashboardVencimentos(diasVencimentos, buSelecionada)
  const recebimentos = useDashboardRecebimentos(diasRecebimentos, buSelecionada)
  const projetosAtivos = useDashboardProjetosAtivos(buSelecionada)
  const tendenciaMargem = useDashboardTendenciaMargem(buSelecionada)
  const evolucaoFaturamento = useDashboardEvolucaoFaturamento(buSelecionada)

  const margemMedia = projetosAtivos.data?.margemMedia ?? 0
  const buNome = buSelecionada
    ? bus.data?.find((b) => b.id === buSelecionada)?.nome ?? 'BU'
    : null

  const podeVerIA = user ? ROLES_DIRETORIA.includes(user.role) : false

  const insightsIA = useInsightsIA(
    {
      kpis: kpisComparativo.data ?? undefined,
      margemMedia,
      vencimentos: vencimentos.data,
      recebimentos: recebimentos.data,
      projetosAtivos: projetosAtivos.data?.projetos,
      fluxoResumo: undefined, // fluxo returns periodos, not resumo — skip for now
      buNome,
    },
    podeVerIA && !kpisComparativo.isLoading
  )

  return (
    <div className="space-y-6">
      {/* Header com filtro de BU */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">
            {buNome
              ? `Visao da BU: ${buNome}`
              : podeVerFinanceiro
                ? 'Visao geral da saude financeira da empresa'
                : 'Visao geral dos seus projetos'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <HelpButton pageId="dashboard" />
        {/* Filtro de BU */}
        {bus.data && bus.data.length > 1 && (
          <div className="relative">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-slate-400" />
              <select
                value={buSelecionada ?? ''}
                onChange={(e) => setBuSelecionada(e.target.value || null)}
                className="appearance-none rounded-lg border border-slate-200 bg-white py-2 pl-3 pr-8 text-sm font-medium text-slate-700 shadow-sm focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400"
              >
                <option value="">Todas as BUs</option>
                {bus.data.map((bu) => (
                  <option key={bu.id} value={bu.id}>
                    {bu.nome}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Seções financeiras — visíveis apenas para financeiro, gerente, diretoria */}
      {podeVerFinanceiro && (
        <>
          {/* Insights IA — somente diretoria */}
          {podeVerIA && (
            <InsightsIA
              insights={insightsIA.data}
              isLoading={insightsIA.isLoading}
              isError={insightsIA.isError}
              onRefresh={() => insightsIA.refetch()}
              isRefreshing={insightsIA.isFetching && !insightsIA.isLoading}
            />
          )}

          {/* KPI Cards com comparativo mês anterior */}
          <KPICards data={kpisComparativo.data} margemMedia={margemMedia} isLoading={kpisComparativo.isLoading} />

          {/* Margens por BU dos projetos ativos (esconde se filtrou por BU) */}
          {!buSelecionada && (
            <MargensPorBU
              data={projetosAtivos.data?.margensPorBU}
              margemGeralValor={projetosAtivos.data?.margemGeralValor ?? 0}
              receitaGeralTotal={projetosAtivos.data?.receitaGeralTotal ?? 0}
              custoGeralTotal={projetosAtivos.data?.custoGeralTotal ?? 0}
              isLoading={projetosAtivos.isLoading}
            />
          )}

          {/* Resultado do Ano (faturamento + margem + custos admin) */}
          <ResultadoAnual data={resultadoAnual.data} isLoading={resultadoAnual.isLoading} />

          {/* Fluxo de Caixa com saldo acumulado */}
          <FluxoChart data={fluxo.data} isLoading={fluxo.isLoading} />

          {/* Tendências — 2 colunas */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <TendenciaMargem data={tendenciaMargem.data} isLoading={tendenciaMargem.isLoading} />
            <EvolucaoFaturamento data={evolucaoFaturamento.data} isLoading={evolucaoFaturamento.isLoading} />
          </div>
        </>
      )}

      {/* Tabelas rapidas */}
      <div className={`grid grid-cols-1 gap-6 ${podeVerFinanceiro ? 'lg:grid-cols-2' : ''}`}>
        <ProximosVencimentos
          data={vencimentos.data}
          isLoading={vencimentos.isLoading}
          dias={diasVencimentos}
          onDiasChange={setDiasVencimentos}
        />
        {podeVerFinanceiro && (
          <ProximosRecebimentos
            data={recebimentos.data}
            isLoading={recebimentos.isLoading}
            dias={diasRecebimentos}
            onDiasChange={setDiasRecebimentos}
          />
        )}
      </div>

      {/* Projetos em execucao */}
      <ProjetosAtivos data={projetosAtivos.data?.projetos} isLoading={projetosAtivos.isLoading} />
    </div>
  )
}
