// ============================================================
// useQiveSync — Hook para integração Qive no frontend
// Gerencia configuração, sincronização manual e logs
// ============================================================

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ---------- Types ----------

export interface QiveConfig {
  id: string
  api_id: string
  api_secret: string
  cursor_nfe: string
  cursor_nfse: string
  sync_enabled: boolean
  sync_interval_minutes: number
  cnpj_empresa: string
  base_url: string
  last_sync_at: string | null
  last_sync_status: string
  last_sync_error: string | null
  last_sync_nfs_found: number
  last_sync_nfs_imported: number
  created_at: string
  updated_at: string
}

export interface QiveConfigInput {
  api_id: string
  api_secret: string
  cnpj_empresa: string
  base_url?: string
  sync_enabled?: boolean
  sync_interval_minutes?: number
}

export interface QiveSyncLog {
  id: string
  started_at: string
  finished_at: string | null
  status: 'running' | 'success' | 'error'
  tipo: string
  nfs_found: number
  nfs_imported: number
  nfs_duplicated: number
  nfs_errors: number
  error_message: string | null
  details: unknown
  triggered_by: string | null
}

export interface QiveSyncResult {
  success: boolean
  sync_id: string | null
  nfs_found: number
  nfs_imported: number
  nfs_duplicated: number
  nfs_errors: number
  errors: string[]
}

// ---------- API Functions ----------

async function fetchQiveConfig(): Promise<QiveConfig | null> {
  const { data, error } = await db
    .from('qive_config')
    .select('*')
    .limit(1)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data as QiveConfig | null
}

async function saveQiveConfig(input: QiveConfigInput): Promise<QiveConfig> {
  // Verificar se já existe config
  const existing = await fetchQiveConfig()

  if (existing) {
    // Update
    const { data, error } = await db
      .from('qive_config')
      .update({
        api_id: input.api_id,
        api_secret: input.api_secret,
        cnpj_empresa: input.cnpj_empresa.replace(/\D/g, ''),
        base_url: input.base_url || 'https://sandbox-api.arquivei.com.br',
        sync_enabled: input.sync_enabled ?? true,
        sync_interval_minutes: input.sync_interval_minutes ?? 360,
      })
      .eq('id', existing.id)
      .select('*')
      .single()

    if (error) throw new Error(error.message)
    return data as QiveConfig
  } else {
    // Insert
    const { data, error } = await db
      .from('qive_config')
      .insert({
        api_id: input.api_id,
        api_secret: input.api_secret,
        cnpj_empresa: input.cnpj_empresa.replace(/\D/g, ''),
        base_url: input.base_url || 'https://sandbox-api.arquivei.com.br',
        sync_enabled: input.sync_enabled ?? true,
        sync_interval_minutes: input.sync_interval_minutes ?? 360,
      })
      .select('*')
      .single()

    if (error) throw new Error(error.message)
    return data as QiveConfig
  }
}

async function toggleQiveSync(enabled: boolean): Promise<void> {
  const config = await fetchQiveConfig()
  if (!config) throw new Error('Qive não configurada')

  const { error } = await db
    .from('qive_config')
    .update({ sync_enabled: enabled })
    .eq('id', config.id)

  if (error) throw new Error(error.message)
}

async function triggerQiveSync(
  tipo: 'nfe' | 'nfse' | 'all' = 'all'
): Promise<QiveSyncResult> {
  // Primeiro tenta pegar sessão ativa; se expirada, força refresh
  let {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session || (session.expires_at && session.expires_at * 1000 < Date.now())) {
    const { data: refreshed } = await supabase.auth.refreshSession()
    session = refreshed.session
  }

  if (!session) throw new Error('Sessão expirada. Faça login novamente.')

  // Chamar Edge Function via fetch com query param
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
  const functionUrl = `${supabaseUrl}/functions/v1/qive-sync?tipo=${tipo}`

  const response = await fetch(functionUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
      apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
    },
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({ error: 'Erro desconhecido' }))
    throw new Error(body.error || `Erro ${response.status}`)
  }

  return (await response.json()) as QiveSyncResult
}

async function fetchQiveSyncLogs(limit = 10): Promise<QiveSyncLog[]> {
  const { data, error } = await db
    .from('qive_sync_logs')
    .select('*')
    .order('started_at', { ascending: false })
    .limit(limit)

  if (error) throw new Error(error.message)
  return (data ?? []) as QiveSyncLog[]
}

async function resetQiveCursors(): Promise<void> {
  const config = await fetchQiveConfig()
  if (!config) throw new Error('Qive não configurada')

  const { error } = await db
    .from('qive_config')
    .update({
      cursor_nfe: '0',
      cursor_nfse: '0',
    })
    .eq('id', config.id)

  if (error) throw new Error(error.message)
}

// ---------- Hooks ----------

export function useQiveConfig() {
  return useQuery({
    queryKey: ['qive-config'],
    queryFn: fetchQiveConfig,
    staleTime: 60_000, // 1 min
  })
}

export function useSaveQiveConfig() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: saveQiveConfig,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['qive-config'] })
    },
  })
}

export function useToggleQiveSync() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: toggleQiveSync,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['qive-config'] })
    },
  })
}

export function useQiveSync() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: triggerQiveSync,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['qive-config'] })
      queryClient.invalidateQueries({ queryKey: ['qive-sync-logs'] })
      queryClient.invalidateQueries({ queryKey: ['nfs-recebidas'] })
      queryClient.invalidateQueries({ queryKey: ['fiscal-totais'] })
    },
  })
}

export function useQiveSyncLogs(limit = 10) {
  return useQuery({
    queryKey: ['qive-sync-logs', limit],
    queryFn: () => fetchQiveSyncLogs(limit),
    staleTime: 30_000, // 30s
  })
}

export function useResetQiveCursors() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: resetQiveCursors,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['qive-config'] })
    },
  })
}
