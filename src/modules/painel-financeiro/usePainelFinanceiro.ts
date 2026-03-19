import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
// import { useAuth } from '@/contexts/AuthContext'

const db = supabase as any

// ---------- Types ----------

export interface ContaPagarPainel {
  id: string
  numero_programacao: string | null
  descricao: string
  valor: number
  valor_pago: number
  data_vencimento: string | null
  data_pagamento_desejada: string
  data_pagamento_real: string | null
  forma_pagamento: string
  status: string
  triado: boolean
  lote_pagamento: string | null
  parcela_numero: number | null
  parcela_total: number | null
  conta_pagar_principal_id: string | null
  responsavel_id: string | null
  created_by: string
  numero_nf: string | null
  arquivo_nf_url: string | null
  conta_bancaria_id: string | null
  created_at: string
  // Joins
  fornecedor: { id: string; razao_social: string; cnpj: string; cpf: string | null; dados_bancarios: any } | null
  projeto: { id: string; nome: string } | null
  projeto_subgrupo: { id: string; nome: string } | null
  bu: { id: string; nome: string } | null
  criador: { id: string; nome: string } | null
  responsavel: { id: string; nome: string } | null
  plano_contas_admin: { id: string; nome: string; codigo: string } | null
}

export interface ResumoSemanal {
  totalSemana: number
  totalAtrasado: number
  totalPagoSemana: number
  totalAguardandoAprovacao: number
  qtdSemana: number
  qtdAtrasado: number
  qtdPagoSemana: number
  qtdAguardandoAprovacao: number
}

export interface MembroFinanceiro {
  id: string
  nome: string
}

// ---------- Helpers ----------

function getInicioSemana(): string {
  const d = new Date()
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1) // segunda-feira
  d.setDate(diff)
  d.setHours(0, 0, 0, 0)
  return d.toISOString().split('T')[0]
}

function getFimSemana(): string {
  const d = new Date()
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? 0 : 7) // domingo
  d.setDate(diff)
  d.setHours(23, 59, 59, 999)
  return d.toISOString().split('T')[0]
}

function getLoteId(): string {
  const now = new Date()
  const year = now.getFullYear()
  const oneJan = new Date(year, 0, 1)
  const weekNum = Math.ceil(((now.getTime() - oneJan.getTime()) / 86400000 + oneJan.getDay() + 1) / 7)
  return `LOTE-${year}-S${String(weekNum).padStart(2, '0')}`
}

// Select simplificado sem join de responsavel (evita erro se FK name diferente)
const SELECT_FIELDS_SIMPLE = `
  id, numero_programacao, descricao, valor, valor_pago,
  data_vencimento, data_pagamento_desejada, data_pagamento_real,
  forma_pagamento, status, triado, lote_pagamento,
  parcela_numero, parcela_total, conta_pagar_principal_id,
  responsavel_id, created_by, numero_nf, arquivo_nf_url,
  conta_bancaria_id, created_at,
  fornecedor:fornecedores(id, razao_social, cnpj, cpf, dados_bancarios),
  projeto:projetos(id, nome),
  projeto_subgrupo:projeto_subgrupos(id, nome),
  bu:business_units(id, nome),
  criador:users!contas_pagar_created_by_fkey(id, nome),
  plano_contas_admin(id, nome, codigo)
`

// ---------- Fila da Semana (aprovados prontos pra pagar) ----------

export function useFilaSemana(filtros?: {
  busca?: string
  responsavel_id?: string
  bu_id?: string
  projeto_id?: string
  ate_data?: string // data limite para puxar pagamentos (default: fim da semana)
}) {
  return useQuery({
    queryKey: ['painel-fila-semana', filtros],
    queryFn: async () => {
      const dataLimite = filtros?.ate_data || getFimSemana()

      // Buscar todos aprovados com data de pagamento até a data limite
      // Isso inclui atrasados (data no passado) + os até a data selecionada
      let query = db
        .from('contas_pagar')
        .select(SELECT_FIELDS_SIMPLE)
        .in('status', ['aprovado_gerente', 'aprovado_diretoria', 'processado'])
        .lte('data_pagamento_desejada', dataLimite)
        .order('data_pagamento_desejada', { ascending: true })

      if (filtros?.busca) {
        query = query.ilike('descricao', `%${filtros.busca}%`)
      }
      if (filtros?.responsavel_id) {
        if (filtros.responsavel_id === '__sem__') {
          query = query.is('responsavel_id', null)
        } else {
          query = query.eq('responsavel_id', filtros.responsavel_id)
        }
      }
      if (filtros?.bu_id) {
        query = query.eq('bu_id', filtros.bu_id)
      }
      if (filtros?.projeto_id) {
        query = query.eq('projeto_id', filtros.projeto_id)
      }

      const { data, error } = await query
      if (error) {
        console.error('Erro fila semana:', error)
        throw error
      }

      // Buscar nomes dos responsáveis separadamente
      const responsavelIds = [...new Set((data || []).map((c: any) => c.responsavel_id).filter(Boolean))]
      let responsavelMap: Record<string, string> = {}
      if (responsavelIds.length > 0) {
        const { data: users } = await db
          .from('users')
          .select('id, nome')
          .in('id', responsavelIds)
        for (const u of users || []) {
          responsavelMap[u.id] = u.nome
        }
      }

      // Adicionar nome do responsável
      return ((data || []) as ContaPagarPainel[]).map((c) => ({
        ...c,
        responsavel: c.responsavel_id && responsavelMap[c.responsavel_id]
          ? { id: c.responsavel_id, nome: responsavelMap[c.responsavel_id] }
          : null,
      }))
    },
  })
}

// ---------- Todos aprovados (não só da semana) ----------

export function useAprovados(filtros?: {
  busca?: string
  responsavel_id?: string
  periodo?: string
}) {
  return useQuery({
    queryKey: ['painel-aprovados', filtros],
    queryFn: async () => {
      let query = db
        .from('contas_pagar')
        .select(SELECT_FIELDS_SIMPLE)
        .in('status', ['aprovado_gerente', 'aprovado_diretoria'])
        .order('data_pagamento_desejada', { ascending: true })

      if (filtros?.busca) {
        query = query.or(
          `descricao.ilike.%${filtros.busca}%,numero_programacao.ilike.%${filtros.busca}%`
        )
      }
      if (filtros?.responsavel_id) {
        query = query.eq('responsavel_id', filtros.responsavel_id)
      }

      const { data, error } = await query
      if (error) throw error
      return (data || []) as ContaPagarPainel[]
    },
  })
}

// ---------- Parcelas agrupadas ----------

export function useParcelas(filtros?: { busca?: string }) {
  return useQuery({
    queryKey: ['painel-parcelas', filtros],
    queryFn: async () => {
      let query = db
        .from('contas_pagar')
        .select(SELECT_FIELDS_SIMPLE)
        .not('parcela_total', 'is', null)
        .gt('parcela_total', 1)
        .order('conta_pagar_principal_id', { ascending: true })
        .order('parcela_numero', { ascending: true })

      if (filtros?.busca) {
        query = query.or(
          `descricao.ilike.%${filtros.busca}%,numero_programacao.ilike.%${filtros.busca}%`
        )
      }

      const { data, error } = await query
      if (error) throw error

      // Agrupar por conta_pagar_principal_id ou pelo próprio id se for a principal
      const grupos: Record<string, ContaPagarPainel[]> = {}
      for (const item of (data || []) as ContaPagarPainel[]) {
        const key = item.conta_pagar_principal_id || item.id
        if (!grupos[key]) grupos[key] = []
        grupos[key].push(item)
      }

      return Object.values(grupos).filter((g) => g.length > 0)
    },
  })
}

// ---------- Histórico (pagos/conciliados) ----------

export function useHistoricoPagamentos(filtros?: {
  busca?: string
  periodo_inicio?: string
  periodo_fim?: string
  projeto_id?: string
  fornecedor_busca?: string
}) {
  return useQuery({
    queryKey: ['painel-historico', filtros],
    queryFn: async () => {
      let query = db
        .from('contas_pagar')
        .select(SELECT_FIELDS_SIMPLE)
        .in('status', ['pago', 'parcial', 'conciliado', 'processado'])
        .order('data_pagamento_real', { ascending: false, nullsFirst: false })
        .order('updated_at', { ascending: false })
        .limit(200)

      if (filtros?.busca) {
        query = query.or(
          `descricao.ilike.%${filtros.busca}%,numero_programacao.ilike.%${filtros.busca}%`
        )
      }
      if (filtros?.periodo_inicio) {
        query = query.gte('data_pagamento_real', filtros.periodo_inicio)
      }
      if (filtros?.periodo_fim) {
        query = query.lte('data_pagamento_real', filtros.periodo_fim)
      }
      if (filtros?.projeto_id) {
        query = query.eq('projeto_id', filtros.projeto_id)
      }

      const { data, error } = await query
      if (error) throw error
      return (data || []) as ContaPagarPainel[]
    },
  })
}

// ---------- Resumo KPIs ----------

export function useResumoSemanal() {
  return useQuery({
    queryKey: ['painel-resumo-semanal'],
    queryFn: async () => {
      const hoje = new Date().toISOString().split('T')[0]
      const inicioSemana = getInicioSemana()
      const fimSemana = getFimSemana()

      // Buscar tudo que é relevante
      const { data, error } = await db
        .from('contas_pagar')
        .select('status, valor, valor_pago, data_pagamento_desejada, data_pagamento_real, data_vencimento')

      if (error) throw error

      const todos = (data || []) as any[]

      // Total da semana (aprovados com data de pagamento nesta semana)
      const daSemana = todos.filter(
        (c: any) =>
          ['aprovado_gerente', 'aprovado_diretoria', 'processado'].includes(c.status) &&
          c.data_pagamento_desejada >= inicioSemana &&
          c.data_pagamento_desejada <= fimSemana
      )

      // Atrasados (aprovados com data passada e não pagos)
      const atrasados = todos.filter(
        (c: any) =>
          ['aprovado_gerente', 'aprovado_diretoria'].includes(c.status) &&
          (c.data_pagamento_desejada < hoje || (c.data_vencimento && c.data_vencimento < hoje))
      )

      // Pagos esta semana
      const pagosSemana = todos.filter(
        (c: any) =>
          ['pago', 'conciliado'].includes(c.status) &&
          c.data_pagamento_real &&
          c.data_pagamento_real >= inicioSemana &&
          c.data_pagamento_real <= fimSemana
      )

      // Aguardando aprovação
      const aguardando = todos.filter((c: any) => c.status === 'pendente' || c.status === 'aprovado_gerente')

      return {
        totalSemana: daSemana.reduce((s: number, c: any) => s + (c.valor || 0), 0),
        totalAtrasado: atrasados.reduce((s: number, c: any) => s + (c.valor || 0), 0),
        totalPagoSemana: pagosSemana.reduce((s: number, c: any) => s + (c.valor_pago || c.valor || 0), 0),
        totalAguardandoAprovacao: aguardando.reduce((s: number, c: any) => s + (c.valor || 0), 0),
        qtdSemana: daSemana.length,
        qtdAtrasado: atrasados.length,
        qtdPagoSemana: pagosSemana.length,
        qtdAguardandoAprovacao: aguardando.length,
      } as ResumoSemanal
    },
  })
}

// ---------- Calendário mensal ----------

export function useCalendario(mes: number, ano: number) {
  return useQuery({
    queryKey: ['painel-calendario', mes, ano],
    queryFn: async () => {
      const inicio = `${ano}-${String(mes).padStart(2, '0')}-01`
      const ultimoDia = new Date(ano, mes, 0).getDate()
      const fim = `${ano}-${String(mes).padStart(2, '0')}-${ultimoDia}`

      const { data, error } = await db
        .from('contas_pagar')
        .select('id, descricao, valor, data_pagamento_desejada, data_pagamento_real, status, forma_pagamento, fornecedor:fornecedores(razao_social)')
        .or(`data_pagamento_desejada.gte.${inicio},data_pagamento_real.gte.${inicio}`)
        .or(`data_pagamento_desejada.lte.${fim},data_pagamento_real.lte.${fim}`)
        .in('status', ['aprovado_gerente', 'aprovado_diretoria', 'processado', 'pago', 'conciliado'])
        .order('data_pagamento_desejada', { ascending: true })

      if (error) throw error

      // Agrupar por data
      const porDia: Record<string, any[]> = {}
      for (const item of data || []) {
        const dia = item.data_pagamento_real || item.data_pagamento_desejada
        if (!dia) continue
        if (!porDia[dia]) porDia[dia] = []
        porDia[dia].push(item)
      }

      return porDia
    },
  })
}

// ---------- Membros do financeiro (pra atribuir responsável) ----------

export function useMembrosFinanceiro() {
  return useQuery({
    queryKey: ['membros-financeiro'],
    queryFn: async () => {
      const { data, error } = await db
        .from('users')
        .select('id, nome, role')
        .in('role', ['financeiro', 'gerente', 'diretoria'])
        .eq('ativo', true)
        .order('nome')

      if (error) throw error
      return (data || []) as MembroFinanceiro[]
    },
  })
}

// ---------- Mutations ----------

export function useAtribuirResponsavel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ ids, responsavel_id }: { ids: string[]; responsavel_id: string }) => {
      const { error } = await db
        .from('contas_pagar')
        .update({ responsavel_id })
        .in('id', ids)
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['painel-fila-semana'] })
      qc.invalidateQueries({ queryKey: ['painel-aprovados'] })
    },
  })
}

export function useMarcarPago() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      ids,
      data_pagamento_real,
      conta_bancaria_id,
    }: {
      ids: string[]
      data_pagamento_real?: string
      conta_bancaria_id?: string
    }) => {
      const dataPgto = data_pagamento_real || new Date().toISOString().split('T')[0]
      for (const id of ids) {
        const { data: cp } = await db.from('contas_pagar').select('valor').eq('id', id).single()
        const updateData: Record<string, unknown> = {
          status: 'pago',
          valor_pago: cp?.valor || 0,
          data_pagamento_real: dataPgto,
        }
        if (conta_bancaria_id) {
          updateData.conta_bancaria_id = conta_bancaria_id
        }
        const { error } = await db
          .from('contas_pagar')
          .update(updateData)
          .eq('id', id)
        if (error) throw error
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['painel-fila-semana'] })
      qc.invalidateQueries({ queryKey: ['painel-aprovados'] })
      qc.invalidateQueries({ queryKey: ['painel-historico'] })
      qc.invalidateQueries({ queryKey: ['painel-resumo-semanal'] })
      qc.invalidateQueries({ queryKey: ['contas-a-pagar'] })
    },
  })
}

export function useAdiarPagamento() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ ids, nova_data }: { ids: string[]; nova_data: string }) => {
      const { error } = await db
        .from('contas_pagar')
        .update({ data_pagamento_desejada: nova_data })
        .in('id', ids)
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['painel-fila-semana'] })
      qc.invalidateQueries({ queryKey: ['painel-aprovados'] })
      qc.invalidateQueries({ queryKey: ['painel-resumo-semanal'] })
    },
  })
}

export function useGerarLote() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ ids }: { ids: string[] }) => {
      const lote = getLoteId()
      const { error } = await db
        .from('contas_pagar')
        .update({ lote_pagamento: lote })
        .in('id', ids)
      if (error) throw error
      return lote
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['painel-fila-semana'] })
    },
  })
}

export function useUploadComprovantePainel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const ext = file.name.split('.').pop()
      const path = `comprovantes-manual/${id}/${Date.now()}.${ext}`

      const { error: uploadError } = await supabase.storage
        .from('notas-fiscais')
        .upload(path, file, { upsert: true })
      if (uploadError) throw uploadError

      const { error: updateError } = await db
        .from('contas_pagar')
        .update({ comprovante_url: path })
        .eq('id', id)
      if (updateError) throw updateError
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['painel-fila-semana'] })
      qc.invalidateQueries({ queryKey: ['painel-historico'] })
    },
  })
}

// ---------- Export helpers ----------

export { getLoteId, getInicioSemana, getFimSemana }
