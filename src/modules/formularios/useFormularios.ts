import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type {
  Formulario,
  FormularioCampo,
  FormularioResposta,
  StatusFormulario,
  TipoCampoFormulario,
} from '@/types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ---------- Types ----------

export interface FormularioInsert {
  titulo: string
  descricao?: string | null
  status?: StatusFormulario
  business_unit_id?: string | null
  created_by: string
}

export interface CampoInsert {
  formulario_id: string
  tipo: TipoCampoFormulario
  rotulo: string
  descricao?: string | null
  obrigatorio?: boolean
  opcoes?: string[]
  nota_min?: number
  nota_max?: number
  ordem: number
}

// ---------- Gerar slug unico ----------

function gerarSlug(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  let slug = ''
  for (let i = 0; i < 8; i++) {
    slug += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return slug
}

// ---------- Listar formularios ----------

export function useFormularios(status?: StatusFormulario | 'todos') {
  return useQuery<Formulario[]>({
    queryKey: ['formularios', status],
    queryFn: async () => {
      let query = db
        .from('formularios')
        .select(`
          *,
          autor:users!formularios_created_by_fkey(nome),
          formulario_respostas(count)
        `)
        .order('created_at', { ascending: false })

      if (status && status !== 'todos') {
        query = query.eq('status', status)
      }

      const { data, error } = await query
      if (error) throw error

      return (data ?? []).map((f: any) => ({
        ...f,
        _count_respostas: f.formulario_respostas?.[0]?.count ?? 0,
      }))
    },
  })
}

// ---------- Buscar formulario por ID ----------

export function useFormulario(id?: string) {
  return useQuery<Formulario & { campos: FormularioCampo[] }>({
    queryKey: ['formulario', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await db
        .from('formularios')
        .select(`
          *,
          autor:users!formularios_created_by_fkey(nome),
          campos:formulario_campos(*)
        `)
        .eq('id', id)
        .single()

      if (error) throw error

      // Ordenar campos pela ordem
      if (data.campos) {
        data.campos.sort((a: any, b: any) => a.ordem - b.ordem)
      }

      return data
    },
  })
}

// ---------- Buscar formulario por SLUG (publico) ----------

export function useFormularioPublico(slug?: string) {
  return useQuery<Formulario & { campos: FormularioCampo[] }>({
    queryKey: ['formulario-publico', slug],
    enabled: !!slug,
    queryFn: async () => {
      const { data, error } = await db
        .from('formularios')
        .select(`
          id, titulo, descricao, slug, status,
          campos:formulario_campos(*)
        `)
        .eq('slug', slug)
        .eq('status', 'ativo')
        .single()

      if (error) throw error

      if (data.campos) {
        data.campos.sort((a: any, b: any) => a.ordem - b.ordem)
      }

      return data
    },
  })
}

// ---------- Criar formulario ----------

export function useCriarFormulario() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async (input: FormularioInsert) => {
      const slug = gerarSlug()

      const { data, error } = await db
        .from('formularios')
        .insert({ ...input, slug })
        .select('*')
        .single()

      if (error) throw error
      return data as Formulario
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['formularios'] })
    },
  })
}

// ---------- Atualizar formulario ----------

export function useAtualizarFormulario() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...input }: Partial<FormularioInsert> & { id: string }) => {
      const { data, error } = await db
        .from('formularios')
        .update(input)
        .eq('id', id)
        .select('*')
        .single()

      if (error) throw error
      return data as Formulario
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['formularios'] })
      qc.invalidateQueries({ queryKey: ['formulario', vars.id] })
    },
  })
}

// ---------- Deletar formulario ----------

export function useDeletarFormulario() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from('formularios').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['formularios'] })
    },
  })
}

// ---------- Salvar campos (upsert em lote) ----------

export function useSalvarCampos() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({
      formularioId,
      campos,
    }: {
      formularioId: string
      campos: CampoInsert[]
    }) => {
      // Deletar campos antigos
      const { error: errDel } = await db
        .from('formulario_campos')
        .delete()
        .eq('formulario_id', formularioId)

      if (errDel) throw errDel

      // Inserir novos
      if (campos.length > 0) {
        const { error } = await db
          .from('formulario_campos')
          .insert(campos.map((c, i) => ({ ...c, formulario_id: formularioId, ordem: i })))

        if (error) throw error
      }
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['formulario', vars.formularioId] })
    },
  })
}

// ---------- Buscar respostas ----------

export function useRespostas(formularioId?: string) {
  return useQuery<FormularioResposta[]>({
    queryKey: ['formulario-respostas', formularioId],
    enabled: !!formularioId,
    queryFn: async () => {
      const { data, error } = await db
        .from('formulario_respostas')
        .select(`
          *,
          valores:formulario_resposta_valores(
            *,
            campo:formulario_campos(rotulo, tipo)
          )
        `)
        .eq('formulario_id', formularioId)
        .order('created_at', { ascending: false })

      if (error) throw error
      return data ?? []
    },
  })
}

// ---------- Enviar resposta (publico, sem auth) ----------

export async function enviarRespostaPublica({
  formularioId,
  respondente_nome,
  respondente_email,
  valores,
}: {
  formularioId: string
  respondente_nome?: string
  respondente_email?: string
  valores: { campo_id: string; valor: string }[]
}) {
  // Inserir resposta
  const { data: resposta, error: errResp } = await db
    .from('formulario_respostas')
    .insert({
      formulario_id: formularioId,
      respondente_nome,
      respondente_email,
    })
    .select('id')
    .single()

  if (errResp) throw errResp

  // Inserir valores
  if (valores.length > 0) {
    const { error: errVal } = await db
      .from('formulario_resposta_valores')
      .insert(
        valores.map((v) => ({
          resposta_id: resposta.id,
          campo_id: v.campo_id,
          valor: v.valor,
        }))
      )

    if (errVal) throw errVal
  }

  return resposta
}
