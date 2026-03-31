import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

const db = supabase as any

export interface ProjetoResumo {
  id: string
  nome: string
  faturamento: number
  custo: number
  margem: number
}

export interface DespAdmItem {
  descricao: string
  valor: number
  categoria: string
}

export interface RCBuData {
  buId: string
  buNome: string
  tipoBu: string
  projetosRealizados: number
  faturamentoRealizado: number
  margemRealizada: number
  margemPercentual: number
  faturamentoPorMes: number[]
  margemPorMes: number[]
  projetosPorMes: ProjetoResumo[][] // 12 meses, cada um com lista de projetos
  eventosFechados: number
  faturamentoFuturo: number
  topClientes: { nome: string; valor: number }[]
  topCustos: { nome: string; valor: number }[]
  totalAReceber: number
  despesaAdministrativa: number
  despAdmPorMes: number[] // 12 meses
  despAdmDetalhes: DespAdmItem[] // todas as despesas adm detalhadas
  cmvProjetos?: { nome: string; receitaBar: number; custoCMV: number; percentual: number }[]
  projetosComSocios?: number
}

export function useRelatorioCompetencia(ano: number) {
  return useQuery<RCBuData[]>({
    queryKey: ['relatorio-competencia', ano],
    queryFn: async () => {
      const anoInicio = `${ano}-01-01`
      const anoFim = `${ano}-12-31`
      const hoje = new Date().toISOString().split('T')[0]

      // 1. Buscar BUs
      const { data: bus } = await db
        .from('business_units')
        .select('id, nome, tipo_bu')
        .order('nome')

      if (!bus || bus.length === 0) return []

      // 2. Buscar projetos do ano com receitas
      const { data: projetos } = await db
        .from('projetos')
        .select(`
          id, nome, status, bu_id, data_inicio, data_fim, cliente_id,
          clientes(razao_social),
          projeto_receitas(tipo_receita, valor_previsto, valor_realizado),
          projeto_socios(tipo, percentual)
        `)
        .gte('data_fim', anoInicio)
        .lte('data_fim', anoFim)
        .not('status', 'eq', 'cancelado')

      // 3. Buscar custos realizados por projeto
      const { data: itensOrc } = await db
        .from('projeto_itens_orcamento')
        .select(`
          projeto_id,
          qtd_realizado, dias_realizado, valor_unitario_realizado,
          is_template_row,
          projeto_subgrupos(nome, projeto_grupos(nome))
        `)
        .eq('is_template_row', false)

      // 4. Buscar contas a receber
      const { data: contasReceber } = await db
        .from('contas_receber')
        .select('bu_id, valor, valor_recebido, status')
        .eq('status', 'a_receber')

      // 5. Buscar despesas administrativas do ano
      const { data: despAdm } = await db
        .from('contas_pagar')
        .select('bu_id, valor, data_pagamento_desejada, descricao, plano_contas_admin(nome)')
        .eq('tipo_despesa', 'administrativa')
        .gte('data_pagamento_desejada', anoInicio)
        .lte('data_pagamento_desejada', anoFim)

      // Indexar custos por projeto
      const custosPorProjeto = new Map<string, number>()
      const custosPorProjetoSubgrupo = new Map<string, Map<string, number>>()
      for (const item of (itensOrc || [])) {
        if (item.is_template_row) continue
        const val = (item.qtd_realizado || 0) * (item.dias_realizado || 0) * (item.valor_unitario_realizado || 0)
        if (val <= 0) continue
        const pid = item.projeto_id
        custosPorProjeto.set(pid, (custosPorProjeto.get(pid) || 0) + val)

        const subNome = item.projeto_subgrupos?.nome || 'Outros'
        const grupoNome = item.projeto_subgrupos?.projeto_grupos?.nome || 'Outros'
        const key = `${grupoNome} / ${subNome}`
        if (!custosPorProjetoSubgrupo.has(pid)) custosPorProjetoSubgrupo.set(pid, new Map())
        const subMap = custosPorProjetoSubgrupo.get(pid)!
        subMap.set(key, (subMap.get(key) || 0) + val)
      }

      // Processar por BU
      const result: RCBuData[] = []

      for (const bu of bus) {
        const buProjetos = (projetos || []).filter((p: any) => p.bu_id === bu.id)

        // Separar realizados vs futuros
        const realizados = buProjetos.filter((p: any) => p.data_fim && p.data_fim < hoje)
        const futuros = buProjetos.filter((p: any) => p.data_fim && p.data_fim >= hoje)

        // Faturamento e margem realizados
        let faturamentoRealizado = 0
        let custoRealizado = 0
        const faturamentoPorMes = new Array(12).fill(0) as number[]
        const margemPorMes = new Array(12).fill(0) as number[]
        const projetosPorMes: ProjetoResumo[][] = Array.from({ length: 12 }, () => [])
        const clienteMap = new Map<string, number>()
        const custoSubgrupoMap = new Map<string, number>()
        let projetosComSocios = 0
        const cmvProjetos: NonNullable<RCBuData['cmvProjetos']> = []

        for (const p of realizados) {
          const receitas = (p.projeto_receitas || []) as any[]
          const recTotal = receitas.reduce((s: number, r: any) => s + (r.valor_realizado || 0), 0)
          const custoTotal = custosPorProjeto.get(p.id) || 0
          const margem = recTotal - custoTotal
          const mes = p.data_fim ? parseInt(p.data_fim.split('-')[1]) - 1 : 0

          faturamentoRealizado += recTotal
          custoRealizado += custoTotal
          faturamentoPorMes[mes] += recTotal
          margemPorMes[mes] += margem
          projetosPorMes[mes].push({ id: p.id, nome: p.nome, faturamento: recTotal, custo: custoTotal, margem })

          // Top clientes — pra eventos_cidade usa nome do projeto
          const clienteNome = (bu.tipo_bu === 'eventos_cidade')
            ? p.nome
            : (p.clientes?.razao_social || p.nome)
          clienteMap.set(clienteNome, (clienteMap.get(clienteNome) || 0) + recTotal)

          // Top custos
          const subMap = custosPorProjetoSubgrupo.get(p.id)
          if (subMap) {
            for (const [key, val] of subMap) {
              custoSubgrupoMap.set(key, (custoSubgrupoMap.get(key) || 0) + val)
            }
          }

          // Socios
          if ((p.projeto_socios || []).some((s: any) => s.tipo !== 'interno')) {
            projetosComSocios++
          }

          // CMV Bar (para eventos_cidade)
          if (bu.tipo_bu === 'eventos_cidade') {
            const receitaBar = receitas
              .filter((r: any) => /bar|venda bar/i.test(r.tipo_receita || ''))
              .reduce((s: number, r: any) => s + (r.valor_realizado || 0), 0)
            const custoCMV = subMap ? [...subMap.entries()]
              .filter(([k]) => /cmv/i.test(k))
              .reduce((s, [, v]) => s + v, 0) : 0
            if (receitaBar > 0 || custoCMV > 0) {
              cmvProjetos.push({
                nome: p.nome,
                receitaBar,
                custoCMV,
                percentual: receitaBar > 0 ? Math.round((custoCMV / receitaBar) * 10000) / 100 : 0,
              })
            }
          }
        }

        const margemRealizada = faturamentoRealizado - custoRealizado

        // Faturamento futuro
        let faturamentoFuturo = 0
        for (const p of futuros) {
          const receitas = (p.projeto_receitas || []) as any[]
          faturamentoFuturo += receitas.reduce((s: number, r: any) => s + (r.valor_previsto || r.valor_realizado || 0), 0)
        }

        // Top clientes (sorted)
        const topClientes = [...clienteMap.entries()]
          .map(([nome, valor]) => ({ nome, valor }))
          .sort((a, b) => b.valor - a.valor)
          .slice(0, 10)

        // Top custos (sorted)
        const topCustos = [...custoSubgrupoMap.entries()]
          .map(([nome, valor]) => ({ nome, valor }))
          .sort((a, b) => b.valor - a.valor)
          .slice(0, 10)

        // Total a receber
        const totalAReceber = (contasReceber || [])
          .filter((c: any) => c.bu_id === bu.id)
          .reduce((s: number, c: any) => s + ((c.valor || 0) - (c.valor_recebido || 0)), 0)

        // Despesa administrativa
        const buDespAdm = (despAdm || []).filter((d: any) => d.bu_id === bu.id)
        const despesaAdministrativa = buDespAdm.reduce((s: number, d: any) => s + (d.valor || 0), 0)
        const despAdmPorMes = new Array(12).fill(0) as number[]
        const despAdmDetalhes: DespAdmItem[] = []
        for (const d of buDespAdm) {
          const mes = d.data_pagamento_desejada ? parseInt(d.data_pagamento_desejada.split('-')[1]) - 1 : 0
          despAdmPorMes[mes] += (d.valor || 0)
          despAdmDetalhes.push({
            descricao: d.descricao || '—',
            valor: d.valor || 0,
            categoria: d.plano_contas_admin?.nome || 'Outros',
          })
        }

        result.push({
          buId: bu.id,
          buNome: bu.nome,
          tipoBu: bu.tipo_bu,
          projetosRealizados: realizados.length,
          faturamentoRealizado,
          margemRealizada,
          margemPercentual: faturamentoRealizado > 0 ? Math.round((margemRealizada / faturamentoRealizado) * 10000) / 100 : 0,
          faturamentoPorMes,
          margemPorMes,
          projetosPorMes,
          eventosFechados: futuros.length,
          faturamentoFuturo,
          topClientes,
          topCustos,
          totalAReceber,
          despesaAdministrativa,
          despAdmPorMes,
          despAdmDetalhes,
          cmvProjetos: bu.tipo_bu === 'eventos_cidade' ? cmvProjetos : undefined,
          projetosComSocios: bu.tipo_bu === 'eventos_cidade' ? projetosComSocios : undefined,
        })
      }

      return result
    },
    staleTime: 1000 * 60 * 5,
  })
}
