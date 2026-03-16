import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { calcTotal } from '@/modules/projetos/useOrcamento'

// ─── Types ──────────────────────────────────────────────

export interface InadimplenteItem {
  id: string
  cliente: string
  projeto?: string
  descricao: string
  valor: number
  valorRecebido: number
  dataPrevista: string
  diasAtraso: number
}

export interface BUOption {
  id: string
  nome: string
}

export interface KPIData {
  saldoLiquido: number       // entradas - saídas do mês (centavos)
  aPagarPendente: number     // total pendente de aprovação
  aPagarPendenteQtd: number
  aReceber: number           // total a receber no mês
  aReceberQtd: number
  inadimplencia: number      // vencido e não recebido
  inadimplenciaQtd: number
  projetosAtivos: number     // qtd de projetos em_execucao
  margemMedia: number        // média % das margens (x100 para 2 decimais)
  margemInterna: number      // custo interno cobrado - custo real (centavos)
}

export interface FluxoMesData {
  mes: string       // "Jan", "Fev", etc.
  entradas: number  // centavos
  saidas: number    // centavos
}

export interface StatusPagarData {
  status: string
  label: string
  valor: number
  count: number
  cor: string
}

export interface FaturamentoBUItem {
  buId: string
  buNome: string
  realizado: number   // centavos — faturado YTD
  futuro: number      // centavos — faturamento previsto futuro no ano
  total: number       // realizado + futuro
}

export interface MargemAnualBUItem {
  buId: string
  buNome: string
  receita: number     // centavos
  custo: number       // centavos
  margem: number      // centavos
  margemPct: number   // x100 para 2 decimais
}

export interface ResultadoAnualData {
  anoRef: number
  faturamento: FaturamentoBUItem[]
  faturadoTotal: number
  faturadoProporcionalTotal: number  // faturamento × naSala% para projetos com sócios
  futuroTotal: number
  margens: MargemAnualBUItem[]
  margemTotalValor: number
  receitaAnualTotal: number
  custoAnualTotal: number
  custosAdmin: number
}

export interface VencimentoItem {
  id: string
  descricao: string
  fornecedor: string
  valor: number
  dataVencimento: string
  diasRestantes: number
}

export interface RecebimentoItem {
  id: string
  descricao: string
  cliente: string
  projeto?: string
  valor: number
  valorRecebido: number
  dataPrevista: string
  diasRestantes: number
}

export interface ProjetoAtivoItem {
  id: string
  nome: string
  cliente: string
  bu: string
  buId: string
  receitaOrcada: number
  custoOrcado: number
  custoRealizado: number
  margemPct: number     // x100 para 2 decimais
  margemValor: number   // centavos (receita - custo)
  progressoPct: number  // 0-100
}

export interface MargemPorBU {
  buId: string
  buNome: string
  receitaTotal: number  // centavos
  custoTotal: number    // centavos
  margemTotal: number   // centavos (receita - custo)
  margemPct: number     // x100 para 2 decimais
  projetosCount: number
  projetos: Array<{ nome: string; margem: number; margemPct: number }>
}

// ─── Helpers ────────────────────────────────────────────

function formatISO(d: Date): string {
  return d.toISOString().substring(0, 10)
}

function hoje(): string {
  return formatISO(new Date())
}

function inicioMes(): string {
  const d = new Date()
  return formatISO(new Date(d.getFullYear(), d.getMonth(), 1))
}

function fimMes(): string {
  const d = new Date()
  return formatISO(new Date(d.getFullYear(), d.getMonth() + 1, 0))
}

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

const STATUS_PAGO = ['pago', 'parcial', 'conciliado']
const STATUS_RECEBIDO = ['recebido', 'conciliado']

// Helper para adicionar filtro de BU a uma query
// Helper para adicionar filtro de BU (reservado para uso futuro)
// function applyBUFilter<T extends { eq: (col: string, val: string) => T }>(query: T, buId: string | null): T {
//   if (buId) return query.eq('bu_id', buId)
//   return query
// }

// ─── BUs ────────────────────────────────────────────────

async function fetchBUs(): Promise<BUOption[]> {
  const { data, error } = await (supabase as any)
    .from('business_units')
    .select('id, nome')
    .eq('ativo', true)
    .order('nome')

  if (error) throw error
  return (data || []).map((bu: any) => ({ id: bu.id, nome: bu.nome }))
}

// ─── KPIs ───────────────────────────────────────────────

async function fetchKPIs(buId: string | null): Promise<KPIData> {
  const mesInicio = inicioMes()
  const mesFim = fimMes()
  const hojeStr = hoje()

  let qPagar = supabase
    .from('contas_pagar')
    .select('valor, valor_pago, status')
    .gte('data_pagamento_desejada', mesInicio)
    .lte('data_pagamento_desejada', mesFim)

  let qPendente = supabase
    .from('contas_pagar')
    .select('valor')
    .eq('status', 'pendente')

  let qReceber = supabase
    .from('contas_receber')
    .select('valor, valor_recebido, status, data_prevista')

  let qProjetos = supabase
    .from('projetos')
    .select('id')
    .eq('status', 'em_execucao')

  if (buId) {
    qPagar = qPagar.eq('bu_id', buId) as typeof qPagar
    qPendente = qPendente.eq('bu_id', buId) as typeof qPendente
    qReceber = qReceber.eq('bu_id', buId) as typeof qReceber
    qProjetos = qProjetos.eq('bu_id', buId) as typeof qProjetos
  }

  const [resPagar, resPendente, resReceber, resProjetos] = await Promise.all([
    qPagar,
    qPendente,
    qReceber,
    qProjetos,
  ])

  // Saldo do mês: entradas realizadas - saídas realizadas
  const contasPagarMes = resPagar.data || []
  let saidasMes = 0
  for (const cp of contasPagarMes) {
    if (STATUS_PAGO.includes(cp.status)) {
      saidasMes += cp.valor_pago || cp.valor
    }
  }

  // Contas a receber do mês
  const contasReceber = resReceber.data || []
  let entradasMes = 0
  let aReceberMes = 0
  let aReceberMesQtd = 0
  let inadimplencia = 0
  let inadimplenciaQtd = 0

  for (const cr of contasReceber) {
    // Entradas realizadas do mês
    if (STATUS_RECEBIDO.includes(cr.status) && cr.data_prevista >= mesInicio && cr.data_prevista <= mesFim) {
      entradasMes += cr.valor_recebido || cr.valor
    }

    // A receber no mês (não recebido ainda)
    if (!STATUS_RECEBIDO.includes(cr.status) && cr.data_prevista >= mesInicio && cr.data_prevista <= mesFim) {
      aReceberMes += cr.valor - (cr.valor_recebido || 0)
      aReceberMesQtd++
    }

    // Inadimplência: vencido e não recebido
    if (!STATUS_RECEBIDO.includes(cr.status) && cr.data_prevista < hojeStr) {
      inadimplencia += cr.valor - (cr.valor_recebido || 0)
      inadimplenciaQtd++
    }
  }

  // Pendentes
  const pendentes = resPendente.data || []
  const aPagarPendente = pendentes.reduce((s, p) => s + (p.valor || 0), 0)

  // Projetos ativos
  const projetosAtivos = (resProjetos.data || []).length

  // ── Margem Interna ──
  // Busca itens de orçamento de projetos ativos com fornecedor interno
  let margemInterna = 0
  {
    let qProjAtivos = supabase
      .from('projetos')
      .select('id')
      .in('status', ['em_execucao', 'aprovado'])

    if (buId) qProjAtivos = qProjAtivos.eq('bu_id', buId) as typeof qProjAtivos

    const { data: projAtivos } = await qProjAtivos
    const projIds = (projAtivos || []).map((p) => p.id)

    if (projIds.length > 0) {
      // Itens de orçamento com fornecedor interno
      const { data: itensInternos } = await supabase
        .from('projeto_itens_orcamento')
        .select('id, qtd_orcado, dias_orcado, valor_unitario_orcado, qtd_realizado, dias_realizado, valor_unitario_realizado, fornecedores(is_interno)')
        .in('projeto_id', projIds)
        .eq('is_template_row', false)

      const itensInternosFiltrados = ((itensInternos || []) as any[]).filter(
        (i) => i.fornecedores?.is_interno === true
      )

      // Custo interno cobrado (realizado se disponível, senão orçado)
      let custoInternoCobrado = 0
      const itemIds: string[] = []
      for (const item of itensInternosFiltrados) {
        const temRealizado = item.qtd_realizado && item.dias_realizado && item.valor_unitario_realizado
        if (temRealizado) {
          custoInternoCobrado += calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado)
        } else {
          custoInternoCobrado += calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado)
        }
        itemIds.push(item.id)
      }

      // Custo real = contas_pagar vinculadas a esses itens internos
      let custoInternoReal = 0
      if (itemIds.length > 0) {
        const { data: cpInternas } = await supabase
          .from('contas_pagar')
          .select('valor')
          .in('item_orcamento_id', itemIds)

        for (const cp of cpInternas || []) {
          custoInternoReal += cp.valor || 0
        }
      }

      margemInterna = custoInternoCobrado - custoInternoReal
    }
  }

  return {
    saldoLiquido: entradasMes - saidasMes,
    aPagarPendente,
    aPagarPendenteQtd: pendentes.length,
    aReceber: aReceberMes,
    aReceberQtd: aReceberMesQtd,
    inadimplencia,
    inadimplenciaQtd,
    projetosAtivos,
    margemMedia: 0, // preenchido junto com projetos ativos
    margemInterna,
  }
}

// ─── Fluxo por mês (últimos 6 meses) ───────────────────

async function fetchFluxoMensal(buId: string | null): Promise<FluxoMesData[]> {
  const agora = new Date()
  const inicio = new Date(agora.getFullYear(), agora.getMonth() - 5, 1)
  const fim = new Date(agora.getFullYear(), agora.getMonth() + 1, 0)
  const dataInicio = formatISO(inicio)
  const dataFim = formatISO(fim)

  let qPagar = supabase
    .from('contas_pagar')
    .select('valor, valor_pago, status, data_pagamento_desejada')
    .gte('data_pagamento_desejada', dataInicio)
    .lte('data_pagamento_desejada', dataFim)

  let qReceber = supabase
    .from('contas_receber')
    .select('valor, valor_recebido, status, data_prevista')
    .gte('data_prevista', dataInicio)
    .lte('data_prevista', dataFim)

  if (buId) {
    qPagar = qPagar.eq('bu_id', buId) as typeof qPagar
    qReceber = qReceber.eq('bu_id', buId) as typeof qReceber
  }

  const [resPagar, resReceber] = await Promise.all([qPagar, qReceber])

  // Gera 6 meses
  const meses: FluxoMesData[] = []
  for (let i = 0; i < 6; i++) {
    const d = new Date(agora.getFullYear(), agora.getMonth() - 5 + i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    meses.push({ mes: `${MESES[d.getMonth()]}`, entradas: 0, saidas: 0 })

    // Saídas
    for (const cp of resPagar.data || []) {
      if (cp.data_pagamento_desejada?.substring(0, 7) === key) {
        meses[i].saidas += STATUS_PAGO.includes(cp.status) ? (cp.valor_pago || cp.valor) : cp.valor
      }
    }

    // Entradas
    for (const cr of resReceber.data || []) {
      if (cr.data_prevista?.substring(0, 7) === key) {
        meses[i].entradas += STATUS_RECEBIDO.includes(cr.status) ? (cr.valor_recebido || cr.valor) : cr.valor
      }
    }
  }

  return meses
}

// ─── Status das contas a pagar (pizza) ── (reservado para uso futuro)
// fetchStatusPagar foi removido temporariamente - não é utilizado

// ─── Próximos vencimentos (contas a pagar) ──────────────

async function fetchProximosVencimentos(dias: number, buId: string | null): Promise<VencimentoItem[]> {
  const hojeStr = hoje()
  const limite = formatISO(new Date(Date.now() + dias * 86400000))

  let q = supabase
    .from('contas_pagar')
    .select('id, descricao, valor, data_pagamento_desejada, fornecedores(razao_social)')
    .in('status', ['pendente', 'aprovado_gerente', 'aprovado_diretoria', 'processado'])
    .gte('data_pagamento_desejada', hojeStr)
    .lte('data_pagamento_desejada', limite)
    .order('data_pagamento_desejada', { ascending: true })
    .limit(50)

  if (buId) {
    q = q.eq('bu_id', buId) as typeof q
  }

  const { data, error } = await q

  if (error) throw error

  const hojeDate = new Date(hojeStr + 'T12:00:00')

  return (data || []).map((cp: any) => {
    const vencDate = new Date(cp.data_pagamento_desejada + 'T12:00:00')
    const diffDias = Math.round((vencDate.getTime() - hojeDate.getTime()) / 86400000)

    return {
      id: cp.id,
      descricao: cp.descricao,
      fornecedor: cp.fornecedores?.razao_social || '—',
      valor: cp.valor,
      dataVencimento: cp.data_pagamento_desejada,
      diasRestantes: diffDias,
    }
  })
}

// ─── Próximos recebimentos (contas a receber) ───────────

async function fetchProximosRecebimentos(dias: number, buId: string | null): Promise<RecebimentoItem[]> {
  const hojeStr = hoje()
  const limite = formatISO(new Date(Date.now() + dias * 86400000))

  let q = supabase
    .from('contas_receber')
    .select('id, descricao, valor, valor_recebido, data_prevista, clientes(razao_social), projetos(nome)')
    .in('status', ['a_faturar', 'faturado', 'a_receber'])
    .gte('data_prevista', hojeStr)
    .lte('data_prevista', limite)
    .order('data_prevista', { ascending: true })
    .limit(50)

  if (buId) {
    q = q.eq('bu_id', buId) as typeof q
  }

  const { data, error } = await q

  if (error) throw error

  const hojeDate = new Date(hojeStr + 'T12:00:00')

  return (data || []).map((cr: any) => {
    const prevDate = new Date(cr.data_prevista + 'T12:00:00')
    const diffDias = Math.round((prevDate.getTime() - hojeDate.getTime()) / 86400000)

    return {
      id: cr.id,
      descricao: cr.descricao,
      cliente: cr.clientes?.razao_social || '—',
      projeto: cr.projetos?.nome,
      valor: cr.valor,
      valorRecebido: cr.valor_recebido || 0,
      dataPrevista: cr.data_prevista,
      diasRestantes: diffDias,
    }
  })
}

// ─── Resultado Anual (faturamento + margem + custos admin) ──

async function fetchResultadoAnual(buId: string | null): Promise<ResultadoAnualData> {
  const agora = new Date()
  const anoRef = agora.getFullYear()
  const inicioAno = `${anoRef}-01-01`
  const fimAno = `${anoRef}-12-31`
  const hojeStr = hoje()

  // 1) Faturamento bruto — contas a receber do ano
  let qFat = supabase
    .from('contas_receber')
    .select('valor, data_prevista, bu_id, business_units(nome)')
    .gte('data_prevista', inicioAno)
    .lte('data_prevista', fimAno)

  // 2) Custos admin — contas a pagar sem projeto no ano
  let qAdmin = supabase
    .from('contas_pagar')
    .select('valor, valor_pago, status')
    .not('plano_contas_admin_id', 'is', null)
    .gte('data_pagamento_desejada', inicioAno)
    .lte('data_pagamento_desejada', hojeStr)

  // 3) Projetos para margem anual — em_execucao + concluido
  let qProj = supabase
    .from('projetos')
    .select('id, nome, bu_id, business_units(nome)')
    .in('status', ['em_execucao', 'concluido'])

  if (buId) {
    qFat = qFat.eq('bu_id', buId) as typeof qFat
    qAdmin = qAdmin.eq('bu_id', buId) as typeof qAdmin
    qProj = qProj.eq('bu_id', buId) as typeof qProj
  }

  const [resFat, resAdmin, resProj] = await Promise.all([qFat, qAdmin, qProj])

  // ── Faturamento por BU ──
  const fatMap = new Map<string, { buNome: string; realizado: number; futuro: number }>()

  for (const cr of (resFat.data || []) as any[]) {
    const bid = cr.bu_id || '_sem_bu'
    const bn = cr.business_units?.nome || 'Sem BU'
    const entry = fatMap.get(bid) || { buNome: bn, realizado: 0, futuro: 0 }
    if (cr.data_prevista <= hojeStr) {
      entry.realizado += cr.valor || 0
    } else {
      entry.futuro += cr.valor || 0
    }
    fatMap.set(bid, entry)
  }

  const faturamento: FaturamentoBUItem[] = Array.from(fatMap.entries())
    .map(([buIdKey, v]) => ({
      buId: buIdKey,
      buNome: v.buNome,
      realizado: v.realizado,
      futuro: v.futuro,
      total: v.realizado + v.futuro,
    }))
    .sort((a, b) => b.total - a.total)

  const faturadoTotal = faturamento.reduce((s, f) => s + f.realizado, 0)
  const futuroTotal = faturamento.reduce((s, f) => s + f.futuro, 0)

  // ── Custos admin ──
  const custosAdmin = (resAdmin.data || []).reduce((s: number, cp: any) => {
    return s + (STATUS_PAGO.includes(cp.status) ? (cp.valor_pago || cp.valor) : cp.valor)
  }, 0)

  // ── Faturamento Proporcional (para projetos com sócios) ──
  // Para cada projeto, se tem sócios, o faturamento proporcional = faturado × naSala%
  // Buscamos contas_receber por projeto + sócios dos projetos com sócios
  let faturadoProporcionalTotal = faturadoTotal // default = bruto se sem sócios

  // Buscar projetos com sócios para ajustar faturamento proporcional
  const { data: projetosComSocios } = await supabase
    .from('projetos')
    .select('id, tem_socios_externos')
    .eq('tem_socios_externos', true)

  if (projetosComSocios && projetosComSocios.length > 0) {
    const pidsComSocios = projetosComSocios.map((p) => p.id)

    // Buscar sócios internos para obter % naSala
    const { data: sociosData } = await supabase
      .from('projeto_socios')
      .select('projeto_id, tipo, percentual')
      .in('projeto_id', pidsComSocios)
      .eq('tipo', 'interno')

    const nasalaPctMap: Record<string, number> = {}
    for (const s of (sociosData ?? []) as any[]) {
      nasalaPctMap[s.projeto_id] = s.percentual
    }

    // Buscar contas_receber por projeto para calcular proporcional
    const { data: crPorProjeto } = await supabase
      .from('contas_receber')
      .select('projeto_id, valor, data_prevista')
      .in('projeto_id', pidsComSocios)
      .gte('data_prevista', inicioAno)
      .lte('data_prevista', hojeStr)

    // Calcular diferença entre bruto e proporcional
    let descontoProporcional = 0
    for (const cr of (crPorProjeto ?? []) as any[]) {
      if (cr.projeto_id && nasalaPctMap[cr.projeto_id] !== undefined) {
        const nasalaPct = nasalaPctMap[cr.projeto_id]
        const valorBruto = cr.valor || 0
        const valorProporcional = Math.round((valorBruto * nasalaPct) / 10000)
        descontoProporcional += valorBruto - valorProporcional
      }
    }

    faturadoProporcionalTotal = faturadoTotal - descontoProporcional
  }

  // ── Margem de contribuição por BU (projetos ativos + concluídos) ──
  const projetos = resProj.data || []
  const projetoIds = projetos.map((p) => p.id)

  let margens: MargemAnualBUItem[] = []
  let margemTotalValor = 0
  let receitaAnualTotal = 0
  let custoAnualTotal = 0

  if (projetoIds.length > 0) {
    const [resRec, resItens] = await Promise.all([
      supabase
        .from('projeto_receitas')
        .select('projeto_id, valor_previsto')
        .in('projeto_id', projetoIds),
      supabase
        .from('projeto_itens_orcamento')
        .select('projeto_id, qtd_orcado, dias_orcado, valor_unitario_orcado')
        .in('projeto_id', projetoIds)
        .eq('is_template_row', false),
    ])

    const receitas = resRec.data || []
    const itens = (resItens.data || []) as any[]

    // Pré-agregar em Maps para evitar O(n*m)
    const recMap = new Map<string, typeof receitas>()
    for (const r of receitas) {
      const arr = recMap.get(r.projeto_id) || []
      arr.push(r)
      recMap.set(r.projeto_id, arr)
    }
    const itMap = new Map<string, any[]>()
    for (const i of itens) {
      const arr = itMap.get(i.projeto_id) || []
      arr.push(i)
      itMap.set(i.projeto_id, arr)
    }

    const mMap = new Map<string, { buNome: string; receita: number; custo: number }>()

    for (const proj of projetos as any[]) {
      const bid = proj.bu_id || '_sem_bu'
      const bn = proj.business_units?.nome || 'Sem BU'

      const recProjeto = recMap.get(proj.id) || []
      const rec = recProjeto.reduce((s, r) => s + (r.valor_previsto || 0), 0)

      const itensProjeto = itMap.get(proj.id) || []
      const cust = itensProjeto.reduce(
        (s: number, i: any) => s + calcTotal(i.qtd_orcado, i.dias_orcado, i.valor_unitario_orcado), 0
      )

      const entry = mMap.get(bid) || { buNome: bn, receita: 0, custo: 0 }
      entry.receita += rec
      entry.custo += cust
      mMap.set(bid, entry)
    }

    margens = Array.from(mMap.entries())
      .map(([buIdKey, v]) => {
        const margem = v.receita - v.custo
        const margemPct = v.receita > 0 ? Math.round((margem / v.receita) * 10000) : 0
        return {
          buId: buIdKey,
          buNome: v.buNome,
          receita: v.receita,
          custo: v.custo,
          margem,
          margemPct,
        }
      })
      .sort((a, b) => b.margem - a.margem)

    receitaAnualTotal = margens.reduce((s, m) => s + m.receita, 0)
    custoAnualTotal = margens.reduce((s, m) => s + m.custo, 0)
    margemTotalValor = receitaAnualTotal - custoAnualTotal
  }

  return {
    anoRef,
    faturamento,
    faturadoTotal,
    faturadoProporcionalTotal,
    futuroTotal,
    margens,
    margemTotalValor,
    receitaAnualTotal,
    custoAnualTotal,
    custosAdmin,
  }
}

// ─── Projetos Ativos (com margem) ───────────────────────

async function fetchProjetosAtivos(buId: string | null): Promise<{
  projetos: ProjetoAtivoItem[]
  margemMedia: number
  margensPorBU: MargemPorBU[]
  margemGeralValor: number
  receitaGeralTotal: number
  custoGeralTotal: number
}> {
  let q = supabase
    .from('projetos')
    .select('id, nome, status, bu_id, clientes(razao_social), business_units(nome)')
    .eq('status', 'em_execucao')
    .order('nome')

  if (buId) {
    q = q.eq('bu_id', buId) as typeof q
  }

  const { data: projetos, error: errProj } = await q

  if (errProj) throw errProj
  if (!projetos || projetos.length === 0) {
    return { projetos: [], margemMedia: 0, margensPorBU: [], margemGeralValor: 0, receitaGeralTotal: 0, custoGeralTotal: 0 }
  }

  const projetoIds = projetos.map((p) => p.id)

  // Busca receitas e custos de todos os projetos
  const [resReceitas, resItens] = await Promise.all([
    supabase
      .from('projeto_receitas')
      .select('projeto_id, valor_previsto, valor_realizado')
      .in('projeto_id', projetoIds),
    supabase
      .from('projeto_itens_orcamento')
      .select('projeto_id, qtd_orcado, dias_orcado, valor_unitario_orcado, qtd_realizado, dias_realizado, valor_unitario_realizado')
      .in('projeto_id', projetoIds)
      .eq('is_template_row', false),
  ])

  const receitas = resReceitas.data || []
  const itens = (resItens.data || []) as any[]

  // Pré-agregar receitas e itens em Maps para evitar O(n*m)
  const receitasMap = new Map<string, typeof receitas>()
  for (const r of receitas) {
    const arr = receitasMap.get(r.projeto_id) || []
    arr.push(r)
    receitasMap.set(r.projeto_id, arr)
  }

  const itensMap = new Map<string, any[]>()
  for (const i of itens) {
    const arr = itensMap.get(i.projeto_id) || []
    arr.push(i)
    itensMap.set(i.projeto_id, arr)
  }

  let somaMargens = 0
  let countMargens = 0

  // Mapa para agregar por BU
  const buMap = new Map<string, {
    buNome: string
    receitaTotal: number
    custoTotal: number
    projetosCount: number
    projetos: Array<{ nome: string; margem: number; margemPct: number }>
  }>()

  const result: ProjetoAtivoItem[] = projetos.map((proj: any) => {
    const receitasProjeto = receitasMap.get(proj.id) || []
    const receitaOrcada = receitasProjeto.reduce((s, r) => s + (r.valor_previsto || 0), 0)

    const itensProjeto = itensMap.get(proj.id) || []
    const custoOrcado = itensProjeto.reduce(
      (s: number, i: any) => s + calcTotal(i.qtd_orcado, i.dias_orcado, i.valor_unitario_orcado), 0
    )
    const custoRealizado = itensProjeto.reduce(
      (s: number, i: any) => s + calcTotal(i.qtd_realizado, i.dias_realizado, i.valor_unitario_realizado), 0
    )

    const margemPctVal = receitaOrcada > 0 ? ((receitaOrcada - custoOrcado) / receitaOrcada) * 100 : 0
    const margemValor = receitaOrcada - custoOrcado
    const progresso = custoOrcado > 0 ? Math.min((custoRealizado / custoOrcado) * 100, 100) : 0

    somaMargens += margemPctVal
    countMargens++

    // Agrega na BU
    const buIdProj = proj.bu_id || '_sem_bu'
    const buNome = proj.business_units?.nome || 'Sem BU'
    const buEntry = buMap.get(buIdProj) || { buNome, receitaTotal: 0, custoTotal: 0, projetosCount: 0, projetos: [] as { nome: string; margem: number; margemPct: number }[] }
    buEntry.receitaTotal += receitaOrcada
    buEntry.custoTotal += custoOrcado
    buEntry.projetosCount++
    buEntry.projetos.push({
      nome: proj.nome,
      margem: margemValor,
      margemPct: Math.round(margemPctVal * 100),
    })
    buMap.set(buIdProj, buEntry)

    return {
      id: proj.id,
      nome: proj.nome,
      cliente: proj.clientes?.razao_social || '—',
      bu: buNome,
      buId: buIdProj,
      receitaOrcada,
      custoOrcado,
      custoRealizado,
      margemPct: Math.round(margemPctVal * 100), // x100 para 2 decimais
      margemValor,
      progressoPct: Math.round(progresso),
    }
  })

  const margemMedia = countMargens > 0 ? Math.round((somaMargens / countMargens) * 100) : 0

  // Constroi array de margens por BU
  const margensPorBU: MargemPorBU[] = Array.from(buMap.entries())
    .map(([buIdKey, v]) => {
      const margemTotal = v.receitaTotal - v.custoTotal
      const margemPct = v.receitaTotal > 0 ? Math.round(((margemTotal) / v.receitaTotal) * 10000) : 0
      return {
        buId: buIdKey,
        buNome: v.buNome,
        receitaTotal: v.receitaTotal,
        custoTotal: v.custoTotal,
        margemTotal,
        margemPct,
        projetosCount: v.projetosCount,
        projetos: v.projetos.sort((a, b) => b.margem - a.margem),
      }
    })
    .sort((a, b) => b.margemTotal - a.margemTotal)

  const receitaGeralTotal = margensPorBU.reduce((s, bu) => s + bu.receitaTotal, 0)
  const custoGeralTotal = margensPorBU.reduce((s, bu) => s + bu.custoTotal, 0)
  const margemGeralValor = receitaGeralTotal - custoGeralTotal

  return { projetos: result, margemMedia, margensPorBU, margemGeralValor, receitaGeralTotal, custoGeralTotal }
}

// ─── Hooks ──────────────────────────────────────────────

export function useDashboardBUs() {
  return useQuery({
    queryKey: ['dashboard-bus'],
    queryFn: fetchBUs,
    staleTime: 10 * 60 * 1000,
  })
}

export function useDashboardKPIs(buId: string | null) {
  return useQuery({
    queryKey: ['dashboard-kpis', buId],
    queryFn: () => fetchKPIs(buId),
    refetchInterval: 5 * 60 * 1000,
  })
}

export function useDashboardFluxo(buId: string | null) {
  return useQuery({
    queryKey: ['dashboard-fluxo-mensal', buId],
    queryFn: () => fetchFluxoMensal(buId),
  })
}

export function useDashboardResultadoAnual(buId: string | null) {
  return useQuery({
    queryKey: ['dashboard-resultado-anual', buId],
    queryFn: () => fetchResultadoAnual(buId),
  })
}

export function useDashboardVencimentos(dias: number, buId: string | null) {
  return useQuery({
    queryKey: ['dashboard-vencimentos', dias, buId],
    queryFn: () => fetchProximosVencimentos(dias, buId),
  })
}

export function useDashboardRecebimentos(dias: number, buId: string | null) {
  return useQuery({
    queryKey: ['dashboard-recebimentos', dias, buId],
    queryFn: () => fetchProximosRecebimentos(dias, buId),
  })
}

export function useDashboardProjetosAtivos(buId: string | null) {
  return useQuery({
    queryKey: ['dashboard-projetos-ativos', buId],
    queryFn: () => fetchProjetosAtivos(buId),
  })
}

// ─── Types: Comparativo + Tendências ────────────────────

export interface KPIComparativo {
  atual: KPIData
  anterior: KPIData
}

export interface MargemMesItem {
  mes: string        // "Jan/25", "Fev/25"
  mesKey: string     // "2025-01"
  receita: number    // centavos
  custo: number      // centavos
  margem: number     // centavos
  margemPct: number  // decimal (ex: 25.3)
}

export interface FaturamentoMesItem {
  mes: string        // "Jan/25"
  mesKey: string     // "2025-01"
  previsto: number   // centavos
  realizado: number  // centavos
}

// ─── KPIs Comparativo (mês atual vs anterior) ───────────

function mesRange(offset: number): { inicio: string; fim: string } {
  const d = new Date()
  const inicio = new Date(d.getFullYear(), d.getMonth() + offset, 1)
  const fim = new Date(d.getFullYear(), d.getMonth() + offset + 1, 0)
  return { inicio: formatISO(inicio), fim: formatISO(fim) }
}

async function fetchKPIsParaMes(
  mesInicio: string,
  mesFim: string,
  hojeStr: string,
  buId: string | null
): Promise<KPIData> {
  let qPagar = supabase
    .from('contas_pagar')
    .select('valor, valor_pago, status')
    .gte('data_pagamento_desejada', mesInicio)
    .lte('data_pagamento_desejada', mesFim)

  let qPendente = supabase
    .from('contas_pagar')
    .select('valor')
    .eq('status', 'pendente')
    .gte('data_pagamento_desejada', mesInicio)
    .lte('data_pagamento_desejada', mesFim)

  let qReceber = supabase
    .from('contas_receber')
    .select('valor, valor_recebido, status, data_prevista')
    .gte('data_prevista', mesInicio)
    .lte('data_prevista', mesFim)

  if (buId) {
    qPagar = qPagar.eq('bu_id', buId) as typeof qPagar
    qPendente = qPendente.eq('bu_id', buId) as typeof qPendente
    qReceber = qReceber.eq('bu_id', buId) as typeof qReceber
  }

  const [resPagar, resPendente, resReceber] = await Promise.all([qPagar, qPendente, qReceber])

  const contasPagarMes = resPagar.data || []
  let saidasMes = 0
  for (const cp of contasPagarMes) {
    if (STATUS_PAGO.includes(cp.status)) {
      saidasMes += cp.valor_pago || cp.valor
    }
  }

  const contasReceber = resReceber.data || []
  let entradasMes = 0
  let aReceberMes = 0
  let aReceberMesQtd = 0
  let inadimplencia = 0
  let inadimplenciaQtd = 0

  for (const cr of contasReceber) {
    if (STATUS_RECEBIDO.includes(cr.status)) {
      entradasMes += cr.valor_recebido || cr.valor
    }
    if (!STATUS_RECEBIDO.includes(cr.status)) {
      aReceberMes += cr.valor - (cr.valor_recebido || 0)
      aReceberMesQtd++
    }
    if (!STATUS_RECEBIDO.includes(cr.status) && cr.data_prevista < hojeStr) {
      inadimplencia += cr.valor - (cr.valor_recebido || 0)
      inadimplenciaQtd++
    }
  }

  const pendentes = resPendente.data || []
  const aPagarPendente = pendentes.reduce((s, p) => s + (p.valor || 0), 0)

  return {
    saldoLiquido: entradasMes - saidasMes,
    aPagarPendente,
    aPagarPendenteQtd: pendentes.length,
    aReceber: aReceberMes,
    aReceberQtd: aReceberMesQtd,
    inadimplencia,
    inadimplenciaQtd,
    projetosAtivos: 0, // não comparamos projetos ativos
    margemMedia: 0,
    margemInterna: 0,
  }
}

async function fetchKPIsComparativo(buId: string | null): Promise<KPIComparativo> {
  const mesAtual = mesRange(0)
  const mesAnterior = mesRange(-1)
  const hojeStr = hoje()

  const [atual, anterior] = await Promise.all([
    fetchKPIsParaMes(mesAtual.inicio, mesAtual.fim, hojeStr, buId),
    fetchKPIsParaMes(mesAnterior.inicio, mesAnterior.fim, hojeStr, buId),
  ])

  // Preencher projetos ativos (só pro mês atual, busca separada)
  let qProjetos = supabase.from('projetos').select('id').eq('status', 'em_execucao')
  if (buId) qProjetos = qProjetos.eq('bu_id', buId) as typeof qProjetos
  const { data: projData } = await qProjetos
  atual.projetosAtivos = (projData || []).length

  return { atual, anterior }
}

// ─── Tendência de Margem (12 meses) ─────────────────────

async function fetchTendenciaMargem(buId: string | null): Promise<MargemMesItem[]> {
  const agora = new Date()

  // Buscar projetos em_execucao + concluido
  let qProj = supabase
    .from('projetos')
    .select('id, bu_id, created_at')
    .in('status', ['em_execucao', 'concluido'])

  if (buId) qProj = qProj.eq('bu_id', buId) as typeof qProj

  const { data: projetos } = await qProj
  if (!projetos || projetos.length === 0) {
    return gerarMesesVazios(12)
  }

  const projetoIds = projetos.map((p) => p.id)

  // Buscar receitas e custos de todos esses projetos
  const [resReceitas, resItens] = await Promise.all([
    supabase
      .from('projeto_receitas')
      .select('projeto_id, valor_previsto')
      .in('projeto_id', projetoIds),
    supabase
      .from('projeto_itens_orcamento')
      .select('projeto_id, qtd_orcado, dias_orcado, valor_unitario_orcado')
      .in('projeto_id', projetoIds)
      .eq('is_template_row', false),
  ])

  // Agregar por projeto
  const recMap = new Map<string, number>()
  for (const r of resReceitas.data || []) {
    recMap.set(r.projeto_id, (recMap.get(r.projeto_id) || 0) + (r.valor_previsto || 0))
  }

  const cusMap = new Map<string, number>()
  for (const i of (resItens.data || []) as any[]) {
    cusMap.set(i.projeto_id, (cusMap.get(i.projeto_id) || 0) + calcTotal(i.qtd_orcado, i.dias_orcado, i.valor_unitario_orcado))
  }

  // Agora buscar contas_pagar realizadas por mês (últimos 12 meses) pra ter custo realizado
  const inicio12 = new Date(agora.getFullYear(), agora.getMonth() - 11, 1)
  const dataInicio = formatISO(inicio12)
  const dataFim = formatISO(new Date(agora.getFullYear(), agora.getMonth() + 1, 0))

  let qPagar = supabase
    .from('contas_pagar')
    .select('valor, valor_pago, status, data_pagamento_desejada, projeto_id')
    .in('status', STATUS_PAGO)
    .gte('data_pagamento_desejada', dataInicio)
    .lte('data_pagamento_desejada', dataFim)
    .not('projeto_id', 'is', null)

  let qReceber = supabase
    .from('contas_receber')
    .select('valor, valor_recebido, status, data_prevista')
    .gte('data_prevista', dataInicio)
    .lte('data_prevista', dataFim)

  if (buId) {
    qPagar = qPagar.eq('bu_id', buId) as typeof qPagar
    qReceber = qReceber.eq('bu_id', buId) as typeof qReceber
  }

  const [resPagar, resReceber] = await Promise.all([qPagar, qReceber])

  // Gerar 12 meses
  const meses: MargemMesItem[] = []
  for (let i = 0; i < 12; i++) {
    const d = new Date(agora.getFullYear(), agora.getMonth() - 11 + i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const label = `${MESES[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`

    // Receita realizada no mês (contas_receber)
    let receita = 0
    for (const cr of resReceber.data || []) {
      if (cr.data_prevista?.substring(0, 7) === key) {
        receita += STATUS_RECEBIDO.includes(cr.status) ? (cr.valor_recebido || cr.valor) : cr.valor
      }
    }

    // Custo realizado no mês (contas_pagar)
    let custo = 0
    for (const cp of resPagar.data || []) {
      if (cp.data_pagamento_desejada?.substring(0, 7) === key) {
        custo += cp.valor_pago || cp.valor
      }
    }

    const margem = receita - custo
    const margemPct = receita > 0 ? ((margem / receita) * 100) : 0

    meses.push({
      mes: label,
      mesKey: key,
      receita,
      custo,
      margem,
      margemPct: Math.round(margemPct * 10) / 10,
    })
  }

  return meses
}

function gerarMesesVazios(count: number): MargemMesItem[] {
  const agora = new Date()
  const meses: MargemMesItem[] = []
  for (let i = 0; i < count; i++) {
    const d = new Date(agora.getFullYear(), agora.getMonth() - (count - 1) + i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const label = `${MESES[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`
    meses.push({ mes: label, mesKey: key, receita: 0, custo: 0, margem: 0, margemPct: 0 })
  }
  return meses
}

// ─── Evolução de Faturamento (12 meses) ─────────────────

async function fetchEvolucaoFaturamento(buId: string | null): Promise<FaturamentoMesItem[]> {
  const agora = new Date()
  const inicio12 = new Date(agora.getFullYear(), agora.getMonth() - 11, 1)
  const dataInicio = formatISO(inicio12)
  const dataFim = formatISO(new Date(agora.getFullYear(), agora.getMonth() + 1, 0))

  let q = supabase
    .from('contas_receber')
    .select('valor, valor_recebido, status, data_prevista')
    .gte('data_prevista', dataInicio)
    .lte('data_prevista', dataFim)

  if (buId) q = q.eq('bu_id', buId) as typeof q

  const { data, error } = await q
  if (error) throw error

  const meses: FaturamentoMesItem[] = []
  for (let i = 0; i < 12; i++) {
    const d = new Date(agora.getFullYear(), agora.getMonth() - 11 + i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const label = `${MESES[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`

    let previsto = 0
    let realizado = 0

    for (const cr of data || []) {
      if (cr.data_prevista?.substring(0, 7) === key) {
        previsto += cr.valor || 0
        if (STATUS_RECEBIDO.includes(cr.status)) {
          realizado += cr.valor_recebido || cr.valor || 0
        }
      }
    }

    meses.push({ mes: label, mesKey: key, previsto, realizado })
  }

  return meses
}

// ─── Hooks: Comparativos + Tendências ───────────────────

export function useDashboardKPIsComparativo(buId: string | null) {
  return useQuery({
    queryKey: ['dashboard-kpis-comparativo', buId],
    queryFn: () => fetchKPIsComparativo(buId),
    refetchInterval: 5 * 60 * 1000,
  })
}

export function useDashboardTendenciaMargem(buId: string | null) {
  return useQuery({
    queryKey: ['dashboard-tendencia-margem', buId],
    queryFn: () => fetchTendenciaMargem(buId),
  })
}

export function useDashboardEvolucaoFaturamento(buId: string | null) {
  return useQuery({
    queryKey: ['dashboard-evolucao-faturamento', buId],
    queryFn: () => fetchEvolucaoFaturamento(buId),
  })
}
