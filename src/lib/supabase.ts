import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Variáveis de ambiente do Supabase não configuradas. Verifique VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env')
}

// Timeout global para todas as requisições HTTP ao Supabase.
// Garante que mutations nunca fiquem em isPending para sempre em caso de falha de rede.
const REQUEST_TIMEOUT_MS = 30_000

function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  init?.signal?.addEventListener('abort', () => controller.abort())
  return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer))
}

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storageKey: 'erp-nasala-auth',
    // Substitui navigator.locks por execucao direta — evita locks corrompidos em reloads
    lock: (_name: string, _acquireTimeout: number, fn: () => Promise<unknown>) => fn(),
  } as Record<string, unknown>,
  global: {
    fetch: fetchWithTimeout,
  },
})
