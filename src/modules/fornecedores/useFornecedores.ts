import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Fornecedor } from '@/types'

// ---------- Types ----------

export interface FornecedorInsert {
  cnpj?: string
  cpf?: string
  razao_social: string
  nome_fantasia?: string
  endereco?: Fornecedor['endereco']
  contato?: Fornecedor['contato']
  dados_bancarios?: Fornecedor['dados_bancarios']
  categoria?: string
  tipo_servico?: string
  situacao_cadastral?: string
  inscricao_municipal?: string
  inscricao_estadual?: string
  status_cadastro?: string
  ativo?: boolean
  is_interno?: boolean
  subgrupo_padrao?: string
  regime_tributario?: string
}

export interface FornecedorFilters {
  busca?: string
  categoria?: string
  ativo?: boolean | 'todos'
  status_cadastro?: string
  page?: number
  pageSize?: number
}

interface FornecedorListResult {
  data: Fornecedor[]
  count: number
}

// ---------- API functions ----------

async function fetchFornecedores(filters: FornecedorFilters): Promise<FornecedorListResult> {
  const { busca, categoria, ativo, status_cadastro, page = 1, pageSize = 20 } = filters

  let query = db
    .from('fornecedores')
    .select('*', { count: 'exact' })

  if (busca) {
    query = query.or(
      `razao_social.ilike.%${busca}%,nome_fantasia.ilike.%${busca}%,cnpj.ilike.%${busca}%,cpf.ilike.%${busca}%`
    )
  }

  if (categoria) {
    query = query.eq('categoria', categoria)
  }

  if (ativo !== undefined && ativo !== 'todos') {
    query = query.eq('ativo', ativo)
  }

  if (status_cadastro) {
    query = query.eq('status_cadastro', status_cadastro)
  }

  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  query = query.order('razao_social', { ascending: true }).range(from, to)

  const { data, error, count } = await query

  if (error) throw new Error(error.message)

  return {
    data: (data ?? []) as Fornecedor[],
    count: count ?? 0,
  }
}

async function fetchFornecedor(id: string): Promise<Fornecedor> {
  const { data, error } = await db
    .from('fornecedores')
    .select('*')
    .eq('id', id)
    .single()

  if (error) throw new Error(error.message)
  return data as Fornecedor
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Database type is placeholder until generated via Supabase CLI
const db = supabase as any

async function createFornecedor(input: FornecedorInsert): Promise<Fornecedor> {
  const { data, error } = await db
    .from('fornecedores')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as Fornecedor
}

async function updateFornecedor(id: string, input: Partial<FornecedorInsert>): Promise<Fornecedor> {
  const { data, error } = await db
    .from('fornecedores')
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as Fornecedor
}

async function toggleFornecedorAtivo(id: string, ativo: boolean): Promise<void> {
  const { error } = await db
    .from('fornecedores')
    .update({ ativo })
    .eq('id', id)

  if (error) throw new Error(error.message)
}

// ---------- BrasilAPI CNPJ Lookup ----------

export interface CnpjLookupResult {
  razao_social: string
  nome_fantasia: string
  cnpj: string
  situacao_cadastral: string
  logradouro: string
  numero: string
  complemento: string
  bairro: string
  municipio: string
  uf: string
  cep: string
  ddd_telefone_1: string
  email: string
  // Simples Nacional
  opcao_pelo_simples?: boolean
  opcao_pelo_mei?: boolean
  // Porte
  porte?: string
  descricao_porte?: string
}

export async function lookupCNPJ(cnpj: string): Promise<CnpjLookupResult> {
  const digits = cnpj.replace(/\D/g, '')
  const response = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${digits}`)

  if (!response.ok) {
    throw new Error('CNPJ nao encontrado ou invalido')
  }

  return response.json()
}

// ---------- Hooks ----------

export function useFornecedores(filters: FornecedorFilters) {
  return useQuery({
    queryKey: ['fornecedores', filters],
    queryFn: () => fetchFornecedores(filters),
  })
}

export function useFornecedor(id: string | undefined) {
  return useQuery({
    queryKey: ['fornecedor', id],
    queryFn: () => fetchFornecedor(id!),
    enabled: !!id,
  })
}

export function useCreateFornecedor() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createFornecedor,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fornecedores'] })
    },
  })
}

export function useUpdateFornecedor() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...data }: Partial<FornecedorInsert> & { id: string }) =>
      updateFornecedor(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['fornecedores'] })
      queryClient.invalidateQueries({ queryKey: ['fornecedor', variables.id] })
    },
  })
}

export function useToggleFornecedorAtivo() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ativo }: { id: string; ativo: boolean }) =>
      toggleFornecedorAtivo(id, ativo),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fornecedores'] })
    },
  })
}

export function useCnpjLookup() {
  return useMutation({
    mutationFn: lookupCNPJ,
  })
}

// ---------- Status Cadastro ----------

async function updateStatusCadastro(
  id: string,
  status_cadastro: string,
  ativo: boolean
): Promise<void> {
  const { error } = await db
    .from('fornecedores')
    .update({ status_cadastro, ativo })
    .eq('id', id)

  if (error) throw new Error(error.message)
}

export function useUpdateStatusCadastro() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, status_cadastro, ativo }: { id: string; status_cadastro: string; ativo: boolean }) =>
      updateStatusCadastro(id, status_cadastro, ativo),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fornecedores'] })
    },
  })
}

export function usePendingFornecedoresCount() {
  return useQuery({
    queryKey: ['fornecedores', 'pending-count'],
    queryFn: async () => {
      const { count, error } = await db
        .from('fornecedores')
        .select('*', { count: 'exact', head: true })
        .eq('status_cadastro', 'pendente')
      if (error) throw new Error(error.message)
      return count ?? 0
    },
  })
}

// ---------- Direct Insert (para import em massa) ----------

export async function createFornecedorDirect(input: FornecedorInsert): Promise<Fornecedor> {
  const { data, error } = await db
    .from('fornecedores')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as Fornecedor
}

// ---------- Subgrupos distintos (para sugestão de subgrupo padrão) ----------

export function useDistinctSubgrupoNames() {
  return useQuery({
    queryKey: ['subgrupo-nomes-distintos'],
    queryFn: async () => {
      const { data, error } = await db
        .from('projeto_subgrupos')
        .select('nome')
        .order('nome')

      if (error) throw new Error(error.message)
      // Deduplica nomes
      const nomes = [...new Set((data as Array<{ nome: string }>).map((s) => s.nome))]
      return nomes
    },
    staleTime: 5 * 60_000,
  })
}

// ---------- Categorias ----------

export const CATEGORIAS_FORNECEDOR = [
  'Servicos',
  'Artistico',
  'Producao/Cenografia',
  'Locacao',
  'Marketing',
  'Grafica',
  'Alimentacao/Bar',
  'Equipe/Freelancer',
  'Tecnologia',
  'Logistica/Transporte',
  'Seguros',
  'Impostos/Taxas',
  'Servicos Gerais',
  'Outros',
] as const
