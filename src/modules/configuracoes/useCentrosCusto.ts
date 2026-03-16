import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { GrupoTemplate, SubgrupoTemplate, ProjetoGrupo, ProjetoSubgrupo } from '@/types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ============================================================
// Templates — Grupo
// ============================================================

async function fetchGrupoTemplates(tipoBu: string): Promise<GrupoTemplate[]> {
  const { data, error } = await db
    .from('projeto_grupo_template')
    .select('id, tipo_bu, numero, nome, ordem, subgrupos:projeto_subgrupo_template(id, grupo_template_id, nome, requer_descricao, ordem)')
    .eq('tipo_bu', tipoBu)
    .order('numero', { ascending: true })

  if (error) throw new Error(error.message)

  const grupos = (data ?? []) as GrupoTemplate[]
  for (const g of grupos) {
    if (g.subgrupos) {
      g.subgrupos.sort((a, b) => a.ordem - b.ordem)
    }
  }
  return grupos
}

export function useGrupoTemplates(tipoBu: string | undefined) {
  return useQuery({
    queryKey: ['grupo-templates', tipoBu],
    queryFn: () => fetchGrupoTemplates(tipoBu!),
    enabled: !!tipoBu,
  })
}

export function useCreateGrupoTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { tipo_bu: string; numero: number; nome: string; ordem: number }) => {
      const { data, error } = await db
        .from('projeto_grupo_template')
        .insert(input)
        .select()
        .single()
      if (error) throw new Error(error.message)
      return data as GrupoTemplate
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['grupo-templates', vars.tipo_bu] })
    },
  })
}

export function useUpdateGrupoTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, tipoBu, ...data }: { id: string; tipoBu: string; nome?: string; numero?: number; ordem?: number }) => {
      const { error } = await db
        .from('projeto_grupo_template')
        .update(data)
        .eq('id', id)
      if (error) throw new Error(error.message)
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['grupo-templates', vars.tipoBu] })
    },
  })
}

export function useDeleteGrupoTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, tipoBu: _tipoBu }: { id: string; tipoBu: string }) => {
      // Deleta subgrupos primeiro (caso não tenha cascade)
      const { error: errSub } = await db.from('projeto_subgrupo_template').delete().eq('grupo_template_id', id)
      if (errSub) throw new Error(errSub.message)
      // Deleta itens template vinculados
      const { error: errItems } = await db.from('projeto_item_orcamento_template').delete().eq('grupo_template_id', id)
      if (errItems) throw new Error(errItems.message)
      // Deleta grupo
      const { error } = await db.from('projeto_grupo_template').delete().eq('id', id)
      if (error) throw new Error(error.message)
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['grupo-templates', vars.tipoBu] })
      qc.invalidateQueries({ queryKey: ['itens-orcamento-template'] })
    },
  })
}

// ============================================================
// Templates — Subgrupo
// ============================================================

export function useCreateSubgrupoTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { grupo_template_id: string; nome: string; requer_descricao?: boolean; ordem: number; tipoBu: string }) => {
      const { tipoBu, ...payload } = input
      const { data, error } = await db
        .from('projeto_subgrupo_template')
        .insert({ grupo_template_id: payload.grupo_template_id, nome: payload.nome, requer_descricao: payload.requer_descricao ?? false, ordem: payload.ordem })
        .select()
        .single()
      if (error) throw new Error(error.message)
      return { ...data, tipoBu } as SubgrupoTemplate & { tipoBu: string }
    },
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['grupo-templates', result.tipoBu] })
    },
  })
}

export function useUpdateSubgrupoTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, tipoBu, ...data }: { id: string; tipoBu: string; nome?: string; requer_descricao?: boolean; ordem?: number }) => {
      const { error } = await db
        .from('projeto_subgrupo_template')
        .update(data)
        .eq('id', id)
      if (error) throw new Error(error.message)
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['grupo-templates', vars.tipoBu] })
    },
  })
}

export function useDeleteSubgrupoTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, tipoBu: _tipoBu }: { id: string; tipoBu: string }) => {
      // Deleta itens template vinculados
      const { error: errItems } = await db.from('projeto_item_orcamento_template').delete().eq('subgrupo_template_id', id)
      if (errItems) throw new Error(errItems.message)
      // Deleta subgrupo
      const { error } = await db.from('projeto_subgrupo_template').delete().eq('id', id)
      if (error) throw new Error(error.message)
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['grupo-templates', vars.tipoBu] })
      qc.invalidateQueries({ queryKey: ['itens-orcamento-template'] })
    },
  })
}

// ============================================================
// Instâncias — Grupo (por projeto)
// ============================================================

async function fetchProjetoGrupos(projetoId: string): Promise<ProjetoGrupo[]> {
  const { data, error } = await db
    .from('projeto_grupos')
    .select('*, subgrupos:projeto_subgrupos(id, grupo_id, nome, requer_descricao, ordem)')
    .eq('projeto_id', projetoId)
    .order('ordem', { ascending: true })

  if (error) throw new Error(error.message)

  const grupos = (data ?? []) as ProjetoGrupo[]
  for (const g of grupos) {
    if (g.subgrupos) {
      g.subgrupos.sort((a, b) => a.ordem - b.ordem)
    }
  }
  return grupos
}

export function useProjetoGruposCentro(projetoId: string | undefined) {
  return useQuery({
    queryKey: ['projeto-grupos', projetoId],
    queryFn: () => fetchProjetoGrupos(projetoId!),
    enabled: !!projetoId,
  })
}

export function useCreateProjetoGrupo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { projeto_id: string; numero: number; nome: string; ordem: number }) => {
      const { data, error } = await db
        .from('projeto_grupos')
        .insert({ ...input, orcamento_previsto: 0 })
        .select()
        .single()
      if (error) throw new Error(error.message)
      return data as ProjetoGrupo
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['projeto-grupos', vars.projeto_id] })
    },
  })
}

export function useUpdateProjetoGrupoCentro() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, projetoId, ...data }: { id: string; projetoId: string; nome?: string; numero?: number; ordem?: number }) => {
      const { error } = await db
        .from('projeto_grupos')
        .update(data)
        .eq('id', id)
      if (error) throw new Error(error.message)
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['projeto-grupos', vars.projetoId] })
    },
  })
}

export function useDeleteProjetoGrupo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, projetoId: _projetoId }: { id: string; projetoId: string }) => {
      // Verifica itens vinculados
      const { count, error: errCount } = await db
        .from('projeto_itens_orcamento')
        .select('id', { count: 'exact', head: true })
        .eq('grupo_id', id)
      if (errCount) throw new Error(errCount.message)
      if (count && count > 0) {
        throw new Error(`Este grupo possui ${count} item(ns) de orcamento. Remova os itens antes de excluir.`)
      }
      // Deleta subgrupos
      const { error: errSub } = await db.from('projeto_subgrupos').delete().eq('grupo_id', id)
      if (errSub) throw new Error(errSub.message)
      // Deleta grupo
      const { error } = await db.from('projeto_grupos').delete().eq('id', id)
      if (error) throw new Error(error.message)
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['projeto-grupos', vars.projetoId] })
    },
  })
}

// ============================================================
// Instâncias — Subgrupo (por projeto)
// ============================================================

export function useCreateProjetoSubgrupo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { grupo_id: string; projetoId: string; nome: string; requer_descricao?: boolean; ordem: number }) => {
      const { projetoId, ...payload } = input
      const { data, error } = await db
        .from('projeto_subgrupos')
        .insert({ grupo_id: payload.grupo_id, nome: payload.nome, requer_descricao: payload.requer_descricao ?? false, ordem: payload.ordem })
        .select()
        .single()
      if (error) throw new Error(error.message)
      return { ...data, projetoId } as ProjetoSubgrupo & { projetoId: string }
    },
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['projeto-grupos', result.projetoId] })
    },
  })
}

export function useUpdateProjetoSubgrupo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, projetoId, ...data }: { id: string; projetoId: string; nome?: string; requer_descricao?: boolean; ordem?: number }) => {
      const { error } = await db
        .from('projeto_subgrupos')
        .update(data)
        .eq('id', id)
      if (error) throw new Error(error.message)
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['projeto-grupos', vars.projetoId] })
    },
  })
}

export function useDeleteProjetoSubgrupo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, projetoId: _projetoId }: { id: string; projetoId: string }) => {
      // Verifica itens vinculados
      const { count, error: errCount } = await db
        .from('projeto_itens_orcamento')
        .select('id', { count: 'exact', head: true })
        .eq('subgrupo_id', id)
      if (errCount) throw new Error(errCount.message)
      if (count && count > 0) {
        throw new Error(`Este subgrupo possui ${count} item(ns) de orcamento. Remova os itens antes de excluir.`)
      }
      const { error } = await db.from('projeto_subgrupos').delete().eq('id', id)
      if (error) throw new Error(error.message)
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['projeto-grupos', vars.projetoId] })
    },
  })
}

// ============================================================
// Helpers — Projetos por BU
// ============================================================

export function useProjetosPorBU(buId: string | undefined) {
  return useQuery({
    queryKey: ['projetos-por-bu', buId],
    queryFn: async () => {
      const { data, error } = await db
        .from('projetos')
        .select('id, nome, bu_id')
        .eq('bu_id', buId!)
        .order('nome', { ascending: true })
        .limit(200)
      if (error) throw new Error(error.message)
      return (data ?? []) as Array<{ id: string; nome: string; bu_id: string }>
    },
    enabled: !!buId,
  })
}
