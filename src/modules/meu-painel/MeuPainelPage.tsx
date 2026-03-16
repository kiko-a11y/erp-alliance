import { useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useMinhasContasPagar, useMeusItensOrcamento, useMeuPainelKPIs, useMeusProjetos } from './useMeuPainel'
import MeuPainelKPICards from './components/MeuPainelKPICards'
import MinhasContasSection from './components/MinhasContasSection'
import MeusItensSection from './components/MeusItensSection'
import MeusProjetosSection from './components/MeusProjetosSection'
import { TopGruposChart, TopFornecedoresChart } from './components/TopCharts'
import NotificacoesSection from './components/NotificacoesSection'
import HelpButton from '@/components/HelpButton'

function defaultMesAno(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export default function MeuPainelPage() {
  const { user } = useAuth()
  const [mesAno, setMesAno] = useState(defaultMesAno)

  const contas = useMinhasContasPagar(user?.id, mesAno)
  const itens = useMeusItensOrcamento(user?.id)
  const kpis = useMeuPainelKPIs(user?.id, mesAno)
  const projetos = useMeusProjetos(user?.id)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Meu Painel</h1>
          <p className="text-sm text-slate-500">
            Ola, {user?.nome ?? 'usuario'} — sua visao pessoal
          </p>
        </div>
        <HelpButton pageId="meu-painel" />
      </div>

      {/* Notificacoes */}
      <NotificacoesSection />

      {/* KPI Cards */}
      <MeuPainelKPICards data={kpis.data} isLoading={kpis.isLoading} isError={kpis.isError} />

      {/* Meus Projetos */}
      <MeusProjetosSection data={projetos.data} isLoading={projetos.isLoading} isError={projetos.isError} />

      {/* Minhas Programacoes */}
      <MinhasContasSection
        data={contas.data}
        isLoading={contas.isLoading}
        isError={contas.isError}
        mesAno={mesAno}
        onMesAnoChange={setMesAno}
      />

      {/* Meus Itens Atribuidos */}
      <MeusItensSection data={itens.data} isLoading={itens.isLoading} isError={itens.isError} />

      {/* Graficos */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <TopGruposChart data={kpis.data?.topGrupos} isLoading={kpis.isLoading} />
        <TopFornecedoresChart data={kpis.data?.topFornecedores} isLoading={kpis.isLoading} />
      </div>
    </div>
  )
}
