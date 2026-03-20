import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { LancamentoCartaoParseado } from '@/lib/parseFaturaSantander'

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Database type is placeholder
const db = supabase as any

// ---------- Types ----------

export interface CartaoCorporativo {
  id: string
  nome: string
  ultimos_digitos: string | null
  bandeira: string
  responsavel_id: string | null
  empresa_id: string | null
  limite: number
  ativo: boolean
  created_at: string
  // joined
  responsavel_nome?: string
}

export interface CartaoFatura {
  id: string
  cartao_id: string
  mes_referencia: string
  data_vencimento: string | null
  valor_total: number
  arquivo_nome: string | null
  arquivo_url: string | null
  total_lancamentos: number
  lancamentos_classificados: number
  status: string
  conta_pagar_id: string | null
  importado_por: string | null
  created_at: string
  // joined
  cartao_nome?: string
}

export interface CartaoLancamento {
  id: string
  fatura_id: string
  data: string
  descricao: string
  valor: number
  categoria_auto: string | null
  tipo_despesa: string | null
  projeto_id: string | null
  subgrupo_id: string | null
  plano_contas_admin_id: string | null
  bu_id: string | null
  classificado_por: string | null
  classificado_em: string | null
  observacao: string | null
  created_at: string
}

export interface CartaoInsert {
  nome: string
  ultimos_digitos?: string
  bandeira?: string
  responsavel_id?: string | null
  empresa_id?: string | null
  limite?: number
  ativo?: boolean
}

export interface ImportarFaturaInput {
  cartaoId: string
  mesReferencia: string
  dataVencimento: string | null
  lancamentos: LancamentoCartaoParseado[]
  userId: string
  arquivoNome?: string
}

export interface ClassificarLancamentoInput {
  id: string
  tipo_despesa: string // 'projeto' | 'administrativa'
  projeto_id?: string | null
  subgrupo_id?: string | null
  plano_contas_admin_id?: string | null
  bu_id?: string | null
  observacao?: string | null
  classificado_por: string
}

// ---------- API functions ----------

async function fetchCartoes(): Promise<CartaoCorporativo[]> {
  const { data, error } = await db
    .from('cartoes_corporativos')
    .select('*')
    .order('nome', { ascending: true })

  if (error) throw new Error(error.message)

  const cartoes = (data ?? []) as CartaoCorporativo[]

  // Join responsavel name
  const userIds = cartoes
    .map((c) => c.responsavel_id)
    .filter((id): id is string => !!id)

  if (userIds.length > 0) {
    const { data: users } = await db
      .from('users')
      .select('id, nome')
      .in('id', userIds)

    const userMap = new Map<string, string>((users ?? []).map((u: { id: string; nome: string }) => [u.id, u.nome]))
    for (const cartao of cartoes) {
      if (cartao.responsavel_id) {
        cartao.responsavel_nome = userMap.get(cartao.responsavel_id) ?? undefined
      }
    }
  }

  return cartoes
}

async function fetchCartao(id: string): Promise<CartaoCorporativo> {
  const { data, error } = await db
    .from('cartoes_corporativos')
    .select('*')
    .eq('id', id)
    .single()

  if (error) throw new Error(error.message)
  return data as CartaoCorporativo
}

async function createCartao(input: CartaoInsert): Promise<CartaoCorporativo> {
  const { data, error } = await db
    .from('cartoes_corporativos')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as CartaoCorporativo
}

async function updateCartao(id: string, input: Partial<CartaoInsert>): Promise<CartaoCorporativo> {
  const { data, error } = await db
    .from('cartoes_corporativos')
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as CartaoCorporativo
}

async function fetchFaturas(cartaoId?: string): Promise<CartaoFatura[]> {
  let query = db
    .from('cartao_faturas')
    .select('*')
    .order('created_at', { ascending: false })

  if (cartaoId) {
    query = query.eq('cartao_id', cartaoId)
  }

  const { data, error } = await query
  if (error) throw new Error(error.message)

  const faturas = (data ?? []) as CartaoFatura[]

  // Join cartao nome
  const cartaoIds = [...new Set(faturas.map((f) => f.cartao_id))]
  if (cartaoIds.length > 0) {
    const { data: cartoes } = await db
      .from('cartoes_corporativos')
      .select('id, nome')
      .in('id', cartaoIds)

    const cartaoMap = new Map<string, string>((cartoes ?? []).map((c: { id: string; nome: string }) => [c.id, c.nome]))
    for (const fatura of faturas) {
      fatura.cartao_nome = cartaoMap.get(fatura.cartao_id) ?? undefined
    }
  }

  return faturas
}

async function fetchFatura(id: string): Promise<CartaoFatura> {
  const { data, error } = await db
    .from('cartao_faturas')
    .select('*')
    .eq('id', id)
    .single()

  if (error) throw new Error(error.message)

  const fatura = data as CartaoFatura

  // Join cartao nome
  const { data: cartao } = await db
    .from('cartoes_corporativos')
    .select('nome')
    .eq('id', fatura.cartao_id)
    .single()

  if (cartao) {
    fatura.cartao_nome = (cartao as { nome: string }).nome
  }

  return fatura
}

async function importarFatura(input: ImportarFaturaInput): Promise<CartaoFatura> {
  // 1. Create fatura
  const { data: fatura, error: faturaError } = await db
    .from('cartao_faturas')
    .insert({
      cartao_id: input.cartaoId,
      mes_referencia: input.mesReferencia,
      data_vencimento: input.dataVencimento,
      valor_total: input.lancamentos.reduce((acc, l) => acc + l.valor, 0),
      total_lancamentos: input.lancamentos.length,
      lancamentos_classificados: 0,
      status: 'pendente',
      arquivo_nome: input.arquivoNome ?? null,
      importado_por: input.userId,
    })
    .select()
    .single()

  if (faturaError) throw new Error(faturaError.message)

  const faturaId = (fatura as CartaoFatura).id

  // 2. Batch insert lancamentos
  if (input.lancamentos.length > 0) {
    const lancamentosInsert = input.lancamentos.map((l) => ({
      fatura_id: faturaId,
      data: l.data,
      descricao: l.descricao,
      valor: l.valor,
      categoria_auto: l.categoria_auto,
    }))

    const { error: lancError } = await db
      .from('cartao_lancamentos')
      .insert(lancamentosInsert)

    if (lancError) throw new Error(lancError.message)
  }

  return fatura as CartaoFatura
}

async function fetchLancamentosFatura(faturaId: string): Promise<CartaoLancamento[]> {
  const { data, error } = await db
    .from('cartao_lancamentos')
    .select('*')
    .eq('fatura_id', faturaId)
    .order('data', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as CartaoLancamento[]
}

async function classificarLancamento(input: ClassificarLancamentoInput): Promise<void> {
  const { id, classificado_por, ...fields } = input
  const { error } = await db
    .from('cartao_lancamentos')
    .update({
      ...fields,
      classificado_por,
      classificado_em: new Date().toISOString(),
    })
    .eq('id', id)

  if (error) throw new Error(error.message)
}

async function classificarBulk(inputs: ClassificarLancamentoInput[]): Promise<void> {
  for (const input of inputs) {
    await classificarLancamento(input)
  }
}

async function fecharFatura(faturaId: string, userId: string): Promise<void> {
  // 1. Get fatura details
  const { data: fatura, error: faturaError } = await db
    .from('cartao_faturas')
    .select('*')
    .eq('id', faturaId)
    .single()

  if (faturaError) throw new Error(faturaError.message)

  const f = fatura as CartaoFatura

  // Check all are classified
  if (f.lancamentos_classificados < f.total_lancamentos) {
    throw new Error('Todos os lancamentos devem ser classificados antes de fechar a fatura.')
  }

  // Get cartao info for description
  const { data: cartao } = await db
    .from('cartoes_corporativos')
    .select('nome')
    .eq('id', f.cartao_id)
    .single()

  const cartaoNome = (cartao as { nome: string })?.nome ?? 'Cartao'

  // 2. Create conta a pagar
  const { data: contaPagar, error: cpError } = await db
    .from('contas_pagar')
    .insert({
      descricao: `Fatura ${cartaoNome} - ${f.mes_referencia}`,
      valor: f.valor_total,
      quantidade: 1,
      valor_unitario: f.valor_total,
      data_vencimento: f.data_vencimento,
      data_pagamento_desejada: f.data_vencimento || new Date().toISOString().slice(0, 10),
      forma_pagamento: 'debito',
      status: 'pendente',
      created_by: userId,
    })
    .select()
    .single()

  if (cpError) throw new Error(cpError.message)

  // 3. Update fatura status
  const { error: updateError } = await db
    .from('cartao_faturas')
    .update({
      status: 'paga',
      conta_pagar_id: (contaPagar as { id: string }).id,
    })
    .eq('id', faturaId)

  if (updateError) throw new Error(updateError.message)
}

// ---------- Hooks ----------

export function useCartoes() {
  return useQuery({
    queryKey: ['cartoes-corporativos'],
    queryFn: fetchCartoes,
    staleTime: 5 * 60 * 1000,
  })
}

export function useCartao(id: string | undefined) {
  return useQuery({
    queryKey: ['cartao-corporativo', id],
    queryFn: () => fetchCartao(id!),
    enabled: !!id,
  })
}

export function useCreateCartao() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createCartao,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cartoes-corporativos'] })
    },
  })
}

export function useUpdateCartao() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<CartaoInsert> & { id: string }) =>
      updateCartao(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['cartoes-corporativos'] })
      queryClient.invalidateQueries({ queryKey: ['cartao-corporativo', variables.id] })
    },
  })
}

export function useFaturas(cartaoId?: string) {
  return useQuery({
    queryKey: ['cartao-faturas', cartaoId ?? 'all'],
    queryFn: () => fetchFaturas(cartaoId),
    staleTime: 2 * 60 * 1000,
  })
}

export function useFatura(id: string | undefined) {
  return useQuery({
    queryKey: ['cartao-fatura', id],
    queryFn: () => fetchFatura(id!),
    enabled: !!id,
  })
}

export function useImportarFatura() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: importarFatura,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cartao-faturas'] })
    },
  })
}

export function useLancamentosFatura(faturaId: string | undefined) {
  return useQuery({
    queryKey: ['cartao-lancamentos', faturaId],
    queryFn: () => fetchLancamentosFatura(faturaId!),
    enabled: !!faturaId,
  })
}

export function useClassificarLancamento() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: classificarLancamento,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cartao-lancamentos'] })
      queryClient.invalidateQueries({ queryKey: ['cartao-faturas'] })
      queryClient.invalidateQueries({ queryKey: ['cartao-fatura'] })
    },
  })
}

export function useClassificarBulk() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: classificarBulk,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cartao-lancamentos'] })
      queryClient.invalidateQueries({ queryKey: ['cartao-faturas'] })
      queryClient.invalidateQueries({ queryKey: ['cartao-fatura'] })
    },
  })
}

export function useFecharFatura() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ faturaId, userId }: { faturaId: string; userId: string }) =>
      fecharFatura(faturaId, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cartao-faturas'] })
      queryClient.invalidateQueries({ queryKey: ['cartao-fatura'] })
      queryClient.invalidateQueries({ queryKey: ['contas-pagar'] })
    },
  })
}

export function useDeleteFatura() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (faturaId: string) => {
      // Lancamentos são deletados automaticamente via ON DELETE CASCADE
      const { error } = await db.from('cartao_faturas').delete().eq('id', faturaId)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cartao-faturas'] })
      queryClient.invalidateQueries({ queryKey: ['cartao-fatura'] })
    },
  })
}

// ---------- Select hooks ----------

export function useUsersSelect() {
  return useQuery({
    queryKey: ['users-select'],
    queryFn: async () => {
      const { data, error } = await db
        .from('users')
        .select('id, nome')
        .neq('role', 'convidado')
        .order('nome', { ascending: true })

      if (error) throw new Error(error.message)
      return (data ?? []) as Array<{ id: string; nome: string }>
    },
    staleTime: 5 * 60 * 1000,
  })
}

export function useProjetosSelect(buId?: string) {
  return useQuery({
    queryKey: ['projetos-select', buId ?? 'all'],
    queryFn: async () => {
      let query = db
        .from('projetos')
        .select('id, nome, bu_id')
        .in('status', ['em_orcamento', 'aprovado', 'em_execucao'])
        .order('nome', { ascending: true })

      if (buId) {
        query = query.eq('bu_id', buId)
      }

      const { data, error } = await query
      if (error) throw new Error(error.message)
      return (data ?? []) as Array<{ id: string; nome: string; bu_id: string }>
    },
    staleTime: 5 * 60 * 1000,
  })
}

export function useSubgruposSelect(projetoId?: string) {
  return useQuery({
    queryKey: ['subgrupos-select', projetoId ?? 'none'],
    queryFn: async () => {
      if (!projetoId) return []

      // Get orcamento_id for the project
      const { data: orc } = await db
        .from('orcamentos')
        .select('id')
        .eq('projeto_id', projetoId)
        .limit(1)
        .single()

      if (!orc) return []

      const { data, error } = await db
        .from('subgrupos_orcamento')
        .select('id, nome')
        .eq('orcamento_id', (orc as { id: string }).id)
        .order('ordem', { ascending: true })

      if (error) throw new Error(error.message)
      return (data ?? []) as Array<{ id: string; nome: string }>
    },
    enabled: !!projetoId,
    staleTime: 5 * 60 * 1000,
  })
}

export function usePlanoContasAdminSelect(buId?: string) {
  return useQuery({
    queryKey: ['plano-contas-admin-select', buId ?? 'all'],
    queryFn: async () => {
      let query = db
        .from('plano_contas_admin')
        .select('id, nome')
        .eq('ativo', true)
        .order('nome', { ascending: true })

      if (buId) {
        query = query.eq('bu_id', buId)
      }

      const { data, error } = await query
      if (error) throw new Error(error.message)
      return (data ?? []) as Array<{ id: string; nome: string }>
    },
    staleTime: 5 * 60 * 1000,
  })
}

export function useBusinessUnitsCartoes() {
  return useQuery({
    queryKey: ['business-units-cartoes'],
    queryFn: async () => {
      const { data, error } = await db
        .from('business_units')
        .select('id, nome')
        .eq('ativo', true)
        .order('nome', { ascending: true })

      if (error) throw new Error(error.message)
      return (data ?? []) as Array<{ id: string; nome: string }>
    },
    staleTime: 5 * 60 * 1000,
  })
}

// ---------- Constants ----------

export const BANDEIRAS = [
  { value: 'mastercard', label: 'Mastercard' },
  { value: 'visa', label: 'Visa' },
  { value: 'elo', label: 'Elo' },
  { value: 'amex', label: 'American Express' },
]

export const STATUS_FATURA_LABELS: Record<string, string> = {
  pendente: 'Pendente',
  classificada: 'Classificada',
  paga: 'Paga',
}

export const STATUS_FATURA_COLORS: Record<string, string> = {
  pendente: 'warning',
  classificada: 'default',
  paga: 'success',
}

export const CATEGORIA_AUTO_LABELS: Record<string, string> = {
  transporte: 'Transporte',
  alimentacao: 'Alimentacao',
  combustivel: 'Combustivel',
  hospedagem: 'Hospedagem',
  tecnologia: 'Tecnologia',
  material: 'Material',
  assinatura: 'Assinatura',
}
