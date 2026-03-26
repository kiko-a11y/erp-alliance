import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { DREProjetoData } from '@/modules/dre/useDRE'
import type { ProjetoReceita, FormaFaturamento } from '@/types'
import { calcTotal } from '@/modules/projetos/useOrcamento'
import { calcNsco, FORMA_FATURAMENTO_LABELS } from '@/modules/projetos/nscoCalc'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ─── Types ──────────────────────────────────────────────

export interface TopFornecedor {
  nome: string
  contratado: number   // centavos — soma do realizado no orçamento
  pago: number         // centavos — soma de contas_pagar pagas + baixa_direta
}

export interface ContasPagarResumo {
  total: number
  pago: number
  pendente: number
  vencido: number
  count: number
  proximosVencimentos: { descricao: string; valor: number; vencimento: string; fornecedor?: string }[]
}

export interface ContasReceberResumo {
  total: number
  recebido: number
  pendente: number
  count: number
  proximosRecebimentos: { descricao: string; valor: number; data_prevista: string }[]
}

export interface NscoFaturamentoItem {
  forma: string
  label: string
  totalBase: number
  fee: number
  imposto: number
  valorFinal: number
}

export interface CustoGrupoItem {
  nome: string
  orcado: number
  realizado: number
  pago: number
}

export interface NscoMargemData {
  valorFinalCliente: number // total cobrado do cliente (base + fee + imposto cobrado)
  custoFornecedores: number // total base dos fornecedores
  totalFee: number
  totalImpostoCobrado: number // imposto cobrado do cliente (23.61%)
  totalSaving: number
  impostoRealPago: number   // imposto efetivo: fee × imposto_real_percentual
  margemInterna: number     // margem de fornecedores internos
  margemNsco: number        // valorFinal - custoFornecedores - impostoReal + margemInterna + saving
}

export interface ProjetoInfo {
  id: string
  nome: string
  cliente?: string
  bu_nome?: string
  tipo_bu?: string
  status: string
  data_inicio?: string
  data_fim?: string
  fee_percentual?: number | null
  imposto_percentual?: number | null
  imposto_real_percentual?: number | null
  bu_id?: string
  cliente_id?: string
}

export interface SocioInfo {
  nome: string
  tipo: string
  percentual: number // basis points
}

export interface SubgrupoCusto {
  nome: string
  grupo: string
  orcado: number
  realizado: number
}

export interface CustoPorData {
  dataId: string
  data: string
  peso: number | null
  alocado: number
  fixoRateado: number
  total: number
  receitaBilheteria: number
  receitaBar: number
  receitaRateada: number
  receitaTotal: number
  margem: number
}

export interface ResumoGeral {
  receitasOrcado: number
  receitasRealizado: number
  despesasOrcado: number
  despesasRealizado: number
  margemOrcado: number
  margemRealizado: number
  pctMargemOrcado: number
  pctMargemRealizado: number
  pessoasPrevisto: number
  pessoasRealizado: number
  patrocinioOrcado: number
  patrocinioRealizado: number
  custosInternosOrcado: number
  custosInternosRealizado: number
  nasalaPercentual: number // basis points (10000 = 100%)
  temSocios: boolean
  margemNasalaOrcado: number
  margemNasalaRealizado: number
  margemNasalaMaisInternosOrcado: number
  margemNasalaMaisInternosRealizado: number
  // CMV Bar
  receitaBar: number
  cmvBar: number
  pctCmvBar: number
  custoTotalAB: number
  pctCustoABBar: number
  temAB: boolean
}

export interface ProjetoDashboardData {
  projeto: ProjetoInfo
  dre: DREProjetoData
  receitas: ProjetoReceita[]
  custosGrupos: CustoGrupoItem[]
  topFornecedores: TopFornecedor[]
  contasPagar: ContasPagarResumo
  contasReceber: ContasReceberResumo
  nscoBreakdown: NscoFaturamentoItem[] | null
  nscoMargem: NscoMargemData | null
  // Novos dados para dashboard expandido
  resumo: ResumoGeral
  socios: SocioInfo[]
  subgruposCusto: SubgrupoCusto[]
  custosPorData: CustoPorData[]
  multiplasDatas: boolean
}

// ─── Status constants ───────────────────────────────────

const STATUS_PAGO = ['pago', 'parcial', 'conciliado']

// ─── Fetch DRE (inline — reuses same logic as useDRE.ts fetchDREProjeto) ─

// We import useDRE's fetchDREProjeto indirectly by calling the same queries.
// To avoid coupling, we replicate the DRE fetch inline, which also avoids
// exporting the internal function from useDRE.ts.

async function fetchDREForDashboard(projetoId: string): Promise<DREProjetoData> {
  const [resProjeto, resReceitas, resItens, resGrupos, resPagos, resPagosInterno, resLei] = await Promise.all([
    db.from('projetos')
      .select('id, nome, status, clientes(razao_social), business_units(nome)')
      .eq('id', projetoId)
      .single(),
    db.from('projeto_receitas')
      .select('tipo_receita, descricao, valor_previsto, valor_realizado')
      .eq('projeto_id', projetoId)
      .order('created_at'),
    db.from('projeto_itens_orcamento')
      .select('id, grupo_id, subgrupo_id, qtd_orcado, dias_orcado, valor_unitario_orcado, qtd_realizado, dias_realizado, valor_unitario_realizado, descricao, projeto_subgrupos(nome), fornecedores(is_interno, razao_social)')
      .eq('projeto_id', projetoId)
      .eq('is_template_row', false),
    db.from('projeto_grupos')
      .select('id, numero, nome, ordem')
      .eq('projeto_id', projetoId)
      .order('ordem'),
    db.from('contas_pagar')
      .select('projeto_subgrupo_id, valor_pago, projeto_subgrupos(grupo_id)')
      .eq('projeto_id', projetoId)
      .in('status', STATUS_PAGO),
    db.from('contas_pagar')
      .select('item_orcamento_id, valor, valor_pago, status')
      .eq('projeto_id', projetoId)
      .not('item_orcamento_id', 'is', null),
    db.from('projetos_lei')
      .select('id, nome, valor_aprovado')
      .eq('projeto_id', projetoId),
  ])

  if (resProjeto.error) throw resProjeto.error

  const projeto = resProjeto.data
  const receitas = resReceitas.data || []
  const itens = resItens.data || []
  const grupos = (resGrupos.data || []) as { id: string; numero: number; nome: string; ordem: number }[]
  const pagos = resPagos.data || []
  const pagosInterno = resPagosInterno.data || []
  const leis = resLei.data || []

  let totalReceitasOrcado = 0
  let totalReceitasRealizado = 0
  const linhas: DREProjetoData['linhas'] = []

  linhas.push({ label: 'RECEITAS', nivel: 0, tipo: 'receita', valores: [0, 0] })

  for (const r of receitas as { tipo_receita: string; descricao?: string; valor_previsto: number; valor_realizado: number }[]) {
    const orcado = r.valor_previsto || 0
    const realizado = r.valor_realizado || 0
    totalReceitasOrcado += orcado
    totalReceitasRealizado += realizado
    linhas.push({
      label: r.tipo_receita + (r.descricao ? ` — ${r.descricao}` : ''),
      nivel: 1, tipo: 'receita', valores: [orcado, realizado],
    })
  }

  // Adicionar receitas de Lei de Incentivo ao previsto
  for (const lei of leis as { id: string; nome: string; valor_aprovado: number }[]) {
    const valorLei = lei.valor_aprovado || 0
    if (valorLei > 0) {
      totalReceitasOrcado += valorLei
      linhas.push({
        label: `Lei Inc. — ${lei.nome}`,
        nivel: 1, tipo: 'receita', valores: [valorLei, 0],
      })
    }
  }

  linhas.push({ label: 'TOTAL RECEITAS', nivel: 0, tipo: 'total', valores: [totalReceitasOrcado, totalReceitasRealizado], destaque: true })

  let totalCustosOrcado = 0
  let totalCustosRealizado = 0
  let totalCustosPago = 0

  const pagosPorGrupo = new Map<string, number>()
  const pagosPorSubgrupo = new Map<string, number>()
  for (const p of pagos as { projeto_subgrupo_id: string; valor_pago: number; projeto_subgrupos: { grupo_id: string } | null }[]) {
    const grupoId = p.projeto_subgrupos?.grupo_id
    if (!grupoId) continue
    pagosPorGrupo.set(grupoId, (pagosPorGrupo.get(grupoId) || 0) + (p.valor_pago || 0))
    const subId = p.projeto_subgrupo_id || 'sem-subgrupo'
    pagosPorSubgrupo.set(subId, (pagosPorSubgrupo.get(subId) || 0) + (p.valor_pago || 0))
  }

  linhas.push({ label: 'CUSTOS', nivel: 0, tipo: 'custo', valores: [0, 0, 0] })

  for (const grupo of grupos) {
    const grupoItens = (itens as any[]).filter((i: any) => i.grupo_id === grupo.id)
    let grupoOrcado = 0
    let grupoRealizado = 0
    for (const item of grupoItens) {
      grupoOrcado += calcTotal(Number(item.qtd_orcado) || 0, Number(item.dias_orcado) || 0, Number(item.valor_unitario_orcado) || 0)
      grupoRealizado += calcTotal(Number(item.qtd_realizado) || 0, Number(item.dias_realizado) || 0, Number(item.valor_unitario_realizado) || 0)
    }
    const grupoPago = pagosPorGrupo.get(grupo.id) || 0
    totalCustosOrcado += grupoOrcado
    totalCustosRealizado += grupoRealizado
    totalCustosPago += grupoPago

    // Grupo line (expandable)
    const grupoLineId = `grupo-${grupo.id}`
    linhas.push({
      label: `${grupo.numero}. ${grupo.nome}`,
      nivel: 1,
      tipo: 'custo',
      valores: [grupoOrcado, grupoRealizado, grupoPago],
      expandable: true,
      id: grupoLineId,
    })

    // Get unique subgrupos within this grupo
    const subgrupoMap = new Map<string, { nome: string; itens: any[]; orcado: number; realizado: number }>()
    for (const item of grupoItens) {
      const subId = item.subgrupo_id || 'sem-subgrupo'
      const subNome = item.projeto_subgrupos?.nome || 'Sem subgrupo'
      if (!subgrupoMap.has(subId)) {
        subgrupoMap.set(subId, { nome: subNome, itens: [], orcado: 0, realizado: 0 })
      }
      const sub = subgrupoMap.get(subId)!
      const itemOrcado = calcTotal(Number(item.qtd_orcado) || 0, Number(item.dias_orcado) || 0, Number(item.valor_unitario_orcado) || 0)
      const itemRealizado = calcTotal(Number(item.qtd_realizado) || 0, Number(item.dias_realizado) || 0, Number(item.valor_unitario_realizado) || 0)
      sub.orcado += itemOrcado
      sub.realizado += itemRealizado
      sub.itens.push(item)
    }

    for (const [subId, sub] of subgrupoMap) {
      const subgrupoLineId = `sub-${subId}`
      const subPago = pagosPorSubgrupo.get(subId) || 0

      // Subgrupo line (expandable, hidden by default)
      linhas.push({
        label: sub.nome,
        nivel: 2,
        tipo: 'custo',
        valores: [sub.orcado, sub.realizado, subPago],
        expandable: true,
        id: subgrupoLineId,
        parentId: grupoLineId,
      })

      // Item detail lines (hidden by default)
      for (const item of sub.itens) {
        const itemOrcado = calcTotal(Number(item.qtd_orcado) || 0, Number(item.dias_orcado) || 0, Number(item.valor_unitario_orcado) || 0)
        const itemRealizado = calcTotal(Number(item.qtd_realizado) || 0, Number(item.dias_realizado) || 0, Number(item.valor_unitario_realizado) || 0)
        const fornecedor = item.fornecedores?.razao_social || ''
        const desc = item.descricao || ''
        const itemLabel = [fornecedor, desc].filter(Boolean).join(' — ') || 'Item sem descricao'

        linhas.push({
          label: itemLabel,
          nivel: 3,
          tipo: 'custo',
          valores: [itemOrcado, itemRealizado, 0],
          parentId: subgrupoLineId,
        })
      }
    }
  }

  linhas.push({ label: 'TOTAL CUSTOS', nivel: 0, tipo: 'total', valores: [totalCustosOrcado, totalCustosRealizado, totalCustosPago], destaque: true })

  // Margem interna
  const itensInternos = (itens as { id: string; fornecedores: { is_interno: boolean } | null; qtd_orcado: number; dias_orcado: number; valor_unitario_orcado: number; qtd_realizado: number; dias_realizado: number; valor_unitario_realizado: number }[]).filter((i) => i.fornecedores?.is_interno === true)
  const itensInternosIds = new Set(itensInternos.map((i) => i.id))

  let custoInternoCobrado = 0
  for (const item of itensInternos) {
    const real = calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado)
    custoInternoCobrado += real > 0 ? real : calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado)
  }

  let custoInternoReal = 0
  for (const cp of pagosInterno as { item_orcamento_id: string; valor: number; valor_pago: number; status: string }[]) {
    if (itensInternosIds.has(cp.item_orcamento_id)) {
      custoInternoReal += STATUS_PAGO.includes(cp.status) ? (cp.valor_pago || cp.valor) : cp.valor
    }
  }

  const margemInterna = custoInternoCobrado - custoInternoReal
  const margemOrcada = totalReceitasOrcado - totalCustosOrcado
  const margemRealizada = totalReceitasRealizado - totalCustosRealizado

  linhas.push({ label: 'MARGEM LIQUIDA', nivel: 0, tipo: 'margem', valores: [margemOrcada, margemRealizada], destaque: true })

  return {
    projeto: {
      id: projeto.id,
      nome: projeto.nome,
      cliente: (projeto.clientes as { razao_social: string } | null)?.razao_social,
      bu: (projeto.business_units as { nome: string } | null)?.nome,
      status: projeto.status,
    },
    linhas,
    totalReceitasOrcado, totalReceitasRealizado,
    totalCustosOrcado, totalCustosRealizado, totalCustosPago,
    margemOrcada, margemRealizada,
    custoInternoCobrado, custoInternoReal, margemInterna,
  }
}

// ─── Main fetch ─────────────────────────────────────────

async function fetchProjetoDashboard(projetoId: string): Promise<ProjetoDashboardData> {
  // 1. DRE data
  const dre = await fetchDREForDashboard(projetoId)

  // 2. Projeto full info
  const { data: projFull } = await db
    .from('projetos')
    .select('id, nome, status, data_inicio, data_fim, fee_percentual, imposto_percentual, imposto_real_percentual, bu_id, cliente_id, clientes(razao_social), business_units(nome, tipo_bu)')
    .eq('id', projetoId)
    .single()

  const projetoInfo: ProjetoInfo = {
    id: projFull.id,
    nome: projFull.nome,
    cliente: projFull.clientes?.razao_social,
    bu_nome: projFull.business_units?.nome,
    tipo_bu: projFull.business_units?.tipo_bu,
    status: projFull.status,
    data_inicio: projFull.data_inicio,
    data_fim: projFull.data_fim,
    fee_percentual: projFull.fee_percentual,
    imposto_percentual: projFull.imposto_percentual,
    bu_id: projFull.bu_id,
    cliente_id: projFull.cliente_id,
    imposto_real_percentual: projFull.imposto_real_percentual,
  }

  // 3. Receitas
  const { data: receitasRaw } = await db
    .from('projeto_receitas')
    .select('*')
    .eq('projeto_id', projetoId)
    .order('created_at')

  const receitas = (receitasRaw ?? []) as ProjetoReceita[]

  // 4. Custos por grupo (extrair do DRE linhas)
  const custosGrupos: CustoGrupoItem[] = dre.linhas
    .filter(l => l.tipo === 'custo' && l.nivel === 1)
    .map(l => ({
      nome: l.label,
      orcado: l.valores[0] || 0,
      realizado: l.valores[1] || 0,
      pago: l.valores[2] || 0,
    }))
    .filter(g => g.orcado > 0 || g.realizado > 0 || g.pago > 0)
    .sort((a, b) => b.realizado - a.realizado)

  // 5-8: Parallel fetches for additional data
  const hoje = new Date().toISOString().split('T')[0]

  const [resFornecedoresOrc, resCPPorFornecedor, resCPTotal, resCPPendentes, resCPVencidas, resCPProximos, resCR, resCRProximos, resItensNsco] = await Promise.all([
    // Top fornecedores — itens de orçamento com realizado
    db.from('projeto_itens_orcamento')
      .select('fornecedor_id, qtd_realizado, dias_realizado, valor_unitario_realizado, baixa_direta, fornecedores(razao_social)')
      .eq('projeto_id', projetoId)
      .eq('is_template_row', false)
      .not('fornecedor_id', 'is', null),
    // Contas a pagar — valor_pago por fornecedor
    db.from('contas_pagar')
      .select('fornecedor_id, valor_pago')
      .eq('projeto_id', projetoId)
      .in('status', STATUS_PAGO)
      .not('fornecedor_id', 'is', null),
    // Contas a pagar — totais
    db.from('contas_pagar')
      .select('valor, valor_pago, status')
      .eq('projeto_id', projetoId),
    // Contas a pagar — pendentes count
    db.from('contas_pagar')
      .select('id', { count: 'exact', head: true })
      .eq('projeto_id', projetoId)
      .not('status', 'in', '(pago,conciliado)'),
    // Contas a pagar — vencidas
    db.from('contas_pagar')
      .select('valor, valor_pago')
      .eq('projeto_id', projetoId)
      .not('status', 'in', '(pago,conciliado)')
      .lt('data_vencimento', hoje),
    // Contas a pagar — próximos vencimentos
    db.from('contas_pagar')
      .select('descricao, valor, data_vencimento, fornecedores(razao_social)')
      .eq('projeto_id', projetoId)
      .not('status', 'in', '(pago,conciliado)')
      .gte('data_vencimento', hoje)
      .order('data_vencimento', { ascending: true })
      .limit(5),
    // Contas a receber
    db.from('contas_receber')
      .select('valor, valor_recebido, status')
      .eq('projeto_id', projetoId),
    // Contas a receber — próximos
    db.from('contas_receber')
      .select('descricao, valor, data_prevista')
      .eq('projeto_id', projetoId)
      .not('status', 'in', '(recebido,conciliado)')
      .order('data_prevista', { ascending: true })
      .limit(5),
    // nSco itens de orçamento (inclui saving)
    projetoInfo.tipo_bu === 'nsco'
      ? db.from('projeto_itens_orcamento')
          .select('forma_faturamento, qtd_realizado, dias_realizado, valor_unitario_realizado, qtd_orcado, dias_orcado, valor_unitario_orcado, tem_saving, saving_valor')
          .eq('projeto_id', projetoId)
          .eq('is_template_row', false)
      : Promise.resolve({ data: null }),
  ])

  // ─ Top Fornecedores (baseado no orçamento realizado)
  const fornMap = new Map<string, { nome: string; contratado: number; pago: number }>()

  // 1) Agregar contratado (realizado) por fornecedor a partir dos itens de orçamento
  for (const item of (resFornecedoresOrc.data ?? []) as { fornecedor_id: string; qtd_realizado: number; dias_realizado: number; valor_unitario_realizado: number; baixa_direta?: boolean; fornecedores: { razao_social: string } | null }[]) {
    const total = calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado)
    if (total <= 0) continue
    const nome = item.fornecedores?.razao_social ?? 'Sem nome'
    const existing = fornMap.get(item.fornecedor_id) ?? { nome, contratado: 0, pago: 0 }
    existing.contratado += total
    // Se tem baixa_direta, considerar como pago
    if (item.baixa_direta) {
      existing.pago += total
    }
    fornMap.set(item.fornecedor_id, existing)
  }

  // 2) Somar valor_pago das contas_pagar por fornecedor
  for (const cp of (resCPPorFornecedor.data ?? []) as { fornecedor_id: string; valor_pago: number }[]) {
    const existing = fornMap.get(cp.fornecedor_id)
    if (existing) {
      existing.pago += cp.valor_pago || 0
    }
  }

  const topFornecedores = Array.from(fornMap.values())
    .sort((a, b) => b.contratado - a.contratado)
    .slice(0, 10)

  // ─ Contas a Pagar
  let cpTotal = 0, cpPago = 0
  for (const cp of (resCPTotal.data ?? []) as { valor: number; valor_pago: number; status: string }[]) {
    cpTotal += cp.valor || 0
    cpPago += cp.valor_pago || 0
  }
  let cpVencido = 0
  for (const cp of (resCPVencidas.data ?? []) as { valor: number; valor_pago: number }[]) {
    cpVencido += (cp.valor || 0) - (cp.valor_pago || 0)
  }
  const contasPagar: ContasPagarResumo = {
    total: cpTotal,
    pago: cpPago,
    pendente: cpTotal - cpPago,
    vencido: cpVencido,
    count: resCPPendentes.count ?? 0,
    proximosVencimentos: ((resCPProximos.data ?? []) as { descricao: string; valor: number; data_vencimento: string; fornecedores: { razao_social: string } | null }[]).map(cp => ({
      descricao: cp.descricao,
      valor: cp.valor,
      vencimento: cp.data_vencimento,
      fornecedor: cp.fornecedores?.razao_social,
    })),
  }

  // ─ Contas a Receber
  let crTotal = 0, crRecebido = 0, crPendenteCount = 0
  for (const cr of (resCR.data ?? []) as { valor: number; valor_recebido: number; status: string }[]) {
    crTotal += cr.valor || 0
    crRecebido += cr.valor_recebido || 0
    if (!['recebido', 'conciliado'].includes(cr.status)) crPendenteCount++
  }
  const contasReceber: ContasReceberResumo = {
    total: crTotal,
    recebido: crRecebido,
    pendente: crTotal - crRecebido,
    count: crPendenteCount,
    proximosRecebimentos: ((resCRProximos.data ?? []) as { descricao: string; valor: number; data_prevista: string }[]).map(cr => ({
      descricao: cr.descricao,
      valor: cr.valor,
      data_prevista: cr.data_prevista,
    })),
  }

  // ─ nSco Breakdown + Margem nSco
  let nscoBreakdown: NscoFaturamentoItem[] | null = null
  let nscoMargem: NscoMargemData | null = null
  if (projetoInfo.tipo_bu === 'nsco' && resItensNsco.data) {
    const byForma = new Map<string, { totalBase: number; fee: number; imposto: number; valorFinal: number }>()
    let totalFeeNsco = 0
    let totalSaving = 0

    for (const item of resItensNsco.data as { forma_faturamento: FormaFaturamento | null; qtd_realizado: number; dias_realizado: number; valor_unitario_realizado: number; qtd_orcado: number; dias_orcado: number; valor_unitario_orcado: number; tem_saving?: boolean; saving_valor?: number }[]) {
      const forma = item.forma_faturamento || 'pagamento_direto'
      let total = calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado)
      if (total === 0) total = calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado)
      if (total === 0) continue

      const calc = calcNsco({
        valorTotal: total,
        formaFaturamento: forma,
        feePercentual: projetoInfo.fee_percentual ?? 0,
        impostoPercentual: projetoInfo.imposto_percentual ?? 0,
      })

      totalFeeNsco += calc.feeAmount

      const existing = byForma.get(forma) ?? { totalBase: 0, fee: 0, imposto: 0, valorFinal: 0 }
      existing.totalBase += calc.valorTotal
      existing.fee += calc.feeAmount
      existing.imposto += calc.impostoAmount
      existing.valorFinal += calc.valorFinal
      byForma.set(forma, existing)

      // Somar saving
      if (item.tem_saving && item.saving_valor) {
        totalSaving += item.saving_valor
      }
    }

    nscoBreakdown = Array.from(byForma.entries()).map(([forma, vals]) => ({
      forma,
      label: FORMA_FATURAMENTO_LABELS[forma as FormaFaturamento] ?? forma,
      ...vals,
    }))

    // Calcular margem nSco
    // Fórmula correta:
    // Margem = Valor Final Cliente - Custo Fornecedores - (Fee × Imposto Real %) + Margem Interna + Saving
    const nscoTotalFinal = nscoBreakdown.reduce((s, n) => s + n.valorFinal, 0)
    const nscoTotalBase = nscoBreakdown.reduce((s, n) => s + n.totalBase, 0)
    const nscoTotalImpostoCobrado = nscoBreakdown.reduce((s, n) => s + n.imposto, 0)
    const impostoRealPct = projetoInfo.imposto_real_percentual ?? 12
    // Imposto real incide APENAS sobre o fee (não sobre o valor final)
    const impostoRealPago = Math.round(totalFeeNsco * impostoRealPct / 100)
    const margemInternaNsco = dre.margemInterna || 0

    nscoMargem = {
      valorFinalCliente: nscoTotalFinal,
      custoFornecedores: nscoTotalBase,
      totalFee: totalFeeNsco,
      totalImpostoCobrado: nscoTotalImpostoCobrado,
      totalSaving: totalSaving,
      impostoRealPago,
      margemInterna: margemInternaNsco,
      margemNsco: nscoTotalFinal - nscoTotalBase - impostoRealPago + margemInternaNsco + totalSaving,
    }
  }

  // ─ Dados extras: sócios, subgrupos, datas, CMV, pessoas
  const [resSocios, resItensExtra, resDatas, resProjMulti] = await Promise.all([
    db.from('projeto_socios').select('nome, tipo, percentual').eq('projeto_id', projetoId).order('ordem'),
    db.from('projeto_itens_orcamento')
      .select('grupo_id, subgrupo_id, projeto_data_id, qtd_orcado, dias_orcado, valor_unitario_orcado, qtd_realizado, dias_realizado, valor_unitario_realizado, fornecedores(is_interno), projeto_subgrupos(nome, projeto_grupos(nome))')
      .eq('projeto_id', projetoId).eq('is_template_row', false),
    db.from('projeto_datas').select('id, data, ordem, peso, receita_bilheteria, receita_bar').eq('projeto_id', projetoId).order('data'),
    db.from('projetos').select('multiplas_datas, tem_socios_externos').eq('id', projetoId).single(),
  ])

  const socios: SocioInfo[] = ((resSocios.data ?? []) as any[]).map(s => ({ nome: s.nome, tipo: s.tipo, percentual: s.percentual }))
  const multiplasDatas = resProjMulti.data?.multiplas_datas ?? false
  const temSocios = resProjMulti.data?.tem_socios_externos ?? false

  // naSala% = 10000 - soma dos sócios externos
  const somaSociosExternos = socios.filter(s => s.tipo === 'externo').reduce((s, sc) => s + sc.percentual, 0)
  const nasalaPercentual = temSocios ? 10000 - somaSociosExternos : 10000

  // Pessoas (das receitas tipo público)
  let pessoasPrevisto = 0, pessoasRealizado = 0
  for (const r of receitas) {
    const det = r.detalhes as any
    if (det?.tipo === 'publico') {
      pessoasPrevisto += det.previsto?.pessoas || 0
      pessoasRealizado += det.realizado?.pessoas || 0
    }
  }

  // Patrocínio
  let patrocinioOrcado = 0, patrocinioRealizado = 0
  for (const r of receitas) {
    const det = r.detalhes as any
    if (det?.tipo === 'patrocinio' || (r.tipo_receita || '').toLowerCase().includes('patrocin')) {
      patrocinioOrcado += r.valor_previsto || 0
      patrocinioRealizado += r.valor_realizado || 0
    }
  }

  // Custos internos e subgrupos
  let custosInternosOrcado = 0, custosInternosRealizado = 0
  const subgrupoMap = new Map<string, { nome: string; grupo: string; orcado: number; realizado: number }>()

  for (const item of (resItensExtra.data ?? []) as any[]) {
    const orc = calcTotal(item.qtd_orcado || 0, item.dias_orcado || 0, item.valor_unitario_orcado || 0)
    const real = calcTotal(item.qtd_realizado || 0, item.dias_realizado || 0, item.valor_unitario_realizado || 0)

    if (item.fornecedores?.is_interno) {
      custosInternosOrcado += orc
      custosInternosRealizado += real
    }

    const subNome = item.projeto_subgrupos?.nome || 'Outros'
    const grupoNome = item.projeto_subgrupos?.projeto_grupos?.nome || 'Outros'
    const key = `${grupoNome}::${subNome}`
    const existing = subgrupoMap.get(key) ?? { nome: subNome, grupo: grupoNome, orcado: 0, realizado: 0 }
    existing.orcado += orc
    existing.realizado += real
    subgrupoMap.set(key, existing)
  }

  const subgruposCusto = Array.from(subgrupoMap.values())
    .filter(s => s.orcado > 0 || s.realizado > 0)
    .sort((a, b) => b.realizado - a.realizado)

  // CMV de Bar
  let receitaBar = 0
  for (const r of receitas) {
    if ((r.tipo_receita || '').toLowerCase().includes('bar')) {
      receitaBar += r.valor_realizado || 0
    }
  }

  let cmvBar = 0, custoTotalAB = 0
  const temAB = subgruposCusto.some(s => s.grupo.toLowerCase().includes('a&b') || s.grupo.toLowerCase().includes('a & b'))
  for (const s of subgruposCusto) {
    const grupoLower = s.grupo.toLowerCase()
    if (grupoLower.includes('a&b') || grupoLower.includes('a & b')) {
      custoTotalAB += s.realizado
      if (s.nome.toLowerCase().includes('cmv')) {
        cmvBar += s.realizado
      }
    }
  }

  // Custos por data (se múltiplas datas)
  const datas = (resDatas.data ?? []) as { id: string; data: string; ordem: number; peso: number | null; receita_bilheteria: number | null; receita_bar: number | null }[]
  const custosPorData: CustoPorData[] = []
  if (multiplasDatas && datas.length > 0) {
    let custoFixoTotal = 0
    const porData = new Map<string, number>()
    for (const d of datas) porData.set(d.id, 0)

    for (const item of (resItensExtra.data ?? []) as any[]) {
      const real = calcTotal(item.qtd_realizado || 0, item.dias_realizado || 0, item.valor_unitario_realizado || 0)
      const val = real > 0 ? real : calcTotal(item.qtd_orcado || 0, item.dias_orcado || 0, item.valor_unitario_orcado || 0)
      if (item.projeto_data_id && porData.has(item.projeto_data_id)) {
        porData.set(item.projeto_data_id, (porData.get(item.projeto_data_id) || 0) + val)
      } else {
        custoFixoTotal += val
      }
    }

    // Verificar se alguma data tem peso definido
    const temPesos = datas.some((d) => d.peso != null && d.peso > 0)
    const totalPesos = temPesos ? datas.reduce((s, d) => s + (d.peso || 0), 0) : 0

    // Separar receitas que têm dados por data vs receitas rateáveis
    const receitasPorDataTipos = new Set(['Bilheteria', 'Venda Bar', 'Venda de Bar', 'Bar', 'Venda Food'])
    const receitaTotalRateavel = (receitas as any[])
      .filter((r: any) => !receitasPorDataTipos.has(r.tipo_receita))
      .reduce((s: number, r: any) => s + (r.valor_realizado || 0), 0)

    // Construir mapa de receita por data a partir dos detalhes das receitas
    const bilheteriaPorData = new Map<string, number>()
    const barFoodPorData = new Map<string, number>()
    for (const r of receitas as any[]) {
      if (!receitasPorDataTipos.has(r.tipo_receita)) continue
      const porDataArr = r.detalhes?.por_data || []
      for (const pd of porDataArr) {
        const val = (pd.pessoas_real || 0) * (pd.tm_real || 0)
        if (r.tipo_receita === 'Bilheteria') {
          bilheteriaPorData.set(pd.data_id, (bilheteriaPorData.get(pd.data_id) || 0) + val)
        } else {
          barFoodPorData.set(pd.data_id, (barFoodPorData.get(pd.data_id) || 0) + val)
        }
      }
    }

    for (const d of datas) {
      const alocado = porData.get(d.id) || 0
      const receitaBilheteria = bilheteriaPorData.get(d.id) || (d.receita_bilheteria || 0)
      const receitaBar = barFoodPorData.get(d.id) || (d.receita_bar || 0)
      let fixoRateado: number
      let receitaRateada: number

      if (temPesos && totalPesos > 0) {
        const fator = (d.peso || 0) / totalPesos
        fixoRateado = Math.round(custoFixoTotal * fator)
        receitaRateada = Math.round(receitaTotalRateavel * fator)
      } else {
        fixoRateado = datas.length > 0 ? Math.round(custoFixoTotal / datas.length) : 0
        receitaRateada = datas.length > 0 ? Math.round(receitaTotalRateavel / datas.length) : 0
      }

      const custoTotal = alocado + fixoRateado
      const receitaTotal = receitaBilheteria + receitaBar + receitaRateada
      const margem = receitaTotal - custoTotal

      custosPorData.push({
        dataId: d.id,
        data: d.data,
        peso: d.peso,
        alocado,
        fixoRateado,
        total: custoTotal,
        receitaBilheteria,
        receitaBar,
        receitaRateada,
        receitaTotal,
        margem,
      })
    }
  }

  // Margem naSala
  const margemNasalaOrcado = temSocios ? Math.round(dre.margemOrcada * nasalaPercentual / 10000) : dre.margemOrcada
  const margemNasalaRealizado = temSocios ? Math.round(dre.margemRealizada * nasalaPercentual / 10000) : dre.margemRealizada

  const resumo: ResumoGeral = {
    receitasOrcado: dre.totalReceitasOrcado,
    receitasRealizado: dre.totalReceitasRealizado,
    despesasOrcado: dre.totalCustosOrcado,
    despesasRealizado: dre.totalCustosRealizado,
    margemOrcado: dre.margemOrcada,
    margemRealizado: dre.margemRealizada,
    pctMargemOrcado: dre.totalReceitasOrcado > 0 ? Math.round(dre.margemOrcada / dre.totalReceitasOrcado * 10000) / 100 : 0,
    pctMargemRealizado: dre.totalReceitasRealizado > 0 ? Math.round(dre.margemRealizada / dre.totalReceitasRealizado * 10000) / 100 : 0,
    pessoasPrevisto,
    pessoasRealizado,
    patrocinioOrcado,
    patrocinioRealizado,
    custosInternosOrcado,
    custosInternosRealizado,
    nasalaPercentual,
    temSocios,
    margemNasalaOrcado,
    margemNasalaRealizado,
    margemNasalaMaisInternosOrcado: margemNasalaOrcado + custosInternosOrcado,
    margemNasalaMaisInternosRealizado: margemNasalaRealizado + custosInternosRealizado,
    receitaBar,
    cmvBar,
    pctCmvBar: receitaBar > 0 ? Math.round(cmvBar / receitaBar * 10000) / 100 : 0,
    custoTotalAB,
    pctCustoABBar: receitaBar > 0 ? Math.round(custoTotalAB / receitaBar * 10000) / 100 : 0,
    temAB,
  }

  return {
    projeto: projetoInfo,
    dre,
    receitas,
    custosGrupos,
    topFornecedores,
    contasPagar,
    contasReceber,
    nscoBreakdown,
    nscoMargem,
    resumo,
    socios,
    subgruposCusto,
    custosPorData,
    multiplasDatas,
  }
}

// ─── Hook ───────────────────────────────────────────────

export function useProjetoDashboard(projetoId: string | undefined) {
  return useQuery({
    queryKey: ['projeto-dashboard', projetoId],
    queryFn: () => fetchProjetoDashboard(projetoId!),
    enabled: !!projetoId,
  })
}
