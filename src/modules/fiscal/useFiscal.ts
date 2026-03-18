import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type {
  NotaFiscalEmitida,
  NotaFiscalRecebida,
  StatusNFEmitida,
  StatusNFRecebida,
  TipoNFEmitida,
  TipoNFRecebida,
} from '@/types'

// ---------- Types ----------

export interface NFEmitidaInsert {
  numero_nf: string
  serie?: string
  tipo: TipoNFEmitida
  valor: number // centavos
  data_emissao: string
  competencia: string // YYYY-MM
  cliente_id?: string
  projeto_id?: string
  bu_id: string
  empresa_id?: string
  conta_receber_id?: string
  status?: StatusNFEmitida
  observacao?: string
  // Campos fiscais
  iss_aliquota?: number
  iss_valor?: number
  pis_valor?: number
  cofins_valor?: number
  irrf_valor?: number
  csll_valor?: number
  valor_liquido?: number
  created_by?: string
}

export interface NFRecebidaInsert {
  chave_acesso?: string
  numero_nf?: string
  serie?: string
  emitente_cnpj?: string
  emitente_razao?: string
  destinatario_cnpj?: string
  valor: number // centavos
  data_emissao?: string
  competencia?: string
  xml_url?: string
  pdf_url?: string
  status?: StatusNFRecebida
  conta_pagar_id?: string
  bu_id?: string
  projeto_id?: string
  // Campos de impostos (ISS/ICMS/PIS/COFINS)
  tipo_nf?: TipoNFRecebida
  municipio_emitente?: string
  uf_emitente?: string
  iss_aliquota?: number
  iss_valor?: number // centavos
  iss_retido?: boolean
  icms_valor?: number // centavos
  pis_valor?: number // centavos
  cofins_valor?: number // centavos
  irrf_valor?: number // centavos
  csll_valor?: number // centavos
  valor_liquido?: number // centavos
  descricao_servico?: string
  fornecedor_id?: string
  empresa_id?: string
  itens_json?: unknown
  cfop?: string
  etiqueta?: string
}

export interface FiscalFilters {
  busca?: string
  competencia?: string // YYYY-MM
  bu_id?: string
  empresa_id?: string
  status?: string
  tipo_nf?: string
  fornecedor_busca?: string
  page?: number
  pageSize?: number
  sortColumn?: string
  sortDirection?: 'asc' | 'desc'
}

interface FiscalListResult<T> {
  data: T[]
  count: number
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ---------- Selects ----------

const NF_EMITIDA_SELECT = `
  *,
  clientes(razao_social),
  projetos(nome),
  business_units(nome),
  contas_receber(descricao, valor)
`

const NF_RECEBIDA_SELECT = `
  *,
  contas_pagar!notas_fiscais_conta_pagar_id_fkey(descricao, fornecedores(razao_social)),
  business_units(nome),
  projetos(nome),
  fornecedores(razao_social, cnpj)
`

// ============================================================
// API: NFs Emitidas
// ============================================================

async function fetchNFsEmitidas(filters: FiscalFilters): Promise<FiscalListResult<NotaFiscalEmitida>> {
  const { busca, competencia, bu_id, empresa_id, status, page = 1, pageSize = 20 } = filters

  let query = db
    .from('notas_fiscais_emitidas')
    .select(NF_EMITIDA_SELECT, { count: 'exact' })

  if (busca) {
    query = query.or(
      `numero_nf.ilike.%${busca}%,observacao.ilike.%${busca}%`
    )
  }

  if (competencia) {
    query = query.eq('competencia', competencia)
  }

  if (bu_id) {
    query = query.eq('bu_id', bu_id)
  }

  if (empresa_id) {
    query = query.eq('empresa_id', empresa_id)
  }

  if (status && status !== 'todos') {
    query = query.eq('status', status)
  }

  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  query = query.order('data_emissao', { ascending: false }).range(from, to)

  const { data, error, count } = await query

  if (error) throw new Error(error.message)

  return {
    data: (data ?? []) as NotaFiscalEmitida[],
    count: count ?? 0,
  }
}

async function createNFEmitida(input: NFEmitidaInsert): Promise<NotaFiscalEmitida> {
  const { data, error } = await db
    .from('notas_fiscais_emitidas')
    .insert(input)
    .select(NF_EMITIDA_SELECT)
    .single()

  if (error) throw new Error(error.message)
  return data as NotaFiscalEmitida
}

async function updateNFEmitida(id: string, input: Partial<NFEmitidaInsert>): Promise<NotaFiscalEmitida> {
  const { data, error } = await db
    .from('notas_fiscais_emitidas')
    .update(input)
    .eq('id', id)
    .select(NF_EMITIDA_SELECT)
    .single()

  if (error) throw new Error(error.message)
  return data as NotaFiscalEmitida
}

// ============================================================
// API: NFs Recebidas
// ============================================================

// Mapeia coluna de sort do frontend para coluna real do banco
const SORT_COLUMN_MAP: Record<string, string> = {
  numero: 'numero_nf',
  fornecedor: 'emitente_razao',
  tipo: 'tipo_nf',
  valor: 'valor',
  iss: 'iss_valor',
  icms: 'icms_valor',
  pis: 'pis_valor',
  cofins: 'cofins_valor',
  cfop: 'cfop',
  data: 'data_emissao',
  status: 'status',
  etiqueta: 'etiqueta',
}

async function fetchNFsRecebidas(filters: FiscalFilters): Promise<FiscalListResult<NotaFiscalRecebida>> {
  const { busca, competencia, bu_id, empresa_id, status, tipo_nf, fornecedor_busca, page = 1, pageSize = 20, sortColumn, sortDirection } = filters

  let query = db
    .from('notas_fiscais')
    .select(NF_RECEBIDA_SELECT, { count: 'exact' })

  if (busca) {
    query = query.or(
      `numero_nf.ilike.%${busca}%,emitente_razao.ilike.%${busca}%,chave_acesso.ilike.%${busca}%,descricao_servico.ilike.%${busca}%`
    )
  }

  if (fornecedor_busca) {
    query = query.or(
      `emitente_razao.ilike.%${fornecedor_busca}%,emitente_cnpj.ilike.%${fornecedor_busca}%`
    )
  }

  if (competencia) {
    query = query.eq('competencia', competencia)
  }

  if (bu_id) {
    query = query.eq('bu_id', bu_id)
  }

  if (empresa_id) {
    query = query.eq('empresa_id', empresa_id)
  }

  if (status && status !== 'todos') {
    query = query.eq('status', status)
  }

  if (tipo_nf && tipo_nf !== 'todos') {
    query = query.eq('tipo_nf', tipo_nf)
  }

  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  const dbCol = sortColumn ? SORT_COLUMN_MAP[sortColumn] : null
  if (dbCol) {
    query = query.order(dbCol, { ascending: sortDirection === 'asc' })
  } else {
    query = query.order('created_at', { ascending: false })
  }
  query = query.range(from, to)

  const { data, error, count } = await query

  if (error) throw new Error(error.message)

  return {
    data: (data ?? []) as NotaFiscalRecebida[],
    count: count ?? 0,
  }
}

async function createNFRecebida(input: NFRecebidaInsert): Promise<NotaFiscalRecebida> {
  const { data, error } = await db
    .from('notas_fiscais')
    .insert(input)
    .select(NF_RECEBIDA_SELECT)
    .single()

  if (error) throw new Error(error.message)
  return data as NotaFiscalRecebida
}

async function bulkCreateNFsRecebidas(inputs: NFRecebidaInsert[]): Promise<NotaFiscalRecebida[]> {
  const { data, error } = await db
    .from('notas_fiscais')
    .insert(inputs)
    .select(NF_RECEBIDA_SELECT)

  if (error) throw new Error(error.message)
  return (data ?? []) as NotaFiscalRecebida[]
}

async function updateNFRecebida(id: string, input: Partial<NFRecebidaInsert>): Promise<NotaFiscalRecebida> {
  const { data, error } = await db
    .from('notas_fiscais')
    .update(input)
    .eq('id', id)
    .select(NF_RECEBIDA_SELECT)
    .single()

  if (error) throw new Error(error.message)
  return data as NotaFiscalRecebida
}

// ============================================================
// API: Match fornecedor por CNPJ
// ============================================================

export interface FornecedorMatch {
  id: string
  razao_social: string
  cnpj?: string
  dados_bancarios?: {
    banco?: string
    agencia?: string
    conta?: string
    tipo_conta?: string
    pix?: string
    tipo_pix?: string
  }
}

async function matchFornecedorByCNPJ(cnpj: string): Promise<FornecedorMatch | null> {
  if (!cnpj) return null

  // Normalizar CNPJ (remover pontuação)
  const cnpjLimpo = cnpj.replace(/\D/g, '')

  const { data, error } = await db
    .from('fornecedores')
    .select('id, razao_social, cnpj, dados_bancarios')
    .eq('cnpj', cnpjLimpo)
    .eq('ativo', true)
    .limit(1)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data as FornecedorMatch | null
}

// ============================================================
// API: Verificar duplicata por chave_acesso
// ============================================================

async function checkChaveAcessoExists(chavesAcesso: string[]): Promise<Set<string>> {
  if (chavesAcesso.length === 0) return new Set()

  const { data, error } = await db
    .from('notas_fiscais')
    .select('chave_acesso')
    .in('chave_acesso', chavesAcesso)

  if (error) throw new Error(error.message)

  return new Set((data ?? []).map((r: { chave_acesso: string }) => r.chave_acesso))
}

// ============================================================
// API: Dashboard / Totais
// ============================================================

export interface FiscalTotais {
  totalEmitido: number // centavos
  totalRecebido: number // centavos
  nfsPendentes: number
  nfsProgramadas: number
}

async function fetchFiscalTotais(competencia?: string, buId?: string): Promise<FiscalTotais> {
  // Total emitido
  let qEmitidas = db
    .from('notas_fiscais_emitidas')
    .select('valor', { count: 'exact' })
    .eq('status', 'emitida')

  if (competencia) qEmitidas = qEmitidas.eq('competencia', competencia)
  if (buId) qEmitidas = qEmitidas.eq('bu_id', buId)

  const { data: emitidas, error: errEmit } = await qEmitidas

  if (errEmit) throw new Error(errEmit.message)

  const totalEmitido = (emitidas ?? []).reduce(
    (sum: number, r: { valor: number }) => sum + (r.valor ?? 0),
    0
  )

  // Total recebido (NFs recebidas com status = validada)
  let qRecebidas = db
    .from('notas_fiscais')
    .select('valor', { count: 'exact' })
    .eq('status', 'validada')

  if (competencia) qRecebidas = qRecebidas.eq('competencia', competencia)
  if (buId) qRecebidas = qRecebidas.eq('bu_id', buId)

  const { data: recebidas, error: errRec } = await qRecebidas

  if (errRec) throw new Error(errRec.message)

  const totalRecebido = (recebidas ?? []).reduce(
    (sum: number, r: { valor: number }) => sum + (r.valor ?? 0),
    0
  )

  // NFs pendentes
  let qPend = db
    .from('notas_fiscais')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'pendente')

  if (competencia) qPend = qPend.eq('competencia', competencia)
  if (buId) qPend = qPend.eq('bu_id', buId)

  const { count: nfsPendentes, error: errPend } = await qPend

  if (errPend) throw new Error(errPend.message)

  // NFs programadas
  let qProg = db
    .from('notas_fiscais')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'programada')

  if (competencia) qProg = qProg.eq('competencia', competencia)
  if (buId) qProg = qProg.eq('bu_id', buId)

  const { count: nfsProgramadas, error: errProg } = await qProg

  if (errProg) throw new Error(errProg.message)

  return {
    totalEmitido,
    totalRecebido,
    nfsPendentes: nfsPendentes ?? 0,
    nfsProgramadas: nfsProgramadas ?? 0,
  }
}

// ============================================================
// API: File upload
// ============================================================

export async function uploadFiscalFile(
  tipo: 'emitidas' | 'recebidas',
  nfId: string,
  file: File,
  fileType: 'pdf' | 'xml'
): Promise<string> {
  const MAX_SIZE = 10 * 1024 * 1024 // 10MB
  if (file.size > MAX_SIZE) throw new Error('Arquivo excede 10MB')

  const ext = file.name.split('.').pop() || fileType
  const path = `fiscal/${tipo}/${nfId}/${fileType}_${Date.now()}.${ext}`

  const { error: uploadError } = await supabase.storage
    .from('notas-fiscais')
    .upload(path, file, { upsert: true })

  if (uploadError) throw new Error(uploadError.message)

  return path
}

export async function getFiscalFileUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('notas-fiscais')
    .createSignedUrl(path, 3600) // 1 hora

  if (error) throw new Error(error.message)
  return data.signedUrl
}

// ============================================================
// API: Contas a Receber sem NF (para vincular NF emitida)
// ============================================================

async function fetchContasReceberSemNF(buId?: string): Promise<Array<{ id: string; descricao: string; valor: number; cliente_id?: string }>> {
  let query = db
    .from('contas_receber')
    .select('id, descricao, valor, cliente_id')
    .eq('nf_emitida', false)
    .order('data_prevista', { ascending: false })
    .limit(100)

  if (buId) query = query.eq('bu_id', buId)

  const { data, error } = await query

  if (error) throw new Error(error.message)
  return (data ?? []) as Array<{ id: string; descricao: string; valor: number; cliente_id?: string }>
}

// ============================================================
// Hooks: NFs Emitidas
// ============================================================

export function useNFsEmitidas(filters: FiscalFilters) {
  return useQuery({
    queryKey: ['nfs-emitidas', filters],
    queryFn: () => fetchNFsEmitidas(filters),
  })
}

export function useCreateNFEmitida() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createNFEmitida,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nfs-emitidas'] })
      queryClient.invalidateQueries({ queryKey: ['fiscal-totais'] })
      queryClient.invalidateQueries({ queryKey: ['contas-receber'] })
    },
  })
}

export function useUpdateNFEmitida() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & Partial<NFEmitidaInsert>) =>
      updateNFEmitida(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nfs-emitidas'] })
      queryClient.invalidateQueries({ queryKey: ['fiscal-totais'] })
    },
  })
}

// ============================================================
// Hooks: NFs Recebidas
// ============================================================

export function useNFsRecebidas(filters: FiscalFilters) {
  return useQuery({
    queryKey: ['nfs-recebidas', filters],
    queryFn: () => fetchNFsRecebidas(filters),
  })
}

export function useCreateNFRecebida() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createNFRecebida,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nfs-recebidas'] })
      queryClient.invalidateQueries({ queryKey: ['fiscal-totais'] })
    },
  })
}

export function useBulkCreateNFsRecebidas() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: bulkCreateNFsRecebidas,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nfs-recebidas'] })
      queryClient.invalidateQueries({ queryKey: ['fiscal-totais'] })
    },
  })
}

export function useUpdateNFRecebida() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & Partial<NFRecebidaInsert>) =>
      updateNFRecebida(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nfs-recebidas'] })
      queryClient.invalidateQueries({ queryKey: ['fiscal-totais'] })
    },
  })
}

export function useDeleteNFRecebida() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db
        .from('notas_fiscais')
        .delete()
        .eq('id', id)

      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nfs-recebidas'] })
      queryClient.invalidateQueries({ queryKey: ['fiscal-totais'] })
    },
  })
}

// ============================================================
// Hooks: Match fornecedor por CNPJ
// ============================================================

export function useMatchFornecedorByCNPJ(cnpj: string | undefined) {
  return useQuery({
    queryKey: ['fornecedor-match-cnpj', cnpj],
    queryFn: () => matchFornecedorByCNPJ(cnpj!),
    enabled: !!cnpj && cnpj.replace(/\D/g, '').length >= 11,
  })
}

// ============================================================
// Hooks: Verificar duplicatas
// ============================================================

export function useCheckChaveAcesso() {
  return useMutation({
    mutationFn: checkChaveAcessoExists,
  })
}

// ============================================================
// Hooks: Dashboard
// ============================================================

export function useFiscalTotais(competencia?: string, buId?: string) {
  return useQuery({
    queryKey: ['fiscal-totais', competencia, buId],
    queryFn: () => fetchFiscalTotais(competencia, buId),
  })
}

// ============================================================
// Hooks: File upload
// ============================================================

export function useUploadFiscalFile() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      tipo,
      nfId,
      file,
      fileType,
    }: {
      tipo: 'emitidas' | 'recebidas'
      nfId: string
      file: File
      fileType: 'pdf' | 'xml'
    }) => uploadFiscalFile(tipo, nfId, file, fileType),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nfs-emitidas'] })
      queryClient.invalidateQueries({ queryKey: ['nfs-recebidas'] })
    },
  })
}

// ============================================================
// Hook: NFs pendentes por fornecedor (para vincular no ContaPagarForm)
// ============================================================

export function useNFsPendentesByFornecedor(fornecedorId?: string) {
  return useQuery({
    queryKey: ['nfs-pendentes-fornecedor', fornecedorId],
    queryFn: async () => {
      if (!fornecedorId) return []
      const { data, error } = await db
        .from('notas_fiscais')
        .select('id, numero_nf, emitente_razao, emitente_cnpj, valor, data_emissao, tipo_nf, descricao_servico, cfop, etiqueta')
        .eq('fornecedor_id', fornecedorId)
        .in('status', ['pendente', 'validada'])
        .is('conta_pagar_id', null)
        .order('data_emissao', { ascending: false })
        .limit(20)
      if (error) throw new Error(error.message)
      return data ?? []
    },
    enabled: !!fornecedorId,
  })
}

// ============================================================
// Hooks: Contas a Receber sem NF
// ============================================================

export function useContasReceberSemNF(buId?: string) {
  return useQuery({
    queryKey: ['contas-receber-sem-nf', buId],
    queryFn: () => fetchContasReceberSemNF(buId),
  })
}
