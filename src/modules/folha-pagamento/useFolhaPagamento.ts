import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Database type is placeholder until generated via Supabase CLI
const db = supabase as any

// ---------- Types ----------

export interface FolhaFilters {
  competencia?: string
  bu_id?: string
  status?: string
  page: number
  pageSize: number
}

interface FolhaListResult {
  data: any[]
  count: number
}

// ---------- Selects ----------

const FOLHA_LIST_SELECT = `
  *,
  business_units(nome)
`

const FOLHA_DETAIL_SELECT = `
  *,
  business_units(nome),
  folha_itens(*, funcionarios(nome, cpf, cargo))
`

// ---------- API functions ----------

async function fetchFolhasPagamento(filters: FolhaFilters): Promise<FolhaListResult> {
  const { competencia, bu_id, status, page, pageSize } = filters

  let query = db
    .from('folhas_pagamento')
    .select(FOLHA_LIST_SELECT, { count: 'exact' })

  if (competencia) {
    query = query.eq('competencia', competencia)
  }

  if (bu_id) {
    query = query.eq('bu_id', bu_id)
  }

  if (status) {
    query = query.eq('status', status)
  }

  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  query = query.order('created_at', { ascending: false }).range(from, to)

  const { data, error, count } = await query

  if (error) throw new Error(error.message)

  return {
    data: data ?? [],
    count: count ?? 0,
  }
}

async function fetchFolhaPagamento(id: string) {
  const { data, error } = await db
    .from('folhas_pagamento')
    .select(FOLHA_DETAIL_SELECT)
    .eq('id', id)
    .single()

  if (error) throw new Error(error.message)
  return data
}

async function deleteFolha(id: string): Promise<void> {
  const { data: folha, error: fetchError } = await db
    .from('folhas_pagamento')
    .select('status')
    .eq('id', id)
    .single()

  if (fetchError) throw new Error(fetchError.message)
  if (folha.status !== 'rascunho' && folha.status !== 'conferido') throw new Error('Só é possível excluir folhas com status rascunho ou conferido.')

  const { error: itensError } = await db
    .from('folha_itens')
    .delete()
    .eq('folha_id', id)

  if (itensError) throw new Error(itensError.message)

  const { error } = await db
    .from('folhas_pagamento')
    .delete()
    .eq('id', id)

  if (error) throw new Error(error.message)
}

// ---------- Cálculos de encargos, benefícios e provisões ----------

function calcEncargosProvisoes(func: any, salarioBruto: number) {
  const isSimples = func.regime_tributario === 'simples' || func.regime_tributario === 'mei'
  const isPJ = func.tipo_contrato === 'pj'

  // Benefícios
  const vt = func.vale_transporte || 0
  const vr = func.vale_refeicao || 0
  const va = func.vale_alimentacao || 0
  const planoSaude = func.plano_saude || 0
  const odonto = func.plano_odontologico || 0
  const seguroVida = func.seguro_vida || 0
  const homeOffice = func.auxilio_home_office || 0
  const gympass = func.gympass || 0
  const outros = func.outros_beneficios || 0
  const totalBeneficios = vt + vr + va + planoSaude + odonto + seguroVida + homeOffice + gympass + outros

  // Encargos
  const fgts = isPJ ? 0 : Math.round(salarioBruto * 0.08)
  const inssPatronal = (isPJ || isSimples) ? 0 : Math.round(salarioBruto * 0.20)
  const ratPerc = func.rat_percentual ?? 2.0
  const rat = (isPJ || isSimples) ? 0 : Math.round(salarioBruto * ratPerc / 100)
  const totalEncargos = fgts + inssPatronal + rat

  // Provisões
  const provisao13 = func.tem_decimo_terceiro ? Math.round(salarioBruto / 12) : 0
  const provisaoFerias = Math.round((salarioBruto + Math.round(salarioBruto / 3)) / 12)
  const fgts13 = isPJ ? 0 : Math.round(provisao13 * 0.08)
  const fgtsFerias = isPJ ? 0 : Math.round(provisaoFerias * 0.08)

  // Custo Total
  const custoTotal = salarioBruto + totalBeneficios + totalEncargos + provisao13 + provisaoFerias + fgts13 + fgtsFerias

  return {
    totalBeneficios,
    fgts,
    inssPatronal,
    rat,
    totalEncargos,
    provisao13,
    provisaoFerias,
    fgts13,
    fgtsFerias,
    custoTotal,
  }
}

async function createFolha(input: {
  competencia: string
  bu_id: string
  bu_ids?: string[] // para folha consolidada (ex: nSco BH + SP)
  userId: string
}): Promise<string> {
  const { competencia, bu_id, bu_ids, userId } = input

  const { data: folha, error: folhaError } = await db
    .from('folhas_pagamento')
    .insert({
      competencia,
      bu_id,
      status: 'rascunho',
      total_bruto: 0,
      total_liquido: 0,
      total_encargos: 0,
      total_beneficios: 0,
      created_by: userId,
    })
    .select()
    .single()

  if (folhaError) throw new Error(folhaError.message)

  // BUs a buscar funcionários dedicados
  const targetBuIds = bu_ids && bu_ids.length > 0 ? bu_ids : [bu_id]

  // 1. Buscar funcionários dedicados das BUs selecionadas
  const { data: funcionariosDedicados, error: funcError } = await db
    .from('funcionarios')
    .select('id, salario_bruto, tipo_contrato, regime_tributario, tem_decimo_terceiro, vale_transporte, vale_refeicao, vale_alimentacao, plano_saude, plano_odontologico, seguro_vida, auxilio_home_office, gympass, outros_beneficios, rat_percentual, rateio_bus')
    .in('bu_id', targetBuIds)
    .eq('ativo', true)

  if (funcError) throw new Error(funcError.message)

  // 2. Buscar funcionários da naSala que têm rateio para essas BUs
  const { data: buNaSala } = await db
    .from('business_units')
    .select('id')
    .ilike('nome', 'nasala')
    .limit(1)
    .single()

  let funcionariosRateados: any[] = []
  if (buNaSala) {
    const { data: nasalaFuncs } = await db
      .from('funcionarios')
      .select('id, salario_bruto, tipo_contrato, regime_tributario, tem_decimo_terceiro, vale_transporte, vale_refeicao, vale_alimentacao, plano_saude, plano_odontologico, seguro_vida, auxilio_home_office, gympass, outros_beneficios, rat_percentual, rateio_bus')
      .eq('bu_id', buNaSala.id)
      .eq('ativo', true)

    if (nasalaFuncs) {
      // Filtrar apenas quem tem rateio para alguma das BUs alvo
      funcionariosRateados = nasalaFuncs.filter((f: any) => {
        if (!f.rateio_bus || typeof f.rateio_bus !== 'object') return false
        return targetBuIds.some((bid: string) => (f.rateio_bus[bid] || 0) > 0)
      })
    }
  }

  const itens: any[] = []

  // Itens dos funcionários dedicados (100% do custo)
  for (const func of funcionariosDedicados ?? []) {
    const calc = calcEncargosProvisoes(func, func.salario_bruto)
    itens.push({
      folha_id: folha.id,
      funcionario_id: func.id,
      salario_bruto: func.salario_bruto,
      inss_desconto: 0,
      irrf_desconto: 0,
      vt_desconto: 0,
      outros_descontos: 0,
      fgts_empresa: calc.fgts,
      inss_patronal: calc.inssPatronal,
      vale_refeicao: func.vale_refeicao || 0,
      vale_transporte: func.vale_transporte || 0,
      plano_saude: func.plano_saude || 0,
      outros_beneficios: (func.vale_alimentacao || 0) + (func.plano_odontologico || 0) + (func.seguro_vida || 0) + (func.auxilio_home_office || 0) + (func.gympass || 0) + (func.outros_beneficios || 0),
    })
  }

  // Itens dos funcionários rateados (proporcional ao %)
  for (const func of funcionariosRateados) {
    // Somar percentuais de todas as BUs alvo para esse funcionário
    let totalPercent = 0
    for (const bid of targetBuIds) {
      totalPercent += func.rateio_bus[bid] || 0
    }
    if (totalPercent <= 0) continue

    const fator = totalPercent / 100
    const salarioRateado = Math.round(func.salario_bruto * fator)
    const calc = calcEncargosProvisoes(func, salarioRateado)

    itens.push({
      folha_id: folha.id,
      funcionario_id: func.id,
      salario_bruto: salarioRateado,
      inss_desconto: 0,
      irrf_desconto: 0,
      vt_desconto: 0,
      outros_descontos: 0,
      fgts_empresa: calc.fgts,
      inss_patronal: calc.inssPatronal,
      vale_refeicao: Math.round((func.vale_refeicao || 0) * fator),
      vale_transporte: Math.round((func.vale_transporte || 0) * fator),
      plano_saude: Math.round((func.plano_saude || 0) * fator),
      outros_beneficios: Math.round(((func.vale_alimentacao || 0) + (func.plano_odontologico || 0) + (func.seguro_vida || 0) + (func.auxilio_home_office || 0) + (func.gympass || 0) + (func.outros_beneficios || 0)) * fator),
    })
  }

  if (itens.length > 0) {
    const { error: itensError } = await db
      .from('folha_itens')
      .insert(itens)

    if (itensError) throw new Error(itensError.message)

    const totalBruto = itens.reduce((sum: number, i: any) => sum + i.salario_bruto, 0)
    const totalEncargos = itens.reduce((sum: number, i: any) => sum + i.fgts_empresa + i.inss_patronal, 0)
    const totalBeneficios = itens.reduce((sum: number, i: any) => sum + i.vale_refeicao + i.vale_transporte + i.plano_saude + (i.outros_beneficios || 0), 0)

    // Recalculate provisoes from source funcionarios
    let totalProvisao13 = 0
    let totalProvisaoFerias = 0
    let totalFgts13 = 0
    let totalFgtsFerias = 0
    let totalFgts = 0
    let totalInssPatronal = 0
    let totalRat = 0

    // All employees (dedicated + rateados)
    const allFuncs = [...(funcionariosDedicados ?? []), ...funcionariosRateados]
    for (const func of allFuncs) {
      const isRateado = funcionariosRateados.includes(func)
      let salario = func.salario_bruto
      if (isRateado) {
        let ratePercent = 0
        for (const bid of targetBuIds) {
          ratePercent += func.rateio_bus?.[bid] || 0
        }
        salario = Math.round(func.salario_bruto * ratePercent / 100)
      }
      const calc = calcEncargosProvisoes(func, salario)
      totalProvisao13 += calc.provisao13
      totalProvisaoFerias += calc.provisaoFerias
      totalFgts13 += calc.fgts13
      totalFgtsFerias += calc.fgtsFerias
      totalFgts += calc.fgts
      totalInssPatronal += calc.inssPatronal
      totalRat += calc.rat
    }

    const custoTotal = totalBruto + totalBeneficios + totalEncargos + totalProvisao13 + totalProvisaoFerias + totalFgts13 + totalFgtsFerias

    const { error: updateError } = await db
      .from('folhas_pagamento')
      .update({
        total_bruto: totalBruto,
        total_liquido: totalBruto,
        total_encargos: totalEncargos,
        total_beneficios: totalBeneficios,
        provisao_13: totalProvisao13,
        provisao_ferias: totalProvisaoFerias,
        provisao_fgts_13: totalFgts13,
        provisao_fgts_ferias: totalFgtsFerias,
        fgts: totalFgts,
        inss_patronal: totalInssPatronal,
        rat: totalRat,
        custo_total: custoTotal,
      })
      .eq('id', folha.id)

    if (updateError) throw new Error(updateError.message)
  }

  return folha.id
}

async function updateFolhaItem(input: {
  itemId: string
  data: Record<string, any>
}): Promise<void> {
  const { itemId, data: updateData } = input

  const { data: updated, error } = await db
    .from('folha_itens')
    .update(updateData)
    .eq('id', itemId)
    .select('folha_id')
    .single()

  if (error) throw new Error(error.message)

  const folhaId = updated.folha_id

  const { data: allItens, error: itensError } = await db
    .from('folha_itens')
    .select('salario_bruto, inss_desconto, irrf_desconto, vt_desconto, outros_descontos, salario_liquido, fgts_empresa, inss_patronal, vale_refeicao, vale_transporte, plano_saude, outros_beneficios')
    .eq('folha_id', folhaId)

  if (itensError) throw new Error(itensError.message)

  let totalBruto = 0
  let totalLiquido = 0
  let totalEncargos = 0
  let totalBeneficios = 0

  for (const item of allItens ?? []) {
    totalBruto += item.salario_bruto || 0
    totalLiquido += item.salario_liquido || 0
    totalEncargos += (item.fgts_empresa || 0) + (item.inss_patronal || 0)
    totalBeneficios += (item.vale_refeicao || 0) + (item.vale_transporte || 0) + (item.plano_saude || 0) + (item.outros_beneficios || 0)
  }

  const { error: updateError } = await db
    .from('folhas_pagamento')
    .update({
      total_bruto: totalBruto,
      total_liquido: totalLiquido,
      total_encargos: totalEncargos,
      total_beneficios: totalBeneficios,
    })
    .eq('id', folhaId)

  if (updateError) throw new Error(updateError.message)
}

const VALID_TRANSITIONS: Record<string, string[]> = {
  rascunho: ['conferido'],
  conferido: ['aprovado', 'rascunho'],
  aprovado: ['pago'],
}

async function atualizarStatusFolha(input: {
  folhaId: string
  novoStatus: string
  userId: string
}): Promise<void> {
  const { folhaId, novoStatus, userId } = input

  const { data: folha, error: fetchError } = await db
    .from('folhas_pagamento')
    .select('status')
    .eq('id', folhaId)
    .single()

  if (fetchError) throw new Error(fetchError.message)

  const allowed = VALID_TRANSITIONS[folha.status]
  if (!allowed || !allowed.includes(novoStatus)) {
    throw new Error(`Transição inválida: ${folha.status} → ${novoStatus}`)
  }

  const update: Record<string, any> = { status: novoStatus }

  if (novoStatus === 'aprovado') {
    update.aprovado_por = userId
    update.aprovado_em = new Date().toISOString()
  }

  const { error } = await db
    .from('folhas_pagamento')
    .update(update)
    .eq('id', folhaId)

  if (error) throw new Error(error.message)
}

function getDataPagamentoDesejada(competencia: string): string {
  const [year, month] = competencia.split('-').map(Number)
  let nextMonth = month + 1
  let nextYear = year
  if (nextMonth > 12) {
    nextMonth = 1
    nextYear += 1
  }
  const mm = String(nextMonth).padStart(2, '0')
  return `${nextYear}-${mm}-05`
}

function getLastDayOfMonth(competencia: string): string {
  const [year, month] = competencia.split('-').map(Number)
  const lastDay = new Date(year, month, 0).getDate()
  const mm = String(month).padStart(2, '0')
  return `${year}-${mm}-${String(lastDay).padStart(2, '0')}`
}

async function gerarContasPagarFolha(input: {
  folhaId: string
  userId: string
}): Promise<void> {
  const { folhaId, userId } = input

  const { data: folha, error: folhaError } = await db
    .from('folhas_pagamento')
    .select(FOLHA_DETAIL_SELECT)
    .eq('id', folhaId)
    .single()

  if (folhaError) throw new Error(folhaError.message)
  if (folha.status !== 'aprovado') throw new Error('Folha precisa estar aprovada para gerar contas a pagar.')

  const { data: fornecedorInterno, error: fornError } = await db
    .from('fornecedores')
    .select('id')
    .eq('is_interno', true)
    .limit(1)
    .single()

  if (fornError || !fornecedorInterno) throw new Error('Fornecedor interno não encontrado. Cadastre um fornecedor com is_interno=true.')

  const { data: planoContas, error: planoError } = await db
    .from('plano_contas_admin')
    .select('id, codigo')
    .in('codigo', ['ADM-002', 'ADM-003', 'ADM-004', 'ADM-005'])

  if (planoError) throw new Error(planoError.message)

  const planoMap = new Map<string, string>()
  for (const pc of planoContas ?? []) {
    planoMap.set(pc.codigo, pc.id)
  }

  const salarioPlanoId = planoMap.get('ADM-002')
  const beneficiosPlanoId = planoMap.get('ADM-003')
  const vtPlanoId = planoMap.get('ADM-004')
  const encargosPlanoId = planoMap.get('ADM-005')

  const dataPagamento = getDataPagamentoDesejada(folha.competencia)
  const dataVencimento = getLastDayOfMonth(folha.competencia)
  const itens = folha.folha_itens ?? []
  const linkRecords: Array<{ folha_id: string; conta_pagar_id: string; tipo: string }> = []

  for (const item of itens) {
    const funcNome = item.funcionarios?.nome ?? 'Funcionário'

    const { data: cp, error: cpError } = await db
      .from('contas_pagar')
      .insert({
        fornecedor_id: fornecedorInterno.id,
        bu_id: folha.bu_id,
        plano_contas_admin_id: salarioPlanoId,
        descricao: `Salário ${folha.competencia} - ${funcNome}`,
        valor: item.salario_liquido,
        quantidade: 1,
        valor_unitario: item.salario_liquido,
        status: 'pendente',
        origem: 'folha',
        forma_pagamento: 'ted',
        data_pagamento_desejada: dataPagamento,
        data_vencimento: dataVencimento,
        created_by: userId,
      })
      .select('id')
      .single()

    if (cpError) throw new Error(cpError.message)

    linkRecords.push({ folha_id: folhaId, conta_pagar_id: cp.id, tipo: 'salario' })
  }

  let totalFgts = 0
  let totalInssPatronal = 0
  let totalVR = 0
  let totalVT = 0
  let totalPlanoSaude = 0

  for (const item of itens) {
    totalFgts += item.fgts_empresa || 0
    totalInssPatronal += item.inss_patronal || 0
    totalVR += item.vale_refeicao || 0
    totalVT += item.vale_transporte || 0
    totalPlanoSaude += item.plano_saude || 0
  }

  const aggregates: Array<{ valor: number; descricao: string; planoId: string | undefined; tipo: string }> = []

  if (totalFgts > 0) {
    aggregates.push({ valor: totalFgts, descricao: `FGTS ${folha.competencia}`, planoId: encargosPlanoId, tipo: 'fgts' })
  }
  if (totalInssPatronal > 0) {
    aggregates.push({ valor: totalInssPatronal, descricao: `INSS Patronal ${folha.competencia}`, planoId: encargosPlanoId, tipo: 'inss_patronal' })
  }
  if (totalVR > 0) {
    aggregates.push({ valor: totalVR, descricao: `Vale Refeição ${folha.competencia}`, planoId: beneficiosPlanoId, tipo: 'vr' })
  }
  if (totalVT > 0) {
    aggregates.push({ valor: totalVT, descricao: `Vale Transporte ${folha.competencia}`, planoId: vtPlanoId, tipo: 'vt' })
  }
  if (totalPlanoSaude > 0) {
    aggregates.push({ valor: totalPlanoSaude, descricao: `Plano de Saúde ${folha.competencia}`, planoId: beneficiosPlanoId, tipo: 'plano_saude' })
  }

  for (const agg of aggregates) {
    const { data: cp, error: cpError } = await db
      .from('contas_pagar')
      .insert({
        fornecedor_id: fornecedorInterno.id,
        bu_id: folha.bu_id,
        plano_contas_admin_id: agg.planoId,
        descricao: agg.descricao,
        valor: agg.valor,
        quantidade: 1,
        valor_unitario: agg.valor,
        status: 'pendente',
        origem: 'folha',
        forma_pagamento: 'ted',
        data_pagamento_desejada: dataPagamento,
        data_vencimento: dataVencimento,
        created_by: userId,
      })
      .select('id')
      .single()

    if (cpError) throw new Error(cpError.message)

    linkRecords.push({ folha_id: folhaId, conta_pagar_id: cp.id, tipo: agg.tipo })
  }

  if (linkRecords.length > 0) {
    const { error: linkError } = await db
      .from('folha_contas_pagar')
      .insert(linkRecords)

    if (linkError) throw new Error(linkError.message)
  }

  const { error: statusError } = await db
    .from('folhas_pagamento')
    .update({ status: 'pago' })
    .eq('id', folhaId)

  if (statusError) throw new Error(statusError.message)
}

// ---------- Hooks ----------

export function useFolhasPagamento(filters: FolhaFilters) {
  return useQuery({
    queryKey: ['folhas-pagamento', filters],
    queryFn: () => fetchFolhasPagamento(filters),
  })
}

export function useFolhaPagamento(id: string | undefined) {
  return useQuery({
    queryKey: ['folha-pagamento', id],
    queryFn: () => fetchFolhaPagamento(id!),
    enabled: !!id,
  })
}

export function useCreateFolha() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createFolha,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['folhas-pagamento'] })
    },
  })
}

export function useDeleteFolha() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteFolha,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['folhas-pagamento'] })
    },
  })
}

export function useUpdateFolhaItem() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updateFolhaItem,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['folhas-pagamento'] })
      queryClient.invalidateQueries({ queryKey: ['folha-pagamento'] })
    },
  })
}

export function useAtualizarStatusFolha() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: atualizarStatusFolha,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['folhas-pagamento'] })
      queryClient.invalidateQueries({ queryKey: ['folha-pagamento', variables.folhaId] })
    },
  })
}

export function useGerarContasPagarFolha() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: gerarContasPagarFolha,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['folhas-pagamento'] })
      queryClient.invalidateQueries({ queryKey: ['folha-pagamento', variables.folhaId] })
      queryClient.invalidateQueries({ queryKey: ['contas-pagar'] })
    },
  })
}
