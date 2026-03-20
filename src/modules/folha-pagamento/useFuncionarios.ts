import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Funcionario, FuncionarioFerias, FuncionarioRescisao, TipoRescisao } from '@/types'

export interface FuncionarioInsert {
  nome: string
  cpf?: string | null
  cargo?: string | null
  departamento?: string | null
  area?: string | null
  nivel?: string | null
  bu_id: string
  salario_bruto: number
  data_admissao: string
  data_demissao?: string | null
  tipo_contrato: 'clt' | 'pj' | 'estagiario'
  regime_tributario?: 'simples' | 'presumido' | 'real'
  tem_decimo_terceiro?: boolean
  vale_transporte?: number
  vale_refeicao?: number
  vale_alimentacao?: number
  plano_saude?: number
  plano_odontologico?: number
  seguro_vida?: number
  auxilio_home_office?: number
  gympass?: number
  outros_beneficios?: number
  rat_percentual?: number
  dados_bancarios?: {
    banco?: string | null
    agencia?: string | null
    conta?: string | null
    tipo_conta?: 'corrente' | 'poupanca' | null
    pix?: string | null
    tipo_pix?: 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria' | null
  }
  rateio_bus?: Record<string, number> | null
  observacoes?: string | null
  created_by: string
}

export interface FuncionarioFilters {
  busca?: string
  bu_id?: string
  ativo?: boolean
  tipo_contrato?: string
  page: number
  pageSize: number
}

interface FuncionarioListResult {
  data: Funcionario[]
  count: number
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Database type is placeholder until generated via Supabase CLI
const db = supabase as any

const SELECT_WITH_JOIN = '*, business_units(nome)'

async function fetchFuncionarios(filters: FuncionarioFilters): Promise<FuncionarioListResult> {
  const { busca, bu_id, ativo, tipo_contrato, page, pageSize } = filters

  let query = db
    .from('funcionarios')
    .select(SELECT_WITH_JOIN, { count: 'exact' })

  if (busca) {
    query = query.or(
      `nome.ilike.%${busca}%,cpf.ilike.%${busca}%`
    )
  }

  if (bu_id) {
    query = query.eq('bu_id', bu_id)
  }

  if (ativo !== undefined) {
    query = query.eq('ativo', ativo)
  }

  if (tipo_contrato) {
    query = query.eq('tipo_contrato', tipo_contrato)
  }

  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  query = query.order('nome', { ascending: true }).range(from, to)

  const { data, error, count } = await query

  if (error) throw new Error(error.message)

  return {
    data: (data ?? []) as Funcionario[],
    count: count ?? 0,
  }
}

async function fetchFuncionario(id: string): Promise<Funcionario> {
  const { data, error } = await db
    .from('funcionarios')
    .select(SELECT_WITH_JOIN)
    .eq('id', id)
    .single()

  if (error) throw new Error(error.message)
  return data as Funcionario
}

async function createFuncionario(input: FuncionarioInsert): Promise<Funcionario> {
  const { data, error } = await db
    .from('funcionarios')
    .insert(input)
    .select(SELECT_WITH_JOIN)
    .single()

  if (error) throw new Error(error.message)
  return data as Funcionario
}

async function updateFuncionario(id: string, input: Partial<FuncionarioInsert>): Promise<Funcionario> {
  const { data, error } = await db
    .from('funcionarios')
    .update(input)
    .eq('id', id)
    .select(SELECT_WITH_JOIN)
    .single()

  if (error) throw new Error(error.message)
  return data as Funcionario
}

async function deleteFuncionario(id: string): Promise<void> {
  const { data: existing } = await db
    .from('funcionarios')
    .select('data_demissao')
    .eq('id', id)
    .single()

  const updates: Record<string, unknown> = { ativo: false }

  if (!existing?.data_demissao) {
    updates.data_demissao = new Date().toISOString().split('T')[0]
  }

  const { error } = await db
    .from('funcionarios')
    .update(updates)
    .eq('id', id)

  if (error) throw new Error(error.message)
}

async function desligarFuncionario(id: string): Promise<void> {
  const { data: func, error: fetchError } = await db
    .from('funcionarios')
    .select('historico')
    .eq('id', id)
    .single()

  if (fetchError) throw new Error(fetchError.message)

  const hoje = new Date().toISOString().split('T')[0]
  const historico = [...(func.historico || [])]
  historico.push({ tipo: 'desligamento', data: hoje })

  const { error } = await db
    .from('funcionarios')
    .update({ ativo: false, data_demissao: hoje, historico })
    .eq('id', id)

  if (error) throw new Error(error.message)
}

async function reajusteSalario(input: {
  id: string
  novoSalario: number
  salarioAnterior: number
}): Promise<void> {
  const { id, novoSalario, salarioAnterior } = input

  const { data: func, error: fetchError } = await db
    .from('funcionarios')
    .select('historico')
    .eq('id', id)
    .single()

  if (fetchError) throw new Error(fetchError.message)

  const hoje = new Date().toISOString().split('T')[0]
  const historico = [...(func.historico || [])]
  historico.push({ tipo: 'reajuste_salario', data: hoje, de: salarioAnterior, para: novoSalario })

  const { error } = await db
    .from('funcionarios')
    .update({ salario_bruto: novoSalario, historico })
    .eq('id', id)

  if (error) throw new Error(error.message)
}

async function mudarCargo(input: {
  id: string
  novoCargo: string
  cargoAnterior: string
  novoNivel?: string
}): Promise<void> {
  const { id, novoCargo, cargoAnterior, novoNivel } = input

  const { data: func, error: fetchError } = await db
    .from('funcionarios')
    .select('historico')
    .eq('id', id)
    .single()

  if (fetchError) throw new Error(fetchError.message)

  const hoje = new Date().toISOString().split('T')[0]
  const historico = [...(func.historico || [])]
  historico.push({ tipo: 'mudanca_cargo', data: hoje, de: cargoAnterior, para: novoCargo })

  const updates: Record<string, unknown> = { cargo: novoCargo, historico }
  if (novoNivel !== undefined) updates.nivel = novoNivel

  const { error } = await db
    .from('funcionarios')
    .update(updates)
    .eq('id', id)

  if (error) throw new Error(error.message)
}

async function fetchFuncionariosAtivos(buId?: string): Promise<Funcionario[]> {
  let query = db
    .from('funcionarios')
    .select(SELECT_WITH_JOIN)
    .eq('ativo', true)

  if (buId) {
    query = query.eq('bu_id', buId)
  }

  query = query.order('nome', { ascending: true })

  const { data, error } = await query

  if (error) throw new Error(error.message)
  return (data ?? []) as Funcionario[]
}

export function useFuncionarios(filters: FuncionarioFilters) {
  return useQuery({
    queryKey: ['funcionarios', filters],
    queryFn: () => fetchFuncionarios(filters),
  })
}

export function useFuncionario(id: string | undefined) {
  return useQuery({
    queryKey: ['funcionario', id],
    queryFn: () => fetchFuncionario(id!),
    enabled: !!id,
  })
}

export function useCreateFuncionario() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createFuncionario,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['funcionarios'] })
    },
  })
}

export function useUpdateFuncionario() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...data }: Partial<FuncionarioInsert> & { id: string }) =>
      updateFuncionario(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['funcionarios'] })
      queryClient.invalidateQueries({ queryKey: ['funcionario', variables.id] })
    },
  })
}

export function useDeleteFuncionario() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteFuncionario(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['funcionarios'] })
    },
  })
}

export function useDesligarFuncionario() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: desligarFuncionario,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['funcionarios'] })
      queryClient.invalidateQueries({ queryKey: ['funcionario'] })
    },
  })
}

export function useReajusteSalario() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: reajusteSalario,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['funcionarios'] })
      queryClient.invalidateQueries({ queryKey: ['funcionario'] })
    },
  })
}

export function useMudarCargo() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: mudarCargo,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['funcionarios'] })
      queryClient.invalidateQueries({ queryKey: ['funcionario'] })
    },
  })
}

export function useFuncionariosAtivos(buId?: string) {
  return useQuery({
    queryKey: ['funcionarios-ativos', buId],
    queryFn: () => fetchFuncionariosAtivos(buId),
  })
}

// ============================================================
// Férias
// ============================================================

export interface FeriasInsert {
  funcionario_id: string
  data_inicio: string
  data_fim: string
  dias: number
  abono_pecuniario: boolean
  valor_ferias: number
  valor_terco: number
  valor_abono: number
  valor_total: number
  created_by: string
}

async function fetchFerias(funcionarioId: string): Promise<FuncionarioFerias[]> {
  const { data, error } = await db
    .from('funcionario_ferias')
    .select('*, funcionarios(nome, cargo)')
    .eq('funcionario_id', funcionarioId)
    .order('data_inicio', { ascending: false })

  if (error) throw new Error(error.message)
  return (data ?? []) as FuncionarioFerias[]
}

async function createFerias(input: FeriasInsert): Promise<FuncionarioFerias> {
  const { data, error } = await db
    .from('funcionario_ferias')
    .insert(input)
    .select('*')
    .single()

  if (error) throw new Error(error.message)
  return data as FuncionarioFerias
}

export function useFuncionarioFerias(funcionarioId: string | undefined) {
  return useQuery({
    queryKey: ['funcionario-ferias', funcionarioId],
    queryFn: () => fetchFerias(funcionarioId!),
    enabled: !!funcionarioId,
  })
}

export function useCreateFerias() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createFerias,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['funcionario-ferias', variables.funcionario_id] })
    },
  })
}

// ============================================================
// Rescisões
// ============================================================

export interface RescisaoInsert {
  funcionario_id: string
  data_rescisao: string
  tipo: TipoRescisao
  saldo_salario: number
  ferias_proporcionais: number
  ferias_vencidas: number
  terco_ferias: number
  decimo_terceiro_proporcional: number
  aviso_previo: number
  multa_fgts: number
  valor_total: number
  observacao?: string
  created_by: string
}

async function createRescisao(input: RescisaoInsert): Promise<FuncionarioRescisao> {
  const { data, error } = await db
    .from('funcionario_rescisoes')
    .insert(input)
    .select('*')
    .single()

  if (error) throw new Error(error.message)

  // Also mark the employee as inactive
  const { data: func, error: fetchError } = await db
    .from('funcionarios')
    .select('historico')
    .eq('id', input.funcionario_id)
    .single()

  if (!fetchError && func) {
    const historico = [...(func.historico || [])]
    historico.push({ tipo: 'desligamento', data: input.data_rescisao })

    await db
      .from('funcionarios')
      .update({ ativo: false, data_demissao: input.data_rescisao, historico })
      .eq('id', input.funcionario_id)
  }

  return data as FuncionarioRescisao
}

export function useCreateRescisao() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createRescisao,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['funcionarios'] })
      queryClient.invalidateQueries({ queryKey: ['funcionario'] })
    },
  })
}
