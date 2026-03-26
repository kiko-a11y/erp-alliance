import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { ProjetoItemOrcamento, ProjetoItemOrcamentoTemplate, FormaFaturamento, ProjetoVersao } from '@/types'
import { closeAllDropdowns } from './orcamentoDropdown'

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Database type is placeholder
const db = supabase as any

// ---------- Types ----------

export interface ItemOrcamentoInsert {
  projeto_id: string
  grupo_id: string
  subgrupo_id: string
  responsavel_id?: string
  fornecedor_id?: string
  projeto_data_id?: string | null
  descricao?: string
  qtd_orcado?: number
  dias_orcado?: number
  valor_unitario_orcado?: number
  qtd_realizado?: number
  dias_realizado?: number
  valor_unitario_realizado?: number
  valor_lei_incentivo?: number
  projeto_lei?: string
  projeto_lei_id?: string
  forma_faturamento?: FormaFaturamento | null
  tem_saving?: boolean
  saving_valor?: number | null
  saving_fornecedor_recebe?: boolean
  observacao?: string
  ordem?: number
  is_template_row?: boolean
  versao_id?: string | null
  created_by: string
}

export interface ItemOrcamentoTemplateInsert {
  tipo_bu: string
  grupo_template_id: string
  subgrupo_template_id: string
  descricao?: string
  ordem?: number
}

// ---------- Selects ----------

const ITENS_SELECT = `
  *,
  responsavel:users!projeto_itens_orcamento_responsavel_id_fkey(nome),
  fornecedores(razao_social, is_interno),
  projeto_subgrupos(nome),
  projetos_lei(nome),
  fontes_lei:item_orcamento_fontes_lei(
    id, projeto_lei_id, valor,
    projetos_lei(nome, modalidade, valor_captado)
  )
`

const TEMPLATE_SELECT = `
  *,
  grupo_template:projeto_grupo_template(numero, nome),
  subgrupo_template:projeto_subgrupo_template(nome)
`

// ---------- API: Itens do Orcamento ----------

async function fetchItensOrcamento(projetoId: string): Promise<ProjetoItemOrcamento[]> {
  const { data, error } = await db
    .from('projeto_itens_orcamento')
    .select(ITENS_SELECT)
    .eq('projeto_id', projetoId)
    .order('grupo_id', { ascending: true })
    .order('ordem', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as ProjetoItemOrcamento[]
}

async function createItemOrcamento(input: ItemOrcamentoInsert): Promise<ProjetoItemOrcamento> {
  const { data, error } = await db
    .from('projeto_itens_orcamento')
    .insert(input)
    .select(ITENS_SELECT)
    .single()

  if (error) throw new Error(error.message)
  return data as ProjetoItemOrcamento
}

async function updateItemOrcamento(
  id: string,
  input: Partial<ItemOrcamentoInsert>
): Promise<ProjetoItemOrcamento> {
  const { data, error } = await db
    .from('projeto_itens_orcamento')
    .update(input)
    .eq('id', id)
    .select(ITENS_SELECT)
    .single()

  if (error) throw new Error(error.message)
  return data as ProjetoItemOrcamento
}

async function deleteItemOrcamento(id: string): Promise<void> {
  const { error } = await db
    .from('projeto_itens_orcamento')
    .delete()
    .eq('id', id)

  if (error) throw new Error(error.message)
}

// ---------- API: Templates ----------

async function fetchItensOrcamentoTemplate(tipoBu: string): Promise<ProjetoItemOrcamentoTemplate[]> {
  const { data, error } = await db
    .from('projeto_item_orcamento_template')
    .select(TEMPLATE_SELECT)
    .eq('tipo_bu', tipoBu)
    .order('grupo_template_id', { ascending: true })
    .order('ordem', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as ProjetoItemOrcamentoTemplate[]
}

async function createItemOrcamentoTemplate(
  input: ItemOrcamentoTemplateInsert
): Promise<ProjetoItemOrcamentoTemplate> {
  const { data, error } = await db
    .from('projeto_item_orcamento_template')
    .insert(input)
    .select(TEMPLATE_SELECT)
    .single()

  if (error) throw new Error(error.message)
  return data as ProjetoItemOrcamentoTemplate
}

async function updateItemOrcamentoTemplate(
  id: string,
  input: Partial<ItemOrcamentoTemplateInsert>
): Promise<ProjetoItemOrcamentoTemplate> {
  const { data, error } = await db
    .from('projeto_item_orcamento_template')
    .update(input)
    .eq('id', id)
    .select(TEMPLATE_SELECT)
    .single()

  if (error) throw new Error(error.message)
  return data as ProjetoItemOrcamentoTemplate
}

async function deleteItemOrcamentoTemplate(id: string): Promise<void> {
  const { error } = await db
    .from('projeto_item_orcamento_template')
    .delete()
    .eq('id', id)

  if (error) throw new Error(error.message)
}

// ---------- Instanciacao de templates ----------

/**
 * Gera itens de orcamento a partir dos templates para um projeto recem-criado.
 * Chamada apos a criacao do projeto e instanciacao de grupos/subgrupos.
 */
export async function instanciarItensOrcamento(
  projetoId: string,
  tipoBu: string,
  createdBy: string
): Promise<void> {
  // 1. Buscar templates
  const templates = await fetchItensOrcamentoTemplate(tipoBu)
  if (templates.length === 0) return

  // 2. Buscar grupos/subgrupos do projeto recem-criado
  const { data: grupos, error: gruposErr } = await db
    .from('projeto_grupos')
    .select('id, numero, nome, subgrupos:projeto_subgrupos(id, nome)')
    .eq('projeto_id', projetoId)
    .order('numero', { ascending: true })

  if (gruposErr) throw new Error(gruposErr.message)
  if (!grupos || grupos.length === 0) return

  // 3. Buscar dados dos templates para mapear
  const { data: grupoTemplates } = await db
    .from('projeto_grupo_template')
    .select('id, numero, nome')
    .eq('tipo_bu', tipoBu)

  const { data: subgrupoTemplates } = await db
    .from('projeto_subgrupo_template')
    .select('id, grupo_template_id, nome')

  if (!grupoTemplates || !subgrupoTemplates) return

  // 4. Criar mapeamento: template_id → grupo/subgrupo real
  // Mapeia por numero do grupo + nome do subgrupo
  const grupoTemplateMap = new Map<string, { numero: number; nome: string }>()
  for (const gt of grupoTemplates) {
    grupoTemplateMap.set(gt.id, { numero: gt.numero, nome: gt.nome })
  }

  const subgrupoTemplateMap = new Map<string, { grupoTemplateId: string; nome: string }>()
  for (const st of subgrupoTemplates) {
    subgrupoTemplateMap.set(st.id, { grupoTemplateId: st.grupo_template_id, nome: st.nome })
  }

  // Mapear grupos reais por numero
  const grupoRealPorNumero = new Map<number, { id: string; subgrupos: Array<{ id: string; nome: string }> }>()
  for (const g of grupos as any[]) {
    grupoRealPorNumero.set(g.numero, { id: g.id, subgrupos: g.subgrupos ?? [] })
  }

  // 5. Gerar itens
  const itensInsert: ItemOrcamentoInsert[] = []

  for (const tpl of templates) {
    const grupoTpl = grupoTemplateMap.get(tpl.grupo_template_id)
    const subgrupoTpl = subgrupoTemplateMap.get(tpl.subgrupo_template_id)
    if (!grupoTpl || !subgrupoTpl) continue

    const grupoReal = grupoRealPorNumero.get(grupoTpl.numero)
    if (!grupoReal) continue

    const subgrupoReal = grupoReal.subgrupos.find(
      (s) => s.nome === subgrupoTpl.nome
    )
    if (!subgrupoReal) continue

    itensInsert.push({
      projeto_id: projetoId,
      grupo_id: grupoReal.id,
      subgrupo_id: subgrupoReal.id,
      descricao: tpl.descricao || '',
      ordem: tpl.ordem,
      is_template_row: false,
      created_by: createdBy,
    })
  }

  if (itensInsert.length > 0) {
    const { error } = await db
      .from('projeto_itens_orcamento')
      .insert(itensInsert)

    if (error) throw new Error(error.message)
  }
}

// ---------- Hooks: Itens ----------

export function useItensOrcamento(projetoId: string | undefined) {
  return useQuery({
    queryKey: ['projeto-itens-orcamento', projetoId],
    queryFn: () => fetchItensOrcamento(projetoId!),
    enabled: !!projetoId,
    staleTime: 15_000, // 15s
    refetchInterval: 30_000, // Polling a cada 30s — garante que outros usuários vejam mudanças
  })
}

// Debounce para invalidacao — evita refetch a cada tecla
let _invalidateTimer: ReturnType<typeof setTimeout> | null = null
let _syncTimer: ReturnType<typeof setTimeout> | null = null

export function useCreateItemOrcamento() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createItemOrcamento,
    onSuccess: async (data) => {
      queryClient.invalidateQueries({
        queryKey: ['projeto-itens-orcamento', data.projeto_id],
      })
      await syncGrupoOrcamentos(data.projeto_id)
      queryClient.invalidateQueries({ queryKey: ['projeto-grupos', data.projeto_id] })
    },
  })
}

export function useUpdateItemOrcamento() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      projetoId,
      ...data
    }: { id: string; projetoId: string } & Partial<ItemOrcamentoInsert>) =>
      updateItemOrcamento(id, data),

    // Fechar dropdowns ANTES de mutar para evitar estado preso
    onMutate: async (variables) => {
      closeAllDropdowns()

      const queryKey = ['projeto-itens-orcamento', variables.projetoId]
      await queryClient.cancelQueries({ queryKey })

      const previousItems = queryClient.getQueryData<ProjetoItemOrcamento[]>(queryKey)

      // Optimistic update — atualiza cache sem refetch
      queryClient.setQueryData<ProjetoItemOrcamento[]>(queryKey, (old) =>
        old?.map((item) =>
          item.id === variables.id ? { ...item, ...variables } : item
        ) ?? []
      )

      return { previousItems }
    },

    onError: (_err, variables, context) => {
      if (context?.previousItems) {
        queryClient.setQueryData(
          ['projeto-itens-orcamento', variables.projetoId],
          context.previousItems
        )
      }
    },

    onSettled: (_data, _error, variables) => {
      // Debounce: so refetch 1s apos ultima edicao (evita trava)
      if (_invalidateTimer) clearTimeout(_invalidateTimer)
      _invalidateTimer = setTimeout(() => {
        queryClient.invalidateQueries({
          queryKey: ['projeto-itens-orcamento', variables.projetoId],
        })
      }, 1000)

      // Debounce sync dos grupos (2s)
      if (
        'qtd_orcado' in variables ||
        'dias_orcado' in variables ||
        'valor_unitario_orcado' in variables
      ) {
        if (_syncTimer) clearTimeout(_syncTimer)
        _syncTimer = setTimeout(async () => {
          await syncGrupoOrcamentos(variables.projetoId)
          queryClient.invalidateQueries({ queryKey: ['projeto-grupos', variables.projetoId] })
        }, 2000)
      }
    },
  })
}

export function useDeleteItemOrcamento() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id }: { id: string; projetoId: string }) => deleteItemOrcamento(id),
    onSuccess: async (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['projeto-itens-orcamento', variables.projetoId],
      })
      await syncGrupoOrcamentos(variables.projetoId)
      queryClient.invalidateQueries({ queryKey: ['projeto-grupos', variables.projetoId] })
    },
  })
}

// ---------- Hook: Baixa Direta ----------

export function useBaixaDireta() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ itemId, userId }: { itemId: string; projetoId: string; userId: string }) => {
      const { error } = await db
        .from('projeto_itens_orcamento')
        .update({
          baixa_direta: true,
          baixa_direta_em: new Date().toISOString(),
          baixa_direta_por: userId,
        })
        .eq('id', itemId)
      if (error) throw new Error(error.message)
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['projeto-itens-orcamento', variables.projetoId] })
    },
  })
}

// ---------- Hooks: Templates ----------

export function useItensOrcamentoTemplate(tipoBu: string | undefined) {
  return useQuery({
    queryKey: ['orcamento-templates', tipoBu],
    queryFn: () => fetchItensOrcamentoTemplate(tipoBu!),
    enabled: !!tipoBu,
    staleTime: 5 * 60 * 1000,
  })
}

export function useCreateItemOrcamentoTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createItemOrcamentoTemplate,
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ['orcamento-templates', data.tipo_bu],
      })
    },
  })
}

export function useUpdateItemOrcamentoTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; tipo_bu: string } & Partial<ItemOrcamentoTemplateInsert>) =>
      updateItemOrcamentoTemplate(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['orcamento-templates', variables.tipo_bu],
      })
    },
  })
}

export function useDeleteItemOrcamentoTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id }: { id: string; tipo_bu: string }) => deleteItemOrcamentoTemplate(id),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['orcamento-templates', variables.tipo_bu],
      })
    },
  })
}

// ---------- Hook: Pagos por item ----------

export type PagosMap = Map<string, number>

/**
 * Busca total pago (status = aprovado) por item de orcamento.
 * Agrupa por subgrupo + fornecedor para mapear de volta ao item.
 * Retorna Map<itemId, totalPagoCentavos>.
 */
export function useOrcamentoPagos(projetoId: string | undefined, itens: ProjetoItemOrcamento[] | undefined) {
  return useQuery({
    queryKey: ['orcamento-pagos', projetoId],
    queryFn: async () => {
      const { data, error } = await db
        .from('contas_pagar')
        .select('projeto_subgrupo_id, fornecedor_id, valor, item_orcamento_id')
        .eq('projeto_id', projetoId!)
        .in('status', ['aprovado_gerente', 'aprovado_diretoria', 'processado', 'pago', 'parcial', 'conciliado'])

      if (error) throw new Error(error.message)

      const pagosMap: PagosMap = new Map()

      // Separar: com link direto vs match por chave
      const byKey = new Map<string, number>()
      for (const cp of (data ?? []) as Array<{ projeto_subgrupo_id?: string; fornecedor_id?: string; valor: number; item_orcamento_id?: string }>) {
        if (cp.item_orcamento_id) {
          // Link direto ao item (ex: custo real de item interno)
          pagosMap.set(cp.item_orcamento_id, (pagosMap.get(cp.item_orcamento_id) ?? 0) + (cp.valor ?? 0))
        } else {
          // Match por subgrupo + fornecedor (comportamento original)
          const key = `${cp.projeto_subgrupo_id || ''}::${cp.fornecedor_id || ''}`
          byKey.set(key, (byKey.get(key) ?? 0) + (cp.valor ?? 0))
        }
      }

      // Mapear chaves para item_id
      if (itens) {
        for (const item of itens) {
          const key = `${item.subgrupo_id}::${item.fornecedor_id || ''}`
          const pago = byKey.get(key) ?? 0
          if (pago > 0) {
            pagosMap.set(item.id, (pagosMap.get(item.id) ?? 0) + pago)
          }
        }
      }

      return pagosMap
    },
    enabled: !!projetoId && !!itens && itens.length > 0,
  })
}

// ---------- Comprovantes por item ----------

export interface ComprovanteItem {
  id: string
  descricao: string
  valorPago: number
  dataPagamento: string
  numeroProgramacao?: string
  comprovanteAutoUrl?: string
  comprovanteUrl?: string
}

export function useItemComprovantes(
  projetoId: string | undefined,
  subgrupoId: string | undefined,
  fornecedorId: string | undefined,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ['item-comprovantes', projetoId, subgrupoId, fornecedorId],
    queryFn: async () => {
      const { data, error } = await db
        .from('contas_pagar')
        .select('id, descricao, valor_pago, data_pagamento_desejada, numero_programacao, comprovante_auto_url, comprovante_url')
        .eq('projeto_id', projetoId!)
        .eq('projeto_subgrupo_id', subgrupoId!)
        .eq('fornecedor_id', fornecedorId!)
        .in('status', ['pago', 'parcial', 'conciliado'])
        .order('data_pagamento_desejada', { ascending: false })

      if (error) throw new Error(error.message)

      return ((data || []) as any[]).map((cp) => ({
        id: cp.id,
        descricao: cp.descricao,
        valorPago: cp.valor_pago || 0,
        dataPagamento: cp.data_pagamento_desejada,
        numeroProgramacao: cp.numero_programacao,
        comprovanteAutoUrl: cp.comprovante_auto_url,
        comprovanteUrl: cp.comprovante_url,
      })) as ComprovanteItem[]
    },
    enabled: enabled && !!projetoId && !!subgrupoId && !!fornecedorId,
  })
}

// ---------- Sync: Atualizar orcamento_previsto dos grupos ----------

/**
 * Recalcula e atualiza o orcamento_previsto de cada grupo com base
 * na soma dos itens de orcamento daquele grupo.
 * Chamada apos qualquer alteracao nos itens (create/update/delete).
 */
async function syncGrupoOrcamentos(projetoId: string): Promise<void> {
  // Buscar todos os itens do projeto
  const { data: itens, error: itensErr } = await db
    .from('projeto_itens_orcamento')
    .select('grupo_id, qtd_orcado, dias_orcado, valor_unitario_orcado')
    .eq('projeto_id', projetoId)

  if (itensErr) throw new Error(itensErr.message)

  // Somar orcado por grupo
  const totaisPorGrupo = new Map<string, number>()
  for (const item of itens ?? []) {
    const total = Math.round(
      Number(item.qtd_orcado) * Number(item.dias_orcado) * Number(item.valor_unitario_orcado)
    )
    totaisPorGrupo.set(item.grupo_id, (totaisPorGrupo.get(item.grupo_id) ?? 0) + total)
  }

  // Atualizar cada grupo
  for (const [grupoId, total] of totaisPorGrupo) {
    await db
      .from('projeto_grupos')
      .update({ orcamento_previsto: total })
      .eq('id', grupoId)
  }
}

// ---------- Versões de Orçamento ----------

export function useProjetoVersoes(projetoId?: string) {
  return useQuery<ProjetoVersao[]>({
    queryKey: ['projeto-versoes', projetoId],
    enabled: !!projetoId,
    queryFn: async () => {
      const { data, error } = await db
        .from('projeto_versoes')
        .select('*, criador:users!projeto_versoes_created_by_fkey(nome), aprovador:users!projeto_versoes_aprovada_por_fkey(nome)')
        .eq('projeto_id', projetoId)
        .order('numero')
      if (error) {
        // Fallback sem joins se FKs não existem
        const { data: d2, error: e2 } = await db
          .from('projeto_versoes')
          .select('*')
          .eq('projeto_id', projetoId)
          .order('numero')
        if (e2) throw e2
        return d2 ?? []
      }
      return (data ?? []).map((v: any) => ({
        ...v,
        created_by_nome: v.criador?.nome || null,
        aprovada_por_nome: v.aprovador?.nome || null,
      }))
    },
  })
}

export function useCreateVersao() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ projeto_id, numero, nome, created_by }: {
      projeto_id: string; numero: number; nome?: string; created_by: string
    }) => {
      const { data, error } = await db
        .from('projeto_versoes')
        .insert({ projeto_id, numero, nome: nome || `V${numero}`, created_by })
        .select('*')
        .single()
      if (error) throw error
      return data as ProjetoVersao
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['projeto-versoes', vars.projeto_id] })
    },
  })
}

export function useUpdateVersao() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, projetoId, ...input }: {
      id: string; projetoId: string; status?: string; nome?: string; data_aprovacao?: string | null; aprovada_por?: string | null
    }) => {
      const { error } = await db
        .from('projeto_versoes')
        .update(input)
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['projeto-versoes', vars.projetoId] })
    },
  })
}

export function useDeleteVersao() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, projetoId: _pid }: { id: string; projetoId: string }) => {
      void _pid
      // Deletar itens da versão primeiro
      const { error: itemsError } = await db.from('projeto_itens_orcamento').delete().eq('versao_id', id)
      if (itemsError) throw new Error(itemsError.message)
      // Deletar versão
      const { error } = await db.from('projeto_versoes').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['projeto-versoes', vars.projetoId] })
      qc.invalidateQueries({ queryKey: ['itens-orcamento', vars.projetoId] })
    },
  })
}

// ---------- Helpers ----------

/** Calcula total em centavos: qtd * dias * valor_unitario */
export function calcTotal(qtd: number, dias: number, valorUnitario: number): number {
  return Math.round(qtd * dias * valorUnitario)
}

/** Cores dos grupos (Monday.com-style) */
export const GRUPO_COLORS = [
  { bg: 'bg-purple-500', text: 'text-white', light: 'bg-purple-50', border: 'border-l-purple-500' },
  { bg: 'bg-blue-500', text: 'text-white', light: 'bg-blue-50', border: 'border-l-blue-500' },
  { bg: 'bg-emerald-500', text: 'text-white', light: 'bg-emerald-50', border: 'border-l-emerald-500' },
  { bg: 'bg-amber-500', text: 'text-white', light: 'bg-amber-50', border: 'border-l-amber-500' },
  { bg: 'bg-red-500', text: 'text-white', light: 'bg-red-50', border: 'border-l-red-500' },
  { bg: 'bg-pink-500', text: 'text-white', light: 'bg-pink-50', border: 'border-l-pink-500' },
  { bg: 'bg-cyan-500', text: 'text-white', light: 'bg-cyan-50', border: 'border-l-cyan-500' },
  { bg: 'bg-orange-500', text: 'text-white', light: 'bg-orange-50', border: 'border-l-orange-500' },
  { bg: 'bg-teal-500', text: 'text-white', light: 'bg-teal-50', border: 'border-l-teal-500' },
  { bg: 'bg-indigo-500', text: 'text-white', light: 'bg-indigo-50', border: 'border-l-indigo-500' },
  { bg: 'bg-lime-600', text: 'text-white', light: 'bg-lime-50', border: 'border-l-lime-600' },
]
