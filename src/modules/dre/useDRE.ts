import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { calcTotal } from '@/modules/projetos/useOrcamento'

// ─── Types ──────────────────────────────────────────────

export interface DRELinha {
  label: string
  nivel: 0 | 1 | 2 | 3   // 0=seção, 1=grupo, 2=subgrupo, 3=item detalhe
  tipo: 'receita' | 'custo' | 'total' | 'margem' | 'margem_interna'
  valores: number[]       // centavos, uma coluna por "coluna" da tabela
  destaque?: boolean
  expandable?: boolean    // true if this line can be expanded
  parentId?: string       // for grouping children
  id?: string             // unique identifier
}

export interface DREProjetoData {
  projeto: { id: string; nome: string; cliente?: string; bu?: string; status: string }
  linhas: DRELinha[]
  totalReceitasOrcado: number
  totalReceitasRealizado: number
  totalCustosOrcado: number
  totalCustosRealizado: number
  totalCustosPago: number
  margemOrcada: number
  margemRealizada: number
  // Margem interna (serviços internos)
  custoInternoCobrado: number  // centavos - total charged for internal services
  custoInternoReal: number     // centavos - actual costs (freelancers, etc.)
  margemInterna: number        // centavos - custoInternoCobrado - custoInternoReal
  // Sócios externos
  temSocios?: boolean
  margemFinalNaSala?: number // margem após repasses + retorno naSala79
}

export interface DREEmpresaData {
  linhas: DRELinha[]
  totalReceitas: number
  totalDespesas: number
  resultado: number
  margensProjetos: { id: string; nome: string; margem: number }[]
}

// ─── Status constants ───────────────────────────────────

const STATUS_PAGO = ['pago', 'parcial', 'conciliado']
const STATUS_ATIVO = ['em_execucao', 'finalizado', 'aprovado']

// ─── DRE por Projeto ───────────────────────────────────

async function fetchDREProjeto(projetoId: string): Promise<DREProjetoData> {
  // Busca projeto, receitas, itens orçamento, grupos, pagos — tudo em paralelo
  const [resProjeto, resReceitas, resItens, resGrupos, resPagos, resPagosInterno, resRetencoes] = await Promise.all([
    supabase
      .from('projetos')
      .select('id, nome, status, clientes(razao_social), business_units(nome)')
      .eq('id', projetoId)
      .single(),
    supabase
      .from('projeto_receitas')
      .select('tipo_receita, descricao, valor_previsto, valor_realizado')
      .eq('projeto_id', projetoId)
      .order('created_at'),
    supabase
      .from('projeto_itens_orcamento')
      .select('id, grupo_id, subgrupo_id, qtd_orcado, dias_orcado, valor_unitario_orcado, qtd_realizado, dias_realizado, valor_unitario_realizado, descricao, projeto_subgrupos(nome), fornecedores(is_interno, razao_social)')
      .eq('projeto_id', projetoId)
      .eq('is_template_row', false),
    supabase
      .from('projeto_grupos')
      .select('id, numero, nome, ordem')
      .eq('projeto_id', projetoId)
      .order('ordem'),
    supabase
      .from('contas_pagar')
      .select('projeto_subgrupo_id, valor_pago, projeto_subgrupos(grupo_id)')
      .eq('projeto_id', projetoId)
      .in('status', STATUS_PAGO),
    // Contas a pagar vinculadas a itens de orçamento (para margem interna)
    supabase
      .from('contas_pagar')
      .select('item_orcamento_id, valor, valor_pago, status')
      .eq('projeto_id', projetoId)
      .not('item_orcamento_id', 'is', null),
    // Retenções tributárias (contas a receber com impostos retidos)
    supabase
      .from('contas_receber')
      .select('iss_retido, iss_valor, irrf_retido, irrf_valor, pis_retido, pis_valor, cofins_retido, cofins_valor, csll_retido, csll_valor')
      .eq('projeto_id', projetoId),
  ])

  if (resProjeto.error) throw resProjeto.error

  const projeto = resProjeto.data as any
  const receitas = resReceitas.data || []
  const itens = resItens.data || []
  const grupos = (resGrupos.data || []) as any[]
  const pagos = resPagos.data || []
  const pagosInterno = resPagosInterno.data || []
  const retencoes = (resRetencoes.data || []) as any[]

  // ─ Receitas
  let totalReceitasOrcado = 0
  let totalReceitasRealizado = 0
  const linhas: DRELinha[] = []

  linhas.push({ label: 'RECEITAS', nivel: 0, tipo: 'receita', valores: [0, 0] })

  for (const r of receitas) {
    const orcado = r.valor_previsto || 0
    const realizado = r.valor_realizado || 0
    totalReceitasOrcado += orcado
    totalReceitasRealizado += realizado
    linhas.push({
      label: r.tipo_receita + (r.descricao ? ` — ${r.descricao}` : ''),
      nivel: 1,
      tipo: 'receita',
      valores: [orcado, realizado],
    })
  }

  linhas.push({
    label: 'RECEITA BRUTA',
    nivel: 0,
    tipo: 'total',
    valores: [totalReceitasOrcado, totalReceitasRealizado],
    destaque: true,
  })

  // ─ Deduções tributárias (impostos retidos pelos clientes)
  let totalImpostosRetidos = 0
  let issRetidoTotal = 0
  let irrfRetidoTotal = 0
  let pisCofinsRetidoTotal = 0
  let csllRetidoTotal = 0

  for (const r of retencoes) {
    if (r.iss_retido && r.iss_valor) issRetidoTotal += r.iss_valor
    if (r.irrf_retido && r.irrf_valor) irrfRetidoTotal += r.irrf_valor
    if (r.pis_retido && r.pis_valor) pisCofinsRetidoTotal += r.pis_valor
    if (r.cofins_retido && r.cofins_valor) pisCofinsRetidoTotal += r.cofins_valor
    if (r.csll_retido && r.csll_valor) csllRetidoTotal += r.csll_valor
  }

  totalImpostosRetidos = issRetidoTotal + irrfRetidoTotal + pisCofinsRetidoTotal + csllRetidoTotal

  if (totalImpostosRetidos > 0) {
    linhas.push({ label: 'DEDUÇÕES TRIBUTÁRIAS', nivel: 0, tipo: 'custo', valores: [0, 0] })
    if (issRetidoTotal > 0) linhas.push({ label: '(-) ISS Retido', nivel: 1, tipo: 'custo', valores: [0, issRetidoTotal] })
    if (irrfRetidoTotal > 0) linhas.push({ label: '(-) IRRF Retido', nivel: 1, tipo: 'custo', valores: [0, irrfRetidoTotal] })
    if (pisCofinsRetidoTotal > 0) linhas.push({ label: '(-) PIS/COFINS', nivel: 1, tipo: 'custo', valores: [0, pisCofinsRetidoTotal] })
    if (csllRetidoTotal > 0) linhas.push({ label: '(-) CSLL', nivel: 1, tipo: 'custo', valores: [0, csllRetidoTotal] })
    linhas.push({
      label: 'RECEITA LÍQUIDA',
      nivel: 0,
      tipo: 'total',
      valores: [totalReceitasOrcado, totalReceitasRealizado - totalImpostosRetidos],
      destaque: true,
    })
  }

  // Ajustar receita realizada líquida para margem
  const receitaLiquidaRealizada = totalReceitasRealizado - totalImpostosRetidos

  // ─ Custos agrupados
  let totalCustosOrcado = 0
  let totalCustosRealizado = 0
  let totalCustosPago = 0

  // Agrupar pagos por grupo_id e subgrupo_id
  const pagosPorGrupo = new Map<string, number>()
  const pagosPorSubgrupo = new Map<string, number>()
  for (const p of pagos as any[]) {
    const grupoId = p.projeto_subgrupos?.grupo_id
    if (!grupoId) continue
    pagosPorGrupo.set(grupoId, (pagosPorGrupo.get(grupoId) || 0) + (p.valor_pago || 0))
    const subId = p.projeto_subgrupo_id || 'sem-subgrupo'
    pagosPorSubgrupo.set(subId, (pagosPorSubgrupo.get(subId) || 0) + (p.valor_pago || 0))
  }

  linhas.push({ label: 'CUSTOS', nivel: 0, tipo: 'custo', valores: [0, 0, 0] })

  for (const grupo of grupos) {
    const grupoItens = itens.filter((i: any) => i.grupo_id === grupo.id)
    let grupoOrcado = 0
    let grupoRealizado = 0

    for (const item of grupoItens as any[]) {
      grupoOrcado += calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado)
      grupoRealizado += calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado)
    }

    const grupoPago = pagosPorGrupo.get(grupo.id) || 0

    totalCustosOrcado += grupoOrcado
    totalCustosRealizado += grupoRealizado
    totalCustosPago += grupoPago

    // Grupo line (expandable)
    const grupoId = `grupo-${grupo.id}`
    linhas.push({
      label: `${grupo.numero}. ${grupo.nome}`,
      nivel: 1,
      tipo: 'custo',
      valores: [grupoOrcado, grupoRealizado, grupoPago],
      expandable: true,
      id: grupoId,
    })

    // Get unique subgrupos within this grupo
    const subgrupoMap = new Map<string, { nome: string; itens: any[]; orcado: number; realizado: number }>()
    for (const item of grupoItens as any[]) {
      const subId = item.subgrupo_id || 'sem-subgrupo'
      const subNome = item.projeto_subgrupos?.nome || 'Sem subgrupo'
      if (!subgrupoMap.has(subId)) {
        subgrupoMap.set(subId, { nome: subNome, itens: [], orcado: 0, realizado: 0 })
      }
      const sub = subgrupoMap.get(subId)!
      const itemOrcado = calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado)
      const itemRealizado = calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado)
      sub.orcado += itemOrcado
      sub.realizado += itemRealizado
      sub.itens.push(item)
    }

    for (const [subId, sub] of subgrupoMap) {
      const subgrupoId = `sub-${subId}`
      const subPago = pagosPorSubgrupo.get(subId) || 0

      // Subgrupo line (expandable, hidden by default)
      linhas.push({
        label: sub.nome,
        nivel: 2,
        tipo: 'custo',
        valores: [sub.orcado, sub.realizado, subPago],
        expandable: true,
        id: subgrupoId,
        parentId: grupoId,
      })

      // Item detail lines (hidden by default)
      for (const item of sub.itens) {
        const itemOrcado = calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado)
        const itemRealizado = calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado)
        const fornecedor = item.fornecedores?.razao_social || ''
        const desc = item.descricao || ''
        const itemLabel = [fornecedor, desc].filter(Boolean).join(' — ') || 'Item sem descricao'

        linhas.push({
          label: itemLabel,
          nivel: 3,
          tipo: 'custo',
          valores: [itemOrcado, itemRealizado, 0],
          parentId: subgrupoId,
        })
      }
    }
  }

  linhas.push({
    label: 'TOTAL CUSTOS',
    nivel: 0,
    tipo: 'total',
    valores: [totalCustosOrcado, totalCustosRealizado, totalCustosPago],
    destaque: true,
  })

  // ─ Margem Interna (serviços internos)
  // Identifica itens de orçamento cujo fornecedor é interno (is_interno = true)
  const itensInternos = (itens as any[]).filter((i) => i.fornecedores?.is_interno === true)
  const itensInternosIds = new Set(itensInternos.map((i) => i.id))

  let custoInternoCobrado = 0
  for (const item of itensInternos) {
    const realizado = calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado)
    if (realizado > 0) {
      custoInternoCobrado += realizado
    } else {
      custoInternoCobrado += calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado)
    }
  }

  // Soma valor das contas a pagar vinculadas a itens internos
  let custoInternoReal = 0
  for (const cp of pagosInterno as any[]) {
    if (itensInternosIds.has(cp.item_orcamento_id)) {
      custoInternoReal += STATUS_PAGO.includes(cp.status) ? (cp.valor_pago || cp.valor) : cp.valor
    }
  }

  const margemInterna = custoInternoCobrado - custoInternoReal

  if (margemInterna > 0) {
    linhas.push({ label: '', nivel: 0, tipo: 'custo', valores: [] }) // separador
    linhas.push({ label: 'MARGEM INTERNA', nivel: 0, tipo: 'margem_interna', valores: [0] })
    linhas.push({
      label: 'Custos Internos (cobrado)',
      nivel: 1,
      tipo: 'margem_interna',
      valores: [custoInternoCobrado],
    })
    linhas.push({
      label: '(-) Custos Reais',
      nivel: 1,
      tipo: 'margem_interna',
      valores: [custoInternoReal],
    })

    const pctMargemInterna = custoInternoCobrado > 0
      ? Math.round((margemInterna / custoInternoCobrado) * 10000)
      : 0

    linhas.push({
      label: `= Margem Interna (${(pctMargemInterna / 100).toFixed(1)}%)`,
      nivel: 0,
      tipo: 'margem_interna',
      valores: [margemInterna],
      destaque: true,
    })
  }

  // ─ Margem
  const margemOrcada = totalReceitasOrcado - totalCustosOrcado
  const margemRealizada = receitaLiquidaRealizada - totalCustosRealizado

  linhas.push({
    label: 'MARGEM LIQUIDA',
    nivel: 0,
    tipo: 'margem',
    valores: [margemOrcada, margemRealizada],
    destaque: true,
  })

  const pctOrcado = totalReceitasOrcado > 0 ? (margemOrcada / totalReceitasOrcado) * 100 : 0
  const pctRealizado = receitaLiquidaRealizada > 0 ? (margemRealizada / receitaLiquidaRealizada) * 100 : 0

  linhas.push({
    label: 'MARGEM %',
    nivel: 0,
    tipo: 'margem',
    valores: [Math.round(pctOrcado * 100), Math.round(pctRealizado * 100)], // x100 para preservar 2 decimais
    destaque: true,
  })

  // ─ Sócios Externos (se houver)
  let temSocios = false
  let margemFinalNaSala: number | undefined

  // Verificar se projeto tem sócios
  const { data: projetoFull } = await supabase
    .from('projetos')
    .select('tem_socios_externos')
    .eq('id', projetoId)
    .single()

  if (projetoFull?.tem_socios_externos) {
    const { data: sociosRaw } = await supabase
      .from('projeto_socios')
      .select('nome, tipo, percentual')
      .eq('projeto_id', projetoId)
      .order('ordem')

    const sociosArr = (sociosRaw ?? []) as Array<{ nome: string; tipo: string; percentual: number }>

    if (sociosArr.length > 0) {
      temSocios = true
      const socioInterno = sociosArr.find((s) => s.tipo === 'interno')
      const sociosExternos = sociosArr.filter((s) => s.tipo === 'externo')

      // Buscar custos naSala79
      const { data: nasala79Raw } = await supabase
        .from('contas_pagar')
        .select('valor_pago, valor, status, fornecedores!inner(is_nasala79)')
        .eq('projeto_id', projetoId)
        .eq('fornecedores.is_nasala79', true)

      let custosNaSala79 = 0
      for (const cp of (nasala79Raw ?? []) as any[]) {
        custosNaSala79 += STATUS_PAGO.includes(cp.status) ? (cp.valor_pago || cp.valor) : cp.valor
      }

      // Linhas de rateio
      linhas.push({ label: '', nivel: 0, tipo: 'custo', valores: [] }) // separador
      linhas.push({ label: 'RATEIO SOCIOS EXTERNOS', nivel: 0, tipo: 'custo', valores: [0] })

      let totalRepasses = 0
      for (const s of sociosExternos) {
        const repasse = Math.round((margemRealizada * s.percentual) / 10000)
        totalRepasses += repasse
        linhas.push({
          label: `Repasse ${s.nome} (${(s.percentual / 100).toFixed(2)}%)`,
          nivel: 1,
          tipo: 'custo',
          valores: [repasse],
        })
      }

      linhas.push({
        label: 'TOTAL REPASSES',
        nivel: 0,
        tipo: 'total',
        valores: [totalRepasses],
        destaque: true,
      })

      const nasalaPct = socioInterno?.percentual ?? 10000
      const margemNaSala = Math.round((margemRealizada * nasalaPct) / 10000)

      linhas.push({
        label: 'MARGEM NASALA',
        nivel: 0,
        tipo: 'margem',
        valores: [margemNaSala],
        destaque: true,
      })

      if (custosNaSala79 > 0) {
        linhas.push({
          label: 'Retorno custos naSala79',
          nivel: 1,
          tipo: 'receita',
          valores: [custosNaSala79],
        })
        margemFinalNaSala = margemNaSala + custosNaSala79
        linhas.push({
          label: 'MARGEM FINAL NASALA',
          nivel: 0,
          tipo: 'margem',
          valores: [margemFinalNaSala],
          destaque: true,
        })
      } else {
        margemFinalNaSala = margemNaSala
      }
    }
  }

  return {
    projeto: {
      id: projeto.id,
      nome: projeto.nome,
      cliente: (projeto.clientes as any)?.razao_social,
      bu: (projeto.business_units as any)?.nome,
      status: projeto.status,
    },
    linhas,
    totalReceitasOrcado,
    totalReceitasRealizado,
    totalCustosOrcado,
    totalCustosRealizado,
    totalCustosPago,
    margemOrcada,
    margemRealizada,
    custoInternoCobrado,
    custoInternoReal,
    margemInterna,
    temSocios,
    margemFinalNaSala,
  }
}

// ─── DRE Empresa (Camada 2) ────────────────────────────

interface DREEmpresaFiltros {
  dataInicio: string
  dataFim: string
  buId?: string
  empresaId?: string
}

async function fetchDREEmpresa(filtros: DREEmpresaFiltros): Promise<DREEmpresaData> {
  const { dataInicio, dataFim, buId, empresaId } = filtros

  // 1. Busca projetos ativos no período
  let qProjetos = supabase
    .from('projetos')
    .select('id, nome, tem_socios_externos')
    .in('status', STATUS_ATIVO)

  if (buId) qProjetos = qProjetos.eq('bu_id', buId)

  const { data: projetos, error: errProjetos } = await qProjetos
  if (errProjetos) throw errProjetos

  // 2. Para cada projeto, calcula margem (receitas - custos realizados)
  const margensProjetos: { id: string; nome: string; margem: number }[] = []
  let totalMargens = 0

  if (projetos && projetos.length > 0) {
    const projetoIds = projetos.map((p) => p.id)

    // Busca receitas de todos os projetos
    const { data: todasReceitas } = await supabase
      .from('projeto_receitas')
      .select('projeto_id, valor_realizado')
      .in('projeto_id', projetoIds)

    // Busca itens orçamento de todos os projetos
    const { data: todosItens } = await supabase
      .from('projeto_itens_orcamento')
      .select('projeto_id, qtd_realizado, dias_realizado, valor_unitario_realizado')
      .in('projeto_id', projetoIds)
      .eq('is_template_row', false)

    // Busca sócios de projetos que têm sócios externos (em batch)
    const projetosComSocios = (projetos as any[]).filter((p) => p.tem_socios_externos).map((p) => p.id)
    let sociosMap: Record<string, Array<{ tipo: string; percentual: number }>> = {}
    let nasala79Map: Record<string, number> = {}

    if (projetosComSocios.length > 0) {
      const { data: todosSocios } = await supabase
        .from('projeto_socios')
        .select('projeto_id, tipo, percentual')
        .in('projeto_id', projetosComSocios)

      for (const s of (todosSocios ?? []) as any[]) {
        if (!sociosMap[s.projeto_id]) sociosMap[s.projeto_id] = []
        sociosMap[s.projeto_id].push({ tipo: s.tipo, percentual: s.percentual })
      }

      // Buscar custos naSala79 em batch
      const { data: nasala79Raw } = await supabase
        .from('contas_pagar')
        .select('projeto_id, valor_pago, valor, status, fornecedores!inner(is_nasala79)')
        .in('projeto_id', projetosComSocios)
        .eq('fornecedores.is_nasala79', true)

      for (const cp of (nasala79Raw ?? []) as any[]) {
        const pid = cp.projeto_id
        const val = STATUS_PAGO.includes(cp.status) ? (cp.valor_pago || cp.valor) : cp.valor
        nasala79Map[pid] = (nasala79Map[pid] || 0) + val
      }
    }

    for (const proj of projetos as any[]) {
      const receitasProjeto = (todasReceitas || []).filter((r) => r.projeto_id === proj.id)
      const totalReceita = receitasProjeto.reduce((s, r) => s + (r.valor_realizado || 0), 0)

      const itensProjeto = (todosItens || []).filter((i: any) => i.projeto_id === proj.id) as any[]
      const totalCusto = itensProjeto.reduce(
        (s, i) => s + calcTotal(i.qtd_realizado, i.dias_realizado, i.valor_unitario_realizado),
        0
      )

      let margem = totalReceita - totalCusto

      // Se tem sócios, usar margem proporcional da naSala
      if (proj.tem_socios_externos && sociosMap[proj.id]) {
        const socioInterno = sociosMap[proj.id].find((s) => s.tipo === 'interno')
        const nasalaPct = socioInterno?.percentual ?? 10000
        const margemNaSala = Math.round((margem * nasalaPct) / 10000)
        const naSala79Costs = nasala79Map[proj.id] ?? 0
        margem = margemNaSala + naSala79Costs // margem final naSala
      }

      margensProjetos.push({ id: proj.id, nome: proj.nome, margem })
      totalMargens += margem
    }
  }

  // 3. Busca despesas administrativas no período
  let qAdmin = supabase
    .from('contas_pagar')
    .select('valor_pago, valor, status, plano_contas_admin(id, codigo, nome, grupo, tipo)')
    .not('plano_contas_admin_id', 'is', null)
    .gte('data_pagamento_desejada', dataInicio)
    .lte('data_pagamento_desejada', dataFim)

  if (buId) qAdmin = qAdmin.eq('bu_id', buId)
  if (empresaId) qAdmin = qAdmin.eq('empresa_id', empresaId)

  const { data: despesasAdmin, error: errAdmin } = await qAdmin
  if (errAdmin) throw errAdmin

  // 4. Agrupa por grupo do plano de contas admin
  const grupoMap = new Map<string, { nome: string; total: number; itens: { nome: string; valor: number }[] }>()
  let totalDespesas = 0
  let receitasAvulsas = 0

  for (const cp of (despesasAdmin || []) as any[]) {
    const pca = cp.plano_contas_admin
    if (!pca) continue

    const valor = STATUS_PAGO.includes(cp.status) ? (cp.valor_pago || cp.valor) : cp.valor

    if (pca.tipo === 'receita') {
      receitasAvulsas += valor
      continue
    }

    const grupo = pca.grupo || 'Outros'
    if (!grupoMap.has(grupo)) {
      grupoMap.set(grupo, { nome: grupo, total: 0, itens: [] })
    }
    const g = grupoMap.get(grupo)!
    g.total += valor
    totalDespesas += valor

    // Acumula por item dentro do grupo
    const existing = g.itens.find((i) => i.nome === pca.nome)
    if (existing) {
      existing.valor += valor
    } else {
      g.itens.push({ nome: pca.nome, valor })
    }
  }

  // 5. Monta linhas
  const linhas: DRELinha[] = []
  const totalReceitas = totalMargens + receitasAvulsas

  linhas.push({ label: 'RECEITAS OPERACIONAIS', nivel: 0, tipo: 'receita', valores: [0] })
  linhas.push({ label: 'Margem dos Projetos', nivel: 1, tipo: 'receita', valores: [totalMargens] })

  // Detalhe de cada projeto (sub-itens)
  for (const mp of margensProjetos.sort((a, b) => b.margem - a.margem)) {
    linhas.push({ label: mp.nome, nivel: 2, tipo: 'receita', valores: [mp.margem] })
  }

  if (receitasAvulsas > 0) {
    linhas.push({ label: 'Receitas Avulsas', nivel: 1, tipo: 'receita', valores: [receitasAvulsas] })
  }

  linhas.push({ label: 'TOTAL RECEITAS', nivel: 0, tipo: 'total', valores: [totalReceitas], destaque: true })

  // Despesas admin
  linhas.push({ label: 'DESPESAS ADMINISTRATIVAS', nivel: 0, tipo: 'custo', valores: [0] })

  const gruposOrdenados = Array.from(grupoMap.values()).sort((a, b) => b.total - a.total)
  for (const grupo of gruposOrdenados) {
    linhas.push({ label: grupo.nome, nivel: 1, tipo: 'custo', valores: [grupo.total] })
    for (const item of grupo.itens.sort((a, b) => b.valor - a.valor)) {
      linhas.push({ label: item.nome, nivel: 2, tipo: 'custo', valores: [item.valor] })
    }
  }

  linhas.push({ label: 'TOTAL DESPESAS', nivel: 0, tipo: 'total', valores: [totalDespesas], destaque: true })

  const resultado = totalReceitas - totalDespesas
  linhas.push({ label: 'RESULTADO (LUCRO/PREJUIZO)', nivel: 0, tipo: 'margem', valores: [resultado], destaque: true })

  const pct = totalReceitas > 0 ? (resultado / totalReceitas) * 100 : 0
  linhas.push({ label: 'MARGEM %', nivel: 0, tipo: 'margem', valores: [Math.round(pct * 100)], destaque: true })

  return { linhas, totalReceitas, totalDespesas, resultado, margensProjetos }
}

// ─── DRE Comparativo ───────────────────────────────────

export interface DREComparativoData {
  projetos: { id: string; nome: string }[]
  linhas: DRELinha[]  // valores[] terá uma entrada por projeto + total
  colunas: string[]   // nomes das colunas (projeto names + "TOTAL")
}

async function fetchDREComparativo(projetoIds: string[]): Promise<DREComparativoData> {
  // Busca DRE de cada projeto em paralelo
  const drePromises = projetoIds.map((id) => fetchDREProjeto(id))
  const dres = await Promise.all(drePromises)

  const projetos = dres.map((d) => ({ id: d.projeto.id, nome: d.projeto.nome }))
  const colunas = [...projetos.map((p) => p.nome), 'TOTAL']

  // Coleta todas as receitas únicas e grupos únicos
  const receitaLabels = new Set<string>()
  const grupoLabels = new Set<string>()

  for (const dre of dres) {
    for (const l of dre.linhas) {
      if (l.tipo === 'receita' && l.nivel === 1) receitaLabels.add(l.label)
      if (l.tipo === 'custo' && l.nivel === 1) grupoLabels.add(l.label)
    }
  }

  const linhas: DRELinha[] = []

  // Receitas
  linhas.push({ label: 'RECEITAS', nivel: 0, tipo: 'receita', valores: new Array(projetoIds.length + 1).fill(0) })

  for (const recLabel of receitaLabels) {
    const valores = dres.map((dre) => {
      const linha = dre.linhas.find((l) => l.nivel === 1 && l.tipo === 'receita' && l.label === recLabel)
      return linha ? linha.valores[1] ?? linha.valores[0] : 0 // prefer realizado
    })
    valores.push(valores.reduce((s, v) => s + v, 0))
    linhas.push({ label: recLabel, nivel: 1, tipo: 'receita', valores })
  }

  const totalReceitas = dres.map((d) => d.totalReceitasRealizado)
  totalReceitas.push(totalReceitas.reduce((s, v) => s + v, 0))
  linhas.push({ label: 'TOTAL RECEITAS', nivel: 0, tipo: 'total', valores: totalReceitas, destaque: true })

  // Custos
  linhas.push({ label: 'CUSTOS', nivel: 0, tipo: 'custo', valores: new Array(projetoIds.length + 1).fill(0) })

  for (const grupoLabel of grupoLabels) {
    const valores = dres.map((dre) => {
      const linha = dre.linhas.find((l) => l.nivel === 1 && l.tipo === 'custo' && l.label === grupoLabel)
      return linha ? linha.valores[1] ?? linha.valores[0] : 0
    })
    valores.push(valores.reduce((s, v) => s + v, 0))
    linhas.push({ label: grupoLabel, nivel: 1, tipo: 'custo', valores })
  }

  const totalCustos = dres.map((d) => d.totalCustosRealizado)
  totalCustos.push(totalCustos.reduce((s, v) => s + v, 0))
  linhas.push({ label: 'TOTAL CUSTOS', nivel: 0, tipo: 'total', valores: totalCustos, destaque: true })

  // Margem
  const margens = dres.map((d) => d.margemRealizada)
  margens.push(margens.reduce((s, v) => s + v, 0))
  linhas.push({ label: 'MARGEM LIQUIDA', nivel: 0, tipo: 'margem', valores: margens, destaque: true })

  const pcts = dres.map((d) =>
    d.totalReceitasRealizado > 0 ? Math.round((d.margemRealizada / d.totalReceitasRealizado) * 10000) : 0
  )
  const totalRec = totalReceitas[totalReceitas.length - 1]
  const totalMarg = margens[margens.length - 1]
  pcts.push(totalRec > 0 ? Math.round((totalMarg / totalRec) * 10000) : 0)
  linhas.push({ label: 'MARGEM %', nivel: 0, tipo: 'margem', valores: pcts, destaque: true })

  return { projetos, linhas, colunas }
}

// ─── Hooks ──────────────────────────────────────────────

export function useDREProjeto(projetoId: string | undefined) {
  return useQuery({
    queryKey: ['dre-projeto', projetoId],
    queryFn: () => fetchDREProjeto(projetoId!),
    enabled: !!projetoId,
  })
}

export function useDREEmpresa(filtros: DREEmpresaFiltros) {
  return useQuery({
    queryKey: ['dre-empresa', filtros],
    queryFn: () => fetchDREEmpresa(filtros),
    enabled: !!filtros.dataInicio && !!filtros.dataFim,
  })
}

export function useDREComparativo(projetoIds: string[]) {
  return useQuery({
    queryKey: ['dre-comparativo', projetoIds],
    queryFn: () => fetchDREComparativo(projetoIds),
    enabled: projetoIds.length >= 2,
  })
}

// Busca lista de projetos para seleção
export function useProjetosParaDRE() {
  return useQuery({
    queryKey: ['projetos-dre'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('projetos')
        .select('id, nome, status, clientes(razao_social), business_units(nome)')
        .in('status', ['em_execucao', 'finalizado', 'aprovado', 'em_orcamento'])
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as any[]
    },
  })
}
