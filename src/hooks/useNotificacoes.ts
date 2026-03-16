import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import type { Notificacao } from '@/types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ---------- Fetch ----------

async function fetchNotificacoes(userId: string): Promise<Notificacao[]> {
  const { data, error } = await db
    .from('notificacoes')
    .select('*, operacao:operacoes!operacao_id(nome)')
    .eq('usuario_id', userId)
    .order('created_at', { ascending: false })
    .limit(50)

  if (error) throw error
  return data || []
}

async function fetchCountNaoLidas(userId: string): Promise<number> {
  const { count, error } = await db
    .from('notificacoes')
    .select('id', { count: 'exact', head: true })
    .eq('usuario_id', userId)
    .eq('lido', false)

  if (error) throw error
  return count || 0
}

// ---------- Mutations ----------

async function marcarLida(id: string): Promise<void> {
  const { error } = await db
    .from('notificacoes')
    .update({ lido: true })
    .eq('id', id)

  if (error) throw error
}

async function marcarTodasLidas(userId: string): Promise<void> {
  const { error } = await db
    .from('notificacoes')
    .update({ lido: true })
    .eq('usuario_id', userId)
    .eq('lido', false)

  if (error) throw error
}

// ---------- Criar notificacao de mencao ----------

export async function criarNotificacoesMencao({
  comentarioId,
  operacaoId,
  autorNome,
  mencionados,
  mensagemTrecho,
}: {
  comentarioId: string
  operacaoId: string
  autorNome: string
  mencionados: string[]
  mensagemTrecho: string
}): Promise<void> {
  if (mencionados.length === 0) return

  const trecho = mensagemTrecho.length > 100
    ? mensagemTrecho.slice(0, 100) + '...'
    : mensagemTrecho

  const rows = mencionados.map(userId => ({
    usuario_id: userId,
    tipo: 'mencao_chat',
    titulo: `${autorNome} mencionou voce`,
    descricao: trecho || null,
    referencia_id: comentarioId,
    operacao_id: operacaoId,
  }))

  const { error } = await db.from('notificacoes').insert(rows)
  if (error) {
    console.error('Erro ao criar notificacoes de mencao:', error)
  }
}

// ---------- Hooks ----------

export function useNotificacoes(userId: string | undefined) {
  return useQuery({
    queryKey: ['notificacoes', userId],
    queryFn: () => fetchNotificacoes(userId!),
    enabled: !!userId,
    staleTime: 1000 * 60,
  })
}

export function useNotificacoesNaoLidas(userId: string | undefined) {
  return useQuery({
    queryKey: ['notificacoes-count', userId],
    queryFn: () => fetchCountNaoLidas(userId!),
    enabled: !!userId,
    staleTime: 1000 * 30,
  })
}

export function useMarcarLida() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: marcarLida,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notificacoes'] })
      qc.invalidateQueries({ queryKey: ['notificacoes-count'] })
    },
  })
}

export function useMarcarTodasLidas() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: marcarTodasLidas,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notificacoes'] })
      qc.invalidateQueries({ queryKey: ['notificacoes-count'] })
    },
  })
}

// ---------- Realtime ----------

export function useNotificacoesRealtime(userId: string | undefined) {
  const qc = useQueryClient()

  useEffect(() => {
    if (!userId) return

    const channel = supabase
      .channel(`notificacoes-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notificacoes',
          filter: `usuario_id=eq.${userId}`,
        },
        () => {
          qc.invalidateQueries({ queryKey: ['notificacoes', userId] })
          qc.invalidateQueries({ queryKey: ['notificacoes-count', userId] })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId, qc])
}
