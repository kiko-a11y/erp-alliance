import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { ItemOrcamentoFonteLei } from '@/types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ---------- Fontes de um item de orçamento ----------

export function useItemFontesLei(itemId?: string) {
  return useQuery<ItemOrcamentoFonteLei[]>({
    queryKey: ['item-fontes-lei', itemId],
    enabled: !!itemId,
    queryFn: async () => {
      const { data, error } = await db
        .from('item_orcamento_fontes_lei')
        .select('*, projetos_lei(nome, modalidade, valor_captado)')
        .eq('item_orcamento_id', itemId)
        .order('created_at')

      if (error) throw error
      return data ?? []
    },
  })
}

// ---------- Salvar fontes (upsert batch) ----------

export function useSaveFontesLei() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({
      itemId,
      fontes,
      userId,
    }: {
      itemId: string
      fontes: { projeto_lei_id: string; valor: number }[]
      userId: string
    }) => {
      // Deletar fontes existentes
      const { error: errDel } = await db
        .from('item_orcamento_fontes_lei')
        .delete()
        .eq('item_orcamento_id', itemId)

      if (errDel) throw new Error(errDel.message)

      // Inserir novas (filtrando valor > 0)
      const rows = fontes
        .filter((f) => f.valor > 0)
        .map((f) => ({
          item_orcamento_id: itemId,
          projeto_lei_id: f.projeto_lei_id,
          valor: f.valor,
          created_by: userId,
        }))

      if (rows.length > 0) {
        const { error: errIns } = await db
          .from('item_orcamento_fontes_lei')
          .insert(rows)

        if (errIns) throw new Error(errIns.message)
      }
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['item-fontes-lei', vars.itemId] })
      qc.invalidateQueries({ queryKey: ['projeto-itens-orcamento'] })
      qc.invalidateQueries({ queryKey: ['projeto-fontes-lei'] })
      qc.invalidateQueries({ queryKey: ['total-alocado-lei'] })
    },
  })
}

// ---------- Fontes por projeto de lei (para dashboard do PL) ----------

export interface FonteLeiResumo {
  item_orcamento_id: string
  projeto_lei_id: string
  valor: number
  descricao: string
  subgrupo_nome: string
  projeto_nome: string
}

export function useFontesLeiByProjetoLei(projetoLeiId?: string) {
  return useQuery<FonteLeiResumo[]>({
    queryKey: ['projeto-fontes-lei', projetoLeiId],
    enabled: !!projetoLeiId,
    queryFn: async () => {
      const { data, error } = await db
        .from('item_orcamento_fontes_lei')
        .select(`
          item_orcamento_id, projeto_lei_id, valor,
          projeto_itens_orcamento(
            descricao,
            projeto_subgrupos(nome),
            projetos(nome)
          )
        `)
        .eq('projeto_lei_id', projetoLeiId)

      if (error) throw error

      return ((data ?? []) as any[]).map((r) => ({
        item_orcamento_id: r.item_orcamento_id,
        projeto_lei_id: r.projeto_lei_id,
        valor: r.valor,
        descricao: r.projeto_itens_orcamento?.descricao || '—',
        subgrupo_nome: r.projeto_itens_orcamento?.projeto_subgrupos?.nome || '—',
        projeto_nome: r.projeto_itens_orcamento?.projetos?.nome || '—',
      }))
    },
  })
}

// ---------- Total alocado por projeto de lei ----------

export function useTotalAlocadoLei(projetoLeiId?: string) {
  return useQuery<number>({
    queryKey: ['total-alocado-lei', projetoLeiId],
    enabled: !!projetoLeiId,
    queryFn: async () => {
      const { data, error } = await db
        .from('item_orcamento_fontes_lei')
        .select('valor')
        .eq('projeto_lei_id', projetoLeiId)

      if (error) throw error
      return ((data ?? []) as any[]).reduce((s: number, r: any) => s + (r.valor || 0), 0)
    },
  })
}

// ---------- Criar fontes de pagamento (contas_pagar_fontes) ----------

export function useCreateContaPagarFontes() {
  return useMutation({
    mutationFn: async ({
      contaPagarId,
      fontes,
    }: {
      contaPagarId: string
      fontes: { projeto_lei_id: string | null; valor: number }[]
    }) => {
      const rows = fontes
        .filter((f) => f.valor > 0)
        .map((f) => ({
          conta_pagar_id: contaPagarId,
          projeto_lei_id: f.projeto_lei_id,
          valor: f.valor,
        }))

      if (rows.length > 0) {
        const { error } = await db
          .from('contas_pagar_fontes')
          .insert(rows)

        if (error) throw error
      }
    },
  })
}

// ---------- Total programado/pago por projeto de lei ----------

export function useTotalProgramadoLei(projetoLeiId?: string) {
  return useQuery<{ programado: number; pago: number }>({
    queryKey: ['total-programado-lei', projetoLeiId],
    enabled: !!projetoLeiId,
    queryFn: async () => {
      const { data, error } = await db
        .from('contas_pagar_fontes')
        .select('valor, conta_pagar_id, contas_pagar(status, valor_pago)')
        .eq('projeto_lei_id', projetoLeiId)

      if (error) throw new Error(error.message)

      let programado = 0
      let pago = 0
      for (const r of (data ?? []) as any[]) {
        programado += r.valor || 0
        const cp = r.contas_pagar
        if (cp && ['pago', 'conciliado', 'processado'].includes(cp.status)) {
          pago += r.valor || 0
        }
      }
      return { programado, pago }
    },
  })
}

// ---------- Projetos de lei vinculados a um projeto ----------

export function useProjetosLeiDoProjeto(projetoId?: string) {
  return useQuery({
    queryKey: ['projetos-lei-do-projeto', projetoId],
    enabled: !!projetoId,
    queryFn: async () => {
      const { data, error } = await db
        .from('projetos_lei')
        .select('id, nome, modalidade, valor_inscrito, valor_captado, status')
        .eq('projeto_id', projetoId)
        .order('nome')

      if (error) throw error
      return (data ?? []) as Array<{
        id: string
        nome: string
        modalidade: string
        valor_inscrito: number
        valor_captado: number
        status: string
      }>
    },
  })
}
