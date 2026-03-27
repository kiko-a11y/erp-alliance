import { useQuery } from '@tanstack/react-query'

// ---------- Types ----------

export interface InsightIA {
  tipo: 'positivo' | 'atencao' | 'alerta'
  titulo: string
  descricao: string
}

interface InsightsPayload {
  kpis?: {
    saldoLiquido: string
    saldoLiquidoVariacao: string
    aPagarPendente: number
    aReceber: string
    aReceberVariacao: string
    inadimplencia: string
    inadimplenciaVariacao: string
    projetosAtivos: number
    margemMedia: string
  }
  vencimentos?: { descricao: string; fornecedor: string; valor: string; diasRestantes: number }[]
  recebimentos?: { descricao: string; cliente: string; projeto: string; valor: string; diasRestantes: number }[]
  projetosAtivos?: { nome: string; margemPct: string; progressoPct: number; custoRealizado: string; custoOrcado: string }[]
  fluxoResumo?: {
    entradasPrevistas: string
    entradasRealizadas: string
    saidasPrevistas: string
    saidasRealizadas: string
    saldoLiquido: string
  }
  buNome: string | null
  mesAtual: string
}

// ---------- Helpers ----------

function centavosParaReais(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function pctStr(value: number): string {
  return `${value.toFixed(1)}%`
}

// ---------- API Call ----------

async function fetchInsights(payload: InsightsPayload): Promise<InsightIA[]> {
  const response = await fetch('/api/insights', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dados: payload }),
  })

  if (!response.ok) {
    throw new Error('Erro ao buscar insights')
  }

  const data = await response.json()
  return (data.insights ?? []) as InsightIA[]
}

// ---------- Hook ----------

// KPIComparativo from useDashboard has { atual: KPIData, anterior: KPIData }
interface KPIComparativoInput {
  atual: {
    saldoLiquido: number
    aPagarPendente: number
    aReceber: number
    inadimplencia: number
    projetosAtivos: number
  }
  anterior: {
    saldoLiquido: number
    aReceber: number
    inadimplencia: number
  }
}

interface DashboardData {
  kpis?: KPIComparativoInput
  margemMedia?: number
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  vencimentos?: any[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  recebimentos?: any[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  projetosAtivos?: any[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  fluxoResumo?: any
  buNome: string | null
}

export function useInsightsIA(data: DashboardData, enabled: boolean) {
  // Build compact payload from dashboard data
  const payload: InsightsPayload = {
    buNome: data.buNome,
    mesAtual: new Date().toLocaleString('pt-BR', { month: 'long', year: 'numeric' }),
  }

  if (data.kpis) {
    const { atual, anterior } = data.kpis
    const varSaldo = anterior.saldoLiquido ? ((atual.saldoLiquido - anterior.saldoLiquido) / Math.abs(anterior.saldoLiquido || 1)) * 100 : 0
    const varReceber = anterior.aReceber ? ((atual.aReceber - anterior.aReceber) / Math.abs(anterior.aReceber || 1)) * 100 : 0
    const varInadim = anterior.inadimplencia ? ((atual.inadimplencia - anterior.inadimplencia) / Math.abs(anterior.inadimplencia || 1)) * 100 : 0

    payload.kpis = {
      saldoLiquido: centavosParaReais(atual.saldoLiquido),
      saldoLiquidoVariacao: pctStr(varSaldo),
      aPagarPendente: atual.aPagarPendente,
      aReceber: centavosParaReais(atual.aReceber),
      aReceberVariacao: pctStr(varReceber),
      inadimplencia: centavosParaReais(atual.inadimplencia),
      inadimplenciaVariacao: pctStr(varInadim),
      projetosAtivos: atual.projetosAtivos,
      margemMedia: pctStr(data.margemMedia ?? 0),
    }
  }

  if (data.vencimentos?.length) {
    payload.vencimentos = data.vencimentos.slice(0, 10).map(v => ({
      descricao: v.descricao,
      fornecedor: v.fornecedor_nome ?? '',
      valor: centavosParaReais(v.valor),
      diasRestantes: v.diasRestantes,
    }))
  }

  if (data.recebimentos?.length) {
    payload.recebimentos = data.recebimentos.slice(0, 10).map(r => ({
      descricao: r.descricao,
      cliente: r.cliente_nome ?? '',
      projeto: r.projeto_nome ?? '',
      valor: centavosParaReais(r.valor),
      diasRestantes: r.diasRestantes,
    }))
  }

  if (data.projetosAtivos?.length) {
    payload.projetosAtivos = data.projetosAtivos.slice(0, 10).map(p => ({
      nome: p.nome,
      margemPct: pctStr(p.margemPct),
      progressoPct: p.progressoPct,
      custoRealizado: centavosParaReais(p.custoRealizado),
      custoOrcado: centavosParaReais(p.custoOrcado),
    }))
  }

  if (data.fluxoResumo) {
    payload.fluxoResumo = {
      entradasPrevistas: centavosParaReais(data.fluxoResumo.totalEntradasPrevistas),
      entradasRealizadas: centavosParaReais(data.fluxoResumo.totalEntradasRealizadas),
      saidasPrevistas: centavosParaReais(data.fluxoResumo.totalSaidasPrevistas),
      saidasRealizadas: centavosParaReais(data.fluxoResumo.totalSaidasRealizadas),
      saldoLiquido: centavosParaReais(data.fluxoResumo.saldoLiquido),
    }
  }

  return useQuery({
    queryKey: ['insights-ia', JSON.stringify(payload)],
    queryFn: () => fetchInsights(payload),
    enabled: enabled && !!data.kpis,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000,
    retry: 1,
  })
}
