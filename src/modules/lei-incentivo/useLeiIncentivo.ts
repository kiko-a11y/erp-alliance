import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { ProjetoLei, AlocacaoIncentivo, StatusProjetoLei, ModalidadeLei } from '@/types'

// ---------- Types ----------

export interface ProjetoLeiInsert {
  proponente_id: string
  projeto_id: string
  bu_id: string
  numero_ca?: string
  nome: string
  modalidade: ModalidadeLei
  status?: StatusProjetoLei
  valor_inscrito: number // centavos
}

export interface ProjetoLeiFilters {
  busca?: string
  modalidade?: ModalidadeLei | 'todos'
  status?: StatusProjetoLei | 'todos'
  bu_id?: string
  projeto_id?: string
  page?: number
  pageSize?: number
}

interface ProjetoLeiListResult {
  data: ProjetoLei[]
  count: number
}

export interface AlocacaoInsert {
  patrocinador_id: string
  projeto_lei_id: string
  valor: number // centavos
  observacao?: string
  // Campos extras para auto-criacao de conta_receber
  data_prevista?: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

const PROJETO_LEI_SELECT = `
  *,
  proponentes(nome),
  projetos(nome),
  business_units(nome)
`

const ALOCACAO_SELECT = `
  *,
  patrocinadores(razao_social),
  projetos_lei(nome, valor_inscrito)
`

// ---------- API: Projetos de Lei ----------

async function fetchProjetosLei(filters: ProjetoLeiFilters): Promise<ProjetoLeiListResult> {
  const { busca, modalidade, status, bu_id, projeto_id, page = 1, pageSize = 20 } = filters

  let query = db
    .from('projetos_lei')
    .select(PROJETO_LEI_SELECT, { count: 'exact' })

  if (busca) {
    query = query.or(
      `nome.ilike.%${busca}%,numero_ca.ilike.%${busca}%`
    )
  }

  if (modalidade && modalidade !== 'todos') {
    query = query.eq('modalidade', modalidade)
  }

  if (status && status !== 'todos') {
    query = query.eq('status', status)
  }

  if (bu_id) {
    query = query.eq('bu_id', bu_id)
  }

  if (projeto_id) {
    query = query.eq('projeto_id', projeto_id)
  }

  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  query = query.order('created_at', { ascending: false }).range(from, to)

  const { data, error, count } = await query

  if (error) throw new Error(error.message)

  return {
    data: (data ?? []) as ProjetoLei[],
    count: count ?? 0,
  }
}

async function fetchProjetoLei(id: string): Promise<ProjetoLei> {
  const { data, error } = await db
    .from('projetos_lei')
    .select(PROJETO_LEI_SELECT)
    .eq('id', id)
    .single()

  if (error) throw new Error(error.message)
  return data as ProjetoLei
}

async function createProjetoLei(input: ProjetoLeiInsert): Promise<ProjetoLei> {
  const { data, error } = await db
    .from('projetos_lei')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as ProjetoLei
}

async function updateProjetoLei(id: string, input: Partial<ProjetoLeiInsert & {
  status: StatusProjetoLei
  arquivo_planilha_url: string
  arquivo_pdf_url: string
  arquivo_prestacao_url: string
}>): Promise<ProjetoLei> {
  const { data, error } = await db
    .from('projetos_lei')
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as ProjetoLei
}

async function deleteProjetoLei(id: string): Promise<void> {
  const { error } = await db
    .from('projetos_lei')
    .delete()
    .eq('id', id)

  if (error) throw new Error(error.message)
}

// ---------- API: Alocacoes ----------

async function fetchAlocacoes(projetoLeiId: string): Promise<AlocacaoIncentivo[]> {
  const { data, error } = await db
    .from('alocacoes_incentivo')
    .select(ALOCACAO_SELECT)
    .eq('projeto_lei_id', projetoLeiId)
    .order('created_at', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as AlocacaoIncentivo[]
}

async function createAlocacao(input: {
  patrocinador_id: string
  projeto_lei_id: string
  valor: number
  observacao?: string
}): Promise<AlocacaoIncentivo> {
  const { data, error } = await db
    .from('alocacoes_incentivo')
    .insert({
      patrocinador_id: input.patrocinador_id,
      projeto_lei_id: input.projeto_lei_id,
      valor: input.valor,
      observacao: input.observacao,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as AlocacaoIncentivo
}

async function deleteAlocacao(id: string): Promise<void> {
  // Buscar dados da alocação antes de deletar (para limpar conta_receber)
  const { data: aloc } = await db
    .from('alocacoes_incentivo')
    .select('id, projeto_lei_id, patrocinador_id, valor, projetos_lei(projeto_id, nome), patrocinadores(razao_social)')
    .eq('id', id)
    .single()

  // Deletar a alocação
  const { error } = await db
    .from('alocacoes_incentivo')
    .delete()
    .eq('id', id)

  if (error) throw new Error(error.message)

  // Deletar a conta a receber correspondente
  if (aloc?.projetos_lei?.projeto_id && aloc?.projetos_lei?.nome && aloc?.patrocinadores?.razao_social) {
    const descPattern = `Lei Inc. — ${aloc.projetos_lei.nome} — ${aloc.patrocinadores.razao_social}`
    await db
      .from('contas_receber')
      .delete()
      .eq('projeto_id', aloc.projetos_lei.projeto_id)
      .eq('tipo_receita', 'Lei de Incentivo')
      .like('descricao', `%${descPattern}%`)

    // Atualizar projeto_receitas (subtrair o valor)
    const { data: receita } = await db
      .from('projeto_receitas')
      .select('id, valor_realizado')
      .eq('projeto_id', aloc.projetos_lei.projeto_id)
      .eq('tipo_receita', 'Lei de Incentivo')
      .maybeSingle()

    if (receita) {
      const novoValor = Math.max(0, (receita.valor_realizado || 0) - (aloc.valor || 0))
      await db
        .from('projeto_receitas')
        .update({ valor_realizado: novoValor })
        .eq('id', receita.id)
    }
  }
}

// ---------- API: Auto criar conta_receber ----------

async function criarContaReceberIncentivo(opts: {
  projetoLeiId: string
  patrocinadorId: string
  valor: number
  dataPrevista: string
}): Promise<void> {
  // Buscar dados do projeto_lei
  const { data: pl, error: plErr } = await db
    .from('projetos_lei')
    .select('projeto_id, bu_id, nome')
    .eq('id', opts.projetoLeiId)
    .single()

  if (plErr) throw new Error(plErr.message)

  // Buscar nome do patrocinador + cliente_id
  const { data: pat, error: patErr } = await db
    .from('patrocinadores')
    .select('razao_social, cliente_id')
    .eq('id', opts.patrocinadorId)
    .single()

  if (patErr) throw new Error(patErr.message)

  // Criar conta a receber no projeto vinculado
  const { error: crErr } = await db
    .from('contas_receber')
    .insert({
      cliente_id: pat.cliente_id || null,
      projeto_id: pl.projeto_id,
      bu_id: pl.bu_id,
      tipo_receita: 'Lei de Incentivo',
      descricao: `Lei Inc. — ${pl.nome} — ${pat.razao_social}`,
      valor: opts.valor,
      data_prevista: opts.dataPrevista,
      status: 'a_receber',
    })

  if (crErr) throw new Error(crErr.message)

  // Criar/atualizar projeto_receita
  // Verifica se ja existe receita "Lei de Incentivo" para este projeto
  const { data: existingReceita } = await db
    .from('projeto_receitas')
    .select('id, valor_previsto')
    .eq('projeto_id', pl.projeto_id)
    .eq('tipo_receita', 'Lei de Incentivo')
    .maybeSingle()

  if (existingReceita) {
    // Atualiza valor_realizado somando a nova captacao
    const { error: errUpd } = await db
      .from('projeto_receitas')
      .update({ valor_realizado: (existingReceita.valor_realizado || 0) + opts.valor })
      .eq('id', existingReceita.id)
    if (errUpd) throw new Error(errUpd.message)
  } else {
    // Cria nova receita — captacao vai para realizado
    const { error: errIns } = await db
      .from('projeto_receitas')
      .insert({
        projeto_id: pl.projeto_id,
        tipo_receita: 'Lei de Incentivo',
        descricao: `Captacao via lei de incentivo`,
        valor_previsto: 0,
        valor_realizado: opts.valor,
      })
    if (errIns) throw new Error(errIns.message)
  }
}

// ---------- API: File upload ----------

export async function uploadProjetoLeiFile(
  projetoLeiId: string,
  file: File,
  tipo: 'planilha' | 'pdf' | 'prestacao'
): Promise<string> {
  const MAX_SIZE = 10 * 1024 * 1024 // 10MB
  if (file.size > MAX_SIZE) throw new Error('Arquivo excede 10MB')

  const ext = file.name.split('.').pop() || 'pdf'
  const path = `lei-incentivo/${projetoLeiId}/${tipo}/${Date.now()}.${ext}`

  const { error: uploadError } = await supabase.storage
    .from('notas-fiscais')
    .upload(path, file, { upsert: true })

  if (uploadError) throw new Error(uploadError.message)

  // Atualiza o campo correspondente no projeto_lei
  const fieldMap: Record<string, string> = {
    planilha: 'arquivo_planilha_url',
    pdf: 'arquivo_pdf_url',
    prestacao: 'arquivo_prestacao_url',
  }

  const { error: updateError } = await db
    .from('projetos_lei')
    .update({ [fieldMap[tipo]]: path })
    .eq('id', projetoLeiId)

  if (updateError) throw new Error(updateError.message)

  return path
}

export async function getProjetoLeiFileUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('notas-fiscais')
    .createSignedUrl(path, 3600) // 1 hora

  if (error) throw new Error(error.message)
  return data.signedUrl
}

// ---------- Hooks: Projetos de Lei ----------

export function useProjetosLei(filters: ProjetoLeiFilters) {
  return useQuery({
    queryKey: ['projetos-lei', filters],
    queryFn: () => fetchProjetosLei(filters),
  })
}

export function useProjetoLei(id: string | undefined) {
  return useQuery({
    queryKey: ['projeto-lei', id],
    queryFn: () => fetchProjetoLei(id!),
    enabled: !!id,
  })
}

export function useCreateProjetoLei() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createProjetoLei,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projetos-lei'] })
    },
  })
}

export function useUpdateProjetoLei() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & Partial<ProjetoLeiInsert & {
      status: StatusProjetoLei
      arquivo_planilha_url: string
      arquivo_pdf_url: string
      arquivo_prestacao_url: string
    }>) => updateProjetoLei(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['projetos-lei'] })
      queryClient.invalidateQueries({ queryKey: ['projeto-lei', variables.id] })
    },
  })
}

export function useDeleteProjetoLei() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteProjetoLei,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projetos-lei'] })
    },
  })
}

// ---------- Hooks: Alocacoes ----------

export function useAlocacoes(projetoLeiId: string | undefined) {
  return useQuery({
    queryKey: ['alocacoes-incentivo', projetoLeiId],
    queryFn: () => fetchAlocacoes(projetoLeiId!),
    enabled: !!projetoLeiId,
  })
}

export function useCreateAlocacao() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: AlocacaoInsert) => {
      const { data_prevista, ...alocacaoData } = input

      // 1. Criar alocacao
      const alocacao = await createAlocacao(alocacaoData)

      // 2. Auto-criar conta_receber
      await criarContaReceberIncentivo({
        projetoLeiId: input.projeto_lei_id,
        patrocinadorId: input.patrocinador_id,
        valor: input.valor,
        dataPrevista: data_prevista || new Date().toISOString().split('T')[0],
      })

      return alocacao
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['alocacoes-incentivo', variables.projeto_lei_id] })
      queryClient.invalidateQueries({ queryKey: ['projeto-lei', variables.projeto_lei_id] })
      queryClient.invalidateQueries({ queryKey: ['projetos-lei'] })
      queryClient.invalidateQueries({ queryKey: ['contas-receber'] })
      queryClient.invalidateQueries({ queryKey: ['projeto-receitas'] })
    },
  })
}

export function useDeleteAlocacao() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, projetoLeiId }: { id: string; projetoLeiId: string }) => {
      await deleteAlocacao(id)
      return projetoLeiId
    },
    onSuccess: (projetoLeiId) => {
      queryClient.invalidateQueries({ queryKey: ['alocacoes-incentivo', projetoLeiId] })
      queryClient.invalidateQueries({ queryKey: ['projeto-lei', projetoLeiId] })
      queryClient.invalidateQueries({ queryKey: ['projetos-lei'] })
      queryClient.invalidateQueries({ queryKey: ['contas-receber'] })
      queryClient.invalidateQueries({ queryKey: ['projeto-receitas'] })
    },
  })
}

// ---------- Hooks: File upload ----------

export function useUploadProjetoLeiFile() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, file, tipo }: { id: string; file: File; tipo: 'planilha' | 'pdf' | 'prestacao' }) =>
      uploadProjetoLeiFile(id, file, tipo),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['projeto-lei', variables.id] })
    },
  })
}

// ---------- Select helpers (para dropdowns) ----------

export function useProjetosLeiSelect(projetoId: string | undefined) {
  return useQuery({
    queryKey: ['projetos-lei-select', projetoId],
    queryFn: async () => {
      const { data, error } = await db
        .from('projetos_lei')
        .select('id, nome')
        .eq('projeto_id', projetoId)
        .order('nome')

      if (error) throw new Error(error.message)
      return (data ?? []) as Array<{ id: string; nome: string }>
    },
    enabled: !!projetoId,
  })
}
