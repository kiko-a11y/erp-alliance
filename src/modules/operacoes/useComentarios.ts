import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import type { OperacaoComentario } from '@/types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ---------- Fetch ----------

async function fetchComentarios(operacaoId: string): Promise<OperacaoComentario[]> {
  const { data, error } = await db
    .from('operacao_comentarios')
    .select('*, autor:users!autor_id(nome, avatar_url)')
    .eq('operacao_id', operacaoId)
    .order('created_at', { ascending: true })

  if (error) throw error
  return data || []
}

// ---------- Create ----------

interface CreateComentarioInput {
  operacao_id: string
  autor_id: string
  mensagem?: string | null
  arquivo_url?: string | null
  arquivo_nome?: string | null
  arquivo_tipo?: 'image' | 'pdf' | null
  mencionados?: string[] | null
}

async function createComentario(input: CreateComentarioInput): Promise<OperacaoComentario> {
  const { data, error } = await db
    .from('operacao_comentarios')
    .insert(input)
    .select('*, autor:users!autor_id(nome, avatar_url)')
    .single()

  if (error) throw error
  return data
}

// ---------- Delete ----------

async function deleteComentario(id: string): Promise<void> {
  const { error } = await db
    .from('operacao_comentarios')
    .delete()
    .eq('id', id)

  if (error) throw error
}

// ---------- File Upload ----------

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf']

export async function uploadChatFile(
  operacaoId: string,
  file: File
): Promise<{ path: string; tipo: 'image' | 'pdf' }> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error('Tipo de arquivo nao suportado. Envie imagens ou PDFs.')
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new Error('Arquivo muito grande. Maximo 10MB.')
  }

  const tipo: 'image' | 'pdf' = file.type === 'application/pdf' ? 'pdf' : 'image'
  const ext = file.name.split('.').pop() || 'bin'
  const uniqueName = `${crypto.randomUUID()}.${ext}`
  const path = `${operacaoId}/${uniqueName}`

  const { error } = await supabase.storage
    .from('operacao-chat')
    .upload(path, file, { upsert: false })

  if (error) throw error

  return { path, tipo }
}

export async function getChatFileUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('operacao-chat')
    .createSignedUrl(path, 3600) // 1 hora

  if (error) throw error
  return data.signedUrl
}

// ---------- Hooks ----------

export function useComentarios(operacaoId: string | undefined) {
  return useQuery({
    queryKey: ['operacao-comentarios', operacaoId],
    queryFn: () => fetchComentarios(operacaoId!),
    enabled: !!operacaoId,
    staleTime: 1000 * 60, // 1 minuto (realtime cuida de invalidar)
  })
}

export function useCreateComentario() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: createComentario,
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['operacao-comentarios', vars.operacao_id] })
    },
  })
}

export function useDeleteComentario() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, operacaoId }: { id: string; operacaoId: string }) => {
      await deleteComentario(id)
      return operacaoId
    },
    onSuccess: (operacaoId) => {
      qc.invalidateQueries({ queryKey: ['operacao-comentarios', operacaoId] })
    },
  })
}

// ---------- Realtime ----------

export function useComentariosRealtime(operacaoId: string | undefined) {
  const qc = useQueryClient()

  useEffect(() => {
    if (!operacaoId) return

    const channel = supabase
      .channel(`operacao-chat-${operacaoId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'operacao_comentarios',
          filter: `operacao_id=eq.${operacaoId}`,
        },
        () => {
          qc.invalidateQueries({ queryKey: ['operacao-comentarios', operacaoId] })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [operacaoId, qc])
}
