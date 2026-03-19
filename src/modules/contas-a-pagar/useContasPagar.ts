import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type {
  ContaPagar,
  StatusPagamento,
  Aprovacao,
  PlanoContasAdmin,
  SubgrupoFaixaPreco,
  Fornecedor,
  ProjetoGrupo,
} from '@/types'

// ---------- Types ----------

export interface ContaPagarInsert {
  empresa_id?: string
  fornecedor_id: string
  bu_id: string
  projeto_id?: string
  projeto_subgrupo_id?: string
  plano_contas_admin_id?: string
  descricao: string
  valor: number // centavos
  numero_nf?: string
  quantidade: number
  valor_unitario: number // centavos
  tipo_item?: 'produto' | 'servico'
  data_vencimento?: string
  data_pagamento_desejada: string
  forma_pagamento: string
  recorrente?: boolean
  frequencia_recorrencia?: string
  arquivo_nf_url?: string
  // Vínculo com NF e retenções tributárias
  nf_recebida_id?: string
  iss_retido?: boolean
  iss_valor?: number
  is_iss_municipio?: boolean
  irrf_retido?: boolean
  irrf_valor?: number
  pis_retido?: boolean
  pis_valor?: number
  cofins_retido?: boolean
  cofins_valor?: number
  csll_retido?: boolean
  csll_valor?: number
  tipo_retencao?: string
  conta_pagar_principal_id?: string
  item_orcamento_id?: string
  parcela_numero?: number
  parcela_total?: number
  created_by: string
}

export interface ContaPagarFilters {
  busca?: string
  status?: StatusPagamento | StatusPagamento[] | 'todos'
  bu_id?: string
  projeto_id?: string
  fornecedor_id?: string
  data_inicio?: string
  data_fim?: string
  triado?: boolean
  page: number
  pageSize: number
}

interface ContaPagarListResult {
  data: ContaPagar[]
  count: number
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Database type is placeholder until generated via Supabase CLI
const db = supabase as any

const CONTAS_PAGAR_SELECT = `
  *,
  empresas(razao_social, cnpj),
  fornecedores(razao_social, cnpj, cpf, dados_bancarios),
  projetos(nome),
  business_units(nome),
  projeto_subgrupos(nome, grupo_id),
  plano_contas_admin(codigo, nome),
  users:users!contas_pagar_created_by_fkey(nome),
  contas_bancarias(nome, banco_nome)
`

// ---------- API functions ----------

async function fetchContasPagar(filters: ContaPagarFilters): Promise<ContaPagarListResult> {
  const { busca, status, bu_id, projeto_id, fornecedor_id, data_inicio, data_fim, triado, page, pageSize } = filters

  let query = db
    .from('contas_pagar')
    .select(CONTAS_PAGAR_SELECT, { count: 'exact' })

  if (busca) {
    query = query.or(
      `descricao.ilike.%${busca}%,fornecedores.razao_social.ilike.%${busca}%,numero_nf.ilike.%${busca}%,numero_programacao.ilike.%${busca}%`
    )
  }

  if (status && status !== 'todos') {
    if (Array.isArray(status)) {
      query = query.in('status', status)
    } else {
      query = query.eq('status', status)
    }
  }

  if (bu_id) {
    query = query.eq('bu_id', bu_id)
  }

  if (projeto_id) {
    query = query.eq('projeto_id', projeto_id)
  }

  if (fornecedor_id) {
    query = query.eq('fornecedor_id', fornecedor_id)
  }

  if (data_inicio) {
    query = query.gte('data_pagamento_desejada', data_inicio)
  }

  if (data_fim) {
    query = query.lte('data_pagamento_desejada', data_fim)
  }

  if (triado !== undefined) {
    query = query.eq('triado', triado)
  }

  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  query = query.order('created_at', { ascending: false }).range(from, to)

  const { data, error, count } = await query

  if (error) throw new Error(error.message)

  return {
    data: (data ?? []) as ContaPagar[],
    count: count ?? 0,
  }
}

async function fetchContaPagar(id: string): Promise<ContaPagar & { aprovacoes: Aprovacao[] }> {
  const { data, error } = await db
    .from('contas_pagar')
    .select(CONTAS_PAGAR_SELECT)
    .eq('id', id)
    .single()

  if (error) throw new Error(error.message)

  // Buscar aprovacoes separadamente
  const { data: aprovacoes, error: aprError } = await db
    .from('aprovacoes')
    .select('*, aprovador:users!aprovacoes_aprovador_id_fkey(nome)')
    .eq('conta_pagar_id', id)
    .order('created_at', { ascending: true })

  if (aprError) throw new Error(aprError.message)

  return {
    ...(data as ContaPagar),
    aprovacoes: (aprovacoes ?? []) as Aprovacao[],
  }
}

async function createContaPagar(input: ContaPagarInsert): Promise<ContaPagar> {
  const { data, error } = await db
    .from('contas_pagar')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as ContaPagar
}

async function updateContaPagar(id: string, input: Partial<ContaPagarInsert>): Promise<ContaPagar> {
  // Se a conta estava devolvida, ao editar volta para pendente
  const { data: contaAtual } = await db
    .from('contas_pagar')
    .select('status')
    .eq('id', id)
    .single()

  const updatePayload = contaAtual?.status === 'devolvido'
    ? { ...input, status: 'pendente' }
    : input

  const { data, error } = await db
    .from('contas_pagar')
    .update(updatePayload)
    .eq('id', id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as ContaPagar
}

async function deleteContaPagar(id: string): Promise<void> {
  const { error } = await db
    .from('contas_pagar')
    .delete()
    .eq('id', id)

  if (error) throw new Error(error.message)
}

// ---------- Upload NF ----------

const MAX_UPLOAD_SIZE = 10 * 1024 * 1024 // 10MB

async function uploadNF(contaId: string, file: File): Promise<string> {
  if (file.size > MAX_UPLOAD_SIZE) {
    throw new Error('Arquivo muito grande. Tamanho maximo: 10MB.')
  }
  const ext = file.name.split('.').pop() || 'pdf'
  const path = `${contaId}/${Date.now()}.${ext}`

  const { error: uploadError } = await supabase.storage
    .from('notas-fiscais')
    .upload(path, file, { upsert: true })

  if (uploadError) throw new Error(uploadError.message)

  // Gerar URL assinada (ou publica)
  const { data: urlData } = supabase.storage
    .from('notas-fiscais')
    .getPublicUrl(path)

  const url = urlData.publicUrl

  // Atualizar a conta com a URL do arquivo
  const { error: updateError } = await db
    .from('contas_pagar')
    .update({ arquivo_nf_url: path })
    .eq('id', contaId)

  if (updateError) throw new Error(updateError.message)

  return url
}

export async function getNFUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('notas-fiscais')
    .createSignedUrl(path, 3600) // 1 hora

  if (error) throw new Error(error.message)
  return data.signedUrl
}

// ---------- Upload / Download Comprovante ----------

async function uploadComprovante(contaId: string, file: File): Promise<string> {
  if (file.size > MAX_UPLOAD_SIZE) {
    throw new Error('Arquivo muito grande. Tamanho maximo: 10MB.')
  }
  const ext = file.name.split('.').pop() || 'pdf'
  const path = `comprovantes-manual/${contaId}/${Date.now()}.${ext}`

  const { error: uploadError } = await supabase.storage
    .from('notas-fiscais')
    .upload(path, file, { upsert: true })

  if (uploadError) throw new Error(uploadError.message)

  const { error: updateError } = await db
    .from('contas_pagar')
    .update({ comprovante_url: path })
    .eq('id', contaId)

  if (updateError) throw new Error(updateError.message)

  return path
}

export async function getComprovanteUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('notas-fiscais')
    .createSignedUrl(path, 3600)

  if (error) throw new Error(error.message)
  return data.signedUrl
}

// ---------- Aprovacao ----------

async function aprovarContaPagar(
  contaId: string,
  nivel: 'gerente' | 'diretoria',
  acao: 'aprovado' | 'rejeitado' | 'devolvido',
  aprovadorId: string,
  justificativa?: string
): Promise<void> {
  // Buscar status atual para validar transição
  const { data: contaAtual, error: fetchError } = await db
    .from('contas_pagar')
    .select('status')
    .eq('id', contaId)
    .single()

  if (fetchError) throw new Error(fetchError.message)

  const statusAtual = contaAtual?.status as StatusPagamento
  const statusFinais = ['pago', 'conciliado']

  // Bloquear transições inválidas: contas já pagas/conciliadas não podem ser re-aprovadas
  if (statusFinais.includes(statusAtual) && acao === 'aprovado') {
    throw new Error(`Conta ja esta com status "${statusAtual}" e nao pode ser aprovada novamente.`)
  }

  // Validar que gerente só aprova pendentes, diretoria só aprova aprovado_gerente
  if (acao === 'aprovado') {
    if (nivel === 'gerente' && statusAtual !== 'pendente') {
      throw new Error(`Gerente so pode aprovar contas pendentes. Status atual: "${statusAtual}".`)
    }
    if (nivel === 'diretoria' && statusAtual !== 'aprovado_gerente' && statusAtual !== 'pendente') {
      throw new Error(`Diretoria so pode aprovar contas pendentes ou aprovadas pelo gerente. Status atual: "${statusAtual}".`)
    }
  }

  // Inserir registro de aprovacao
  const { error: aprError } = await db
    .from('aprovacoes')
    .insert({
      conta_pagar_id: contaId,
      aprovador_id: aprovadorId,
      nivel,
      acao,
      justificativa: justificativa || null,
    })

  if (aprError) throw new Error(aprError.message)

  // Atualizar status da conta
  let novoStatus: StatusPagamento = 'pendente'

  if (acao === 'aprovado') {
    novoStatus = nivel === 'gerente' ? 'aprovado_gerente' : 'aprovado_diretoria'
  } else if (acao === 'rejeitado') {
    novoStatus = 'rejeitado'
  } else if (acao === 'devolvido') {
    novoStatus = 'devolvido'
  }

  const { error: statusError } = await db
    .from('contas_pagar')
    .update({ status: novoStatus })
    .eq('id', contaId)

  if (statusError) throw new Error(statusError.message)
}

// ---------- Plano de Contas Admin ----------

async function fetchPlanoContasAdmin(): Promise<PlanoContasAdmin[]> {
  const { data, error } = await db
    .from('plano_contas_admin')
    .select('*')
    .eq('ativo', true)
    .eq('tipo', 'despesa')
    .order('ordem', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as PlanoContasAdmin[]
}

// ---------- Faixas de Preco ----------

async function fetchFaixaPreco(subgrupoId: string): Promise<SubgrupoFaixaPreco | null> {
  const { data, error } = await db
    .from('subgrupo_faixas_preco')
    .select('*')
    .eq('subgrupo_id', subgrupoId)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data as SubgrupoFaixaPreco | null
}

async function upsertFaixaPreco(
  subgrupoId: string,
  valorMinimo: number,
  valorMaximo: number,
  descricao?: string
): Promise<SubgrupoFaixaPreco> {
  const { data, error } = await db
    .from('subgrupo_faixas_preco')
    .upsert(
      {
        subgrupo_id: subgrupoId,
        valor_minimo: valorMinimo,
        valor_maximo: valorMaximo,
        descricao: descricao || null,
      },
      { onConflict: 'subgrupo_id' }
    )
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as SubgrupoFaixaPreco
}

// ---------- Dados de referencia ----------

async function fetchFornecedoresSelect(): Promise<Array<{ id: string; razao_social: string; dados_bancarios: Fornecedor['dados_bancarios'] }>> {
  const { data, error } = await db
    .from('fornecedores')
    .select('id, razao_social, dados_bancarios')
    .eq('ativo', true)
    .eq('status_cadastro', 'aprovado')
    .order('razao_social', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as Array<{ id: string; razao_social: string; dados_bancarios: Fornecedor['dados_bancarios'] }>
}

async function fetchProjetosSelect(): Promise<Array<{ id: string; nome: string; bu_id: string }>> {
  const { data, error } = await db
    .from('projetos')
    .select('id, nome, bu_id')
    .in('status', ['em_orcamento', 'aprovado', 'em_execucao'])
    .or('fechamento_financeiro.is.null,fechamento_financeiro.eq.false')
    .order('nome', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as Array<{ id: string; nome: string; bu_id: string }>
}

async function fetchProjetoGruposSelect(projetoId: string): Promise<ProjetoGrupo[]> {
  const { data, error } = await db
    .from('projeto_grupos')
    .select('*, subgrupos:projeto_subgrupos(id, grupo_id, nome, requer_descricao, ordem)')
    .eq('projeto_id', projetoId)
    .order('ordem', { ascending: true })

  if (error) throw new Error(error.message)

  // Deduplicar grupos pelo numero (safety net caso o banco tenha duplicatas)
  const seenNumero = new Set<number>()
  const grupos: ProjetoGrupo[] = []
  for (const raw of (data ?? []) as ProjetoGrupo[]) {
    if (seenNumero.has(raw.numero)) continue
    seenNumero.add(raw.numero)

    // Deduplicar subgrupos pelo nome dentro do grupo
    if (raw.subgrupos) {
      const seenNome = new Set<string>()
      raw.subgrupos = raw.subgrupos
        .sort((a, b) => a.ordem - b.ordem)
        .filter((s) => {
          if (seenNome.has(s.nome)) return false
          seenNome.add(s.nome)
          return true
        })
    }
    grupos.push(raw)
  }
  return grupos
}

async function fetchBusinessUnits(): Promise<Array<{ id: string; nome: string }>> {
  const { data, error } = await db
    .from('business_units')
    .select('id, nome')
    .eq('ativo', true)
    .order('nome', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as Array<{ id: string; nome: string }>
}

async function fetchApprovalThreshold(): Promise<number> {
  const { data, error } = await db
    .from('configuracoes')
    .select('valor')
    .eq('chave', 'approval_threshold')
    .single()

  if (error) return 1000000 // default R$ 10.000
  return (data?.valor as number) ?? 1000000
}

// ---------- Hooks ----------

export function useContasPagar(filters: ContaPagarFilters) {
  return useQuery({
    queryKey: ['contas-pagar', filters],
    queryFn: () => fetchContasPagar(filters),
  })
}

export function useContaPagar(id: string | undefined) {
  return useQuery({
    queryKey: ['conta-pagar', id],
    queryFn: () => fetchContaPagar(id!),
    enabled: !!id,
  })
}

export function useCreateContaPagar() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createContaPagar,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contas-pagar'] })
    },
  })
}

export function useUpdateContaPagar() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...data }: Partial<ContaPagarInsert> & { id: string }) =>
      updateContaPagar(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['contas-pagar'] })
      queryClient.invalidateQueries({ queryKey: ['conta-pagar', variables.id] })
    },
  })
}

export function useDeleteContaPagar() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteContaPagar,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contas-pagar'] })
    },
  })
}

export function useToggleTriagem() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, triado, userId }: { id: string; triado: boolean; userId: string }) => {
      const update = triado
        ? { triado: true, triado_em: new Date().toISOString(), triado_por: userId }
        : { triado: false, triado_em: null, triado_por: null }

      const { error } = await db
        .from('contas_pagar')
        .update(update)
        .eq('id', id)

      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contas-pagar'] })
    },
  })
}

export function useUploadNF() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ contaId, file }: { contaId: string; file: File }) =>
      uploadNF(contaId, file),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['conta-pagar', variables.contaId] })
    },
  })
}

export function useUploadComprovante() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ contaId, file }: { contaId: string; file: File }) =>
      uploadComprovante(contaId, file),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['conta-pagar', variables.contaId] })
      queryClient.invalidateQueries({ queryKey: ['contas-pagar'] })
    },
  })
}

export function useAprovarContaPagar() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      contaId,
      nivel,
      acao,
      aprovadorId,
      justificativa,
    }: {
      contaId: string
      nivel: 'gerente' | 'diretoria'
      acao: 'aprovado' | 'rejeitado' | 'devolvido'
      aprovadorId: string
      justificativa?: string
    }) => aprovarContaPagar(contaId, nivel, acao, aprovadorId, justificativa),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['conta-pagar', variables.contaId] })
      queryClient.invalidateQueries({ queryKey: ['contas-pagar'] })
      queryClient.invalidateQueries({ queryKey: ['contas-pagar-pending-count'] })
      // Atualizar totais realizados nos projetos (grupo/subgrupo)
      queryClient.invalidateQueries({ queryKey: ['projeto-realizados'] })
      queryClient.invalidateQueries({ queryKey: ['projeto-orcamento'] })
      queryClient.invalidateQueries({ queryKey: ['bi-pagamentos'] })
      queryClient.invalidateQueries({ queryKey: ['fila-semana'] })
      queryClient.invalidateQueries({ queryKey: ['resumo-semanal'] })
    },
  })
}

export function usePlanoContasAdmin() {
  return useQuery({
    queryKey: ['plano-contas-admin'],
    queryFn: fetchPlanoContasAdmin,
    staleTime: 5 * 60 * 1000,
  })
}

export function useFaixaPreco(subgrupoId: string | undefined) {
  return useQuery({
    queryKey: ['faixa-preco', subgrupoId],
    queryFn: () => fetchFaixaPreco(subgrupoId!),
    enabled: !!subgrupoId,
  })
}

export function useUpsertFaixaPreco() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      subgrupoId,
      valorMinimo,
      valorMaximo,
      descricao,
    }: {
      subgrupoId: string
      valorMinimo: number
      valorMaximo: number
      descricao?: string
    }) => upsertFaixaPreco(subgrupoId, valorMinimo, valorMaximo, descricao),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['faixa-preco', variables.subgrupoId] })
    },
  })
}

export function usePendingSummary(filters?: {
  bu_id?: string
  projeto_id?: string
  data_inicio?: string
  data_fim?: string
}) {
  return useQuery({
    queryKey: ['contas-pagar', 'pending-summary', filters?.bu_id, filters?.projeto_id, filters?.data_inicio, filters?.data_fim],
    queryFn: async () => {
      let query = db
        .from('contas_pagar')
        .select('id, valor, bu_id, projeto_id, business_units(nome), projetos(nome, cliente_id, clientes(razao_social))')
        .eq('status', 'pendente')

      if (filters?.bu_id) {
        query = query.eq('bu_id', filters.bu_id)
      }
      if (filters?.projeto_id) {
        query = query.eq('projeto_id', filters.projeto_id)
      }
      if (filters?.data_inicio) {
        query = query.gte('data_pagamento_desejada', filters.data_inicio)
      }
      if (filters?.data_fim) {
        query = query.lte('data_pagamento_desejada', filters.data_fim)
      }

      const { data, error } = await query

      if (error) throw new Error(error.message)
      if (!data) return { total: 0, count: 0, byBU: [], byProjeto: [], byCliente: [] }

      const items = data as any[]
      let total = 0
      const byBUMap = new Map<string, { nome: string; total: number; count: number }>()
      const byProjetoMap = new Map<string, { nome: string; total: number; count: number }>()
      const byClienteMap = new Map<string, { nome: string; total: number; count: number }>()

      for (const c of items) {
        total += c.valor || 0

        const buName = c.business_units?.nome ?? 'Sem BU'
        const buEntry = byBUMap.get(c.bu_id) ?? { nome: buName, total: 0, count: 0 }
        buEntry.total += c.valor || 0
        buEntry.count += 1
        byBUMap.set(c.bu_id, buEntry)

        if (c.projeto_id && c.projetos) {
          const projName = c.projetos.nome ?? 'Sem Projeto'
          const projEntry = byProjetoMap.get(c.projeto_id) ?? { nome: projName, total: 0, count: 0 }
          projEntry.total += c.valor || 0
          projEntry.count += 1
          byProjetoMap.set(c.projeto_id, projEntry)

          const clienteId = c.projetos.cliente_id
          const clienteNome = c.projetos.clientes?.razao_social
          if (clienteId && clienteNome) {
            const clienteEntry = byClienteMap.get(clienteId) ?? { nome: clienteNome, total: 0, count: 0 }
            clienteEntry.total += c.valor || 0
            clienteEntry.count += 1
            byClienteMap.set(clienteId, clienteEntry)
          }
        }
      }

      return {
        total,
        count: items.length,
        byBU: Array.from(byBUMap.values()).sort((a, b) => b.total - a.total),
        byProjeto: Array.from(byProjetoMap.values()).sort((a, b) => b.total - a.total),
        byCliente: Array.from(byClienteMap.values()).sort((a, b) => b.total - a.total),
      }
    },
  })
}

// ---------- Baixa Manual (registrar pagamento) ----------

export function useRegistrarPagamento() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: {
      conta_id: string
      valor: number
      data_pagamento: string
      conta_bancaria_id: string
      forma_pagamento?: string
      observacao?: string
      created_by?: string
    }) => {
      // Atualizar conta a pagar com valor pago e data
      const { data: conta, error: errFetch } = await db
        .from('contas_pagar')
        .select('valor, valor_pago')
        .eq('id', input.conta_id)
        .single()

      if (errFetch) throw new Error(errFetch.message)

      const novoValorPago = (conta.valor_pago || 0) + input.valor
      const novoStatus = novoValorPago >= (conta.valor || 0) ? 'pago' : 'parcial'

      const { error: errUpdate } = await db
        .from('contas_pagar')
        .update({
          valor_pago: novoValorPago,
          status: novoStatus,
          data_pagamento: input.data_pagamento,
          conta_bancaria_id: input.conta_bancaria_id,
        })
        .eq('id', input.conta_id)

      if (errUpdate) throw new Error(errUpdate.message)

      return { novoValorPago, novoStatus }
    },
    onSuccess: (_d, vars) => {
      queryClient.invalidateQueries({ queryKey: ['conta-pagar', vars.conta_id] })
      queryClient.invalidateQueries({ queryKey: ['contas-pagar'] })
      queryClient.invalidateQueries({ queryKey: ['fluxo-caixa'] })
      queryClient.invalidateQueries({ queryKey: ['bi-pagamentos'] })
      queryClient.invalidateQueries({ queryKey: ['projeto-realizados'] })
    },
  })
}

export function usePendingContasCount() {
  return useQuery({
    queryKey: ['contas-pagar-pending-count'],
    queryFn: async () => {
      const { count, error } = await db
        .from('contas_pagar')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pendente')
      if (error) throw new Error(error.message)
      return count ?? 0
    },
  })
}

// Dados de referencia — novos hooks cascading

export function useBusinessUnitsWithType() {
  return useQuery({
    queryKey: ['business-units-with-type'],
    queryFn: async () => {
      const { data, error } = await db
        .from('business_units')
        .select('id, nome, tipo_bu')
        .eq('ativo', true)
        .order('nome', { ascending: true })
      if (error) throw new Error(error.message)
      return (data ?? []) as Array<{ id: string; nome: string; tipo_bu: string }>
    },
    staleTime: 5 * 60 * 1000,
  })
}

export function useClientesByBU(buId: string | undefined) {
  return useQuery({
    queryKey: ['clientes-by-bu', buId],
    queryFn: async () => {
      // Busca clientes que possuem projetos nesta BU
      const { data, error } = await db
        .from('projetos')
        .select('cliente_id, clientes(id, razao_social)')
        .eq('bu_id', buId!)
        .in('status', ['aprovado', 'em_execucao', 'em_orcamento'])
        .not('cliente_id', 'is', null)
      if (error) throw new Error(error.message)

      // Deduplica clientes
      const map = new Map<string, { id: string; razao_social: string }>()
      for (const row of data ?? []) {
        const c = (row as any).clientes
        if (c && !map.has(c.id)) {
          map.set(c.id, { id: c.id, razao_social: c.razao_social })
        }
      }
      return Array.from(map.values()).sort((a, b) => a.razao_social.localeCompare(b.razao_social))
    },
    enabled: !!buId,
    staleTime: 2 * 60 * 1000,
  })
}

export function useProjetosFiltered(buId: string | undefined, clienteId: string | undefined) {
  return useQuery({
    queryKey: ['projetos-filtered', buId, clienteId],
    queryFn: async () => {
      let query = db
        .from('projetos')
        .select('id, nome, bu_id')
        .in('status', ['aprovado', 'em_execucao', 'em_orcamento'])
        .order('nome', { ascending: true })

      if (buId) {
        query = query.eq('bu_id', buId)
      }
      if (clienteId) {
        query = query.eq('cliente_id', clienteId)
      }

      const { data, error } = await query
      if (error) throw new Error(error.message)
      return (data ?? []) as Array<{ id: string; nome: string; bu_id: string }>
    },
    enabled: !!buId,
    staleTime: 2 * 60 * 1000,
  })
}

export function useSearchFornecedores(termo: string) {
  return useQuery({
    queryKey: ['fornecedores-search', termo],
    queryFn: async () => {
      const { data, error } = await db
        .from('fornecedores')
        .select('id, razao_social, nome_fantasia, cnpj, cpf, dados_bancarios, subgrupo_padrao')
        .eq('ativo', true)
        .eq('status_cadastro', 'aprovado')
        .or(
          `razao_social.ilike.%${termo}%,nome_fantasia.ilike.%${termo}%,cnpj.ilike.%${termo}%,cpf.ilike.%${termo}%`
        )
        .order('razao_social', { ascending: true })
        .limit(15)

      if (error) throw new Error(error.message)
      return (data ?? []) as Array<{
        id: string
        razao_social: string
        nome_fantasia?: string
        cnpj?: string
        cpf?: string
        dados_bancarios: Fornecedor['dados_bancarios']
        subgrupo_padrao?: string
      }>
    },
    enabled: termo.length >= 2,
    staleTime: 30 * 1000,
  })
}

// Dados de referencia (legado)
export function useFornecedoresSelect() {
  return useQuery({
    queryKey: ['fornecedores-select'],
    queryFn: fetchFornecedoresSelect,
    staleTime: 5 * 60 * 1000,
  })
}

export function useProjetosSelect() {
  return useQuery({
    queryKey: ['projetos-select'],
    queryFn: fetchProjetosSelect,
    staleTime: 2 * 60 * 1000,
  })
}

export function useProjetoGruposSelect(projetoId: string | undefined) {
  return useQuery({
    queryKey: ['projeto-grupos-select', projetoId],
    queryFn: () => fetchProjetoGruposSelect(projetoId!),
    enabled: !!projetoId,
  })
}

export function useBusinessUnitsSelect() {
  return useQuery({
    queryKey: ['business-units-select'],
    queryFn: fetchBusinessUnits,
    staleTime: 5 * 60 * 1000,
  })
}

export function useApprovalThreshold() {
  return useQuery({
    queryKey: ['approval-threshold'],
    queryFn: fetchApprovalThreshold,
    staleTime: 10 * 60 * 1000,
  })
}

// ---------- Export de pagamentos ----------

export async function fetchContasPagarForExport(filters: Omit<ContaPagarFilters, 'page' | 'pageSize'>): Promise<ContaPagar[]> {
  const { busca, status, bu_id, projeto_id, fornecedor_id, data_inicio, data_fim, triado } = filters

  let query = db
    .from('contas_pagar')
    .select(CONTAS_PAGAR_SELECT)

  if (busca) {
    query = query.or(
      `descricao.ilike.%${busca}%,fornecedores.razao_social.ilike.%${busca}%,numero_nf.ilike.%${busca}%,numero_programacao.ilike.%${busca}%`
    )
  }

  if (status && status !== 'todos') {
    if (Array.isArray(status)) {
      query = query.in('status', status)
    } else {
      query = query.eq('status', status)
    }
  }

  if (bu_id) {
    query = query.eq('bu_id', bu_id)
  }

  if (projeto_id) {
    query = query.eq('projeto_id', projeto_id)
  }

  if (fornecedor_id) {
    query = query.eq('fornecedor_id', fornecedor_id)
  }

  if (data_inicio) {
    query = query.gte('data_pagamento_desejada', data_inicio)
  }

  if (data_fim) {
    query = query.lte('data_pagamento_desejada', data_fim)
  }

  if (triado !== undefined) {
    query = query.eq('triado', triado)
  }

  query = query.order('created_at', { ascending: false }).limit(5000)

  const { data, error } = await query

  if (error) throw new Error(error.message)

  return (data ?? []) as ContaPagar[]
}

// ---------- Totais geral + por BU ----------

export interface TotaisPagar {
  totalGeral: number
  totalPago: number
  quantidade: number
  porBU: Array<{ buId: string; buNome: string; total: number; totalPago: number; count: number }>
}

export function useTotaisPagar(filters?: {
  status?: string | string[]
  bu_id?: string
  projeto_id?: string
  data_inicio?: string
  data_fim?: string
}) {
  return useQuery({
    queryKey: ['contas-pagar-totais', filters],
    queryFn: async (): Promise<TotaisPagar> => {
      let query = db
        .from('contas_pagar')
        .select('valor, valor_pago, status, bu_id, business_units(nome)')

      if (filters?.status) {
        if (Array.isArray(filters.status)) {
          query = query.in('status', filters.status)
        } else if (filters.status !== 'todos') {
          query = query.eq('status', filters.status)
        }
      }
      if (filters?.bu_id) query = query.eq('bu_id', filters.bu_id)
      if (filters?.projeto_id) query = query.eq('projeto_id', filters.projeto_id)
      if (filters?.data_inicio) query = query.gte('data_pagamento_desejada', filters.data_inicio)
      if (filters?.data_fim) query = query.lte('data_pagamento_desejada', filters.data_fim)

      const { data, error } = await query
      if (error) throw new Error(error.message)

      const items = (data ?? []) as any[]
      let totalGeral = 0
      let totalPago = 0

      const buMap = new Map<string, { buNome: string; total: number; totalPago: number; count: number }>()

      for (const item of items) {
        const valor = item.valor || 0
        const pago = item.valor_pago || 0
        totalGeral += valor
        totalPago += pago

        const buId = item.bu_id || '_sem_bu'
        const buNome = item.business_units?.nome || 'Sem BU'
        const entry = buMap.get(buId) || { buNome, total: 0, totalPago: 0, count: 0 }
        entry.total += valor
        entry.totalPago += pago
        entry.count++
        buMap.set(buId, entry)
      }

      return {
        totalGeral,
        totalPago,
        quantidade: items.length,
        porBU: Array.from(buMap.entries())
          .map(([buId, v]) => ({ buId, ...v }))
          .sort((a, b) => b.total - a.total),
      }
    },
  })
}

// ---------- Constantes ----------

export const STATUS_LABELS: Record<string, string> = {
  pendente: 'Pendente',
  aprovado_gerente: 'Aprovado (Gerente)',
  aprovado_diretoria: 'Aprovado (Diretoria)',
  processado: 'Processado',
  pago: 'Pago',
  parcial: 'Parcial',
  conciliado: 'Conciliado',
  rejeitado: 'Rejeitado',
  devolvido: 'Devolvido',
}

export const STATUS_COLORS: Record<string, string> = {
  pendente: 'warning',
  aprovado_gerente: 'info',
  aprovado_diretoria: 'info',
  processado: 'secondary',
  pago: 'success',
  parcial: 'warning',
  conciliado: 'success',
  rejeitado: 'destructive',
  devolvido: 'warning',
}

export const FORMA_PAGAMENTO_LABELS: Record<string, string> = {
  boleto: 'Boleto',
  ted: 'TED',
  pix: 'PIX',
  gps: 'GPS',
  darf: 'DARF',
  concessionaria: 'Concessionaria',
}
