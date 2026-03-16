// ============================================================
// Edge Function: qive-sync
// Sincroniza NFs da API Qive (ex-Arquivei) com o ERP naSala
//
// Modos de chamada:
//   POST /qive-sync          → sync completo (NF-e + NFS-e)
//   POST /qive-sync?tipo=nfe → sync só NF-e
//   POST /qive-sync?tipo=nfse → sync só NFS-e
//
// Headers obrigatórios:
//   Authorization: Bearer <supabase_jwt>
//
// Pode ser chamado:
//   1. Manualmente pelo frontend (botão "Sincronizar")
//   2. Via pg_cron / Supabase CRON (a cada 6h)
//   3. Via webhook externo
// ============================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// ---------- Types ----------

interface QiveNFe {
  id: string
  accessKey: string
  value: number // valor em reais (decimal)
  emissionDate: string
  number: string
  series: string
  issuerName: string
  issuerFederalTaxNumber: string // CNPJ emitente
  receiverFederalTaxNumber: string // CNPJ destinatário
  xml: string // XML base64 ou URL
  cursor: string
  // Campos extras que vêm da Qive
  status?: string
  cancelDate?: string
}

interface QiveNFSe {
  id: string
  number: string
  verificationCode: string
  value: number
  issDate: string
  serviceDescription: string
  issuerName: string
  issuerFederalTaxNumber: string
  issuerCityName: string
  issuerStateAbbreviation: string
  issRate: number // alíquota ISS (ex: 5.00)
  issValue: number
  issWithheld: boolean
  receiverFederalTaxNumber: string
  xml: string
  cursor: string
}

interface QiveResponse<T> {
  data: T[]
  cursor: string
  hasMore: boolean
}

interface SyncResult {
  nfs_found: number
  nfs_imported: number
  nfs_duplicated: number
  nfs_errors: number
  errors: string[]
  new_cursor: string
}

// ---------- Constants ----------

// Base URL vem do config (sandbox ou produção)
// Sandbox: https://sandbox-api.arquivei.com.br
// Produção: https://api.arquivei.com.br
const BATCH_SIZE = 50 // máximo da Qive por request

// ---------- Helpers ----------

function cnpjClean(cnpj: string): string {
  return (cnpj || '').replace(/\D/g, '')
}

function reaisParaCentavos(valor: number): number {
  return Math.round(valor * 100)
}

function extrairCompetencia(dataEmissao: string): string {
  // dataEmissao pode ser ISO ou YYYY-MM-DD
  const d = new Date(dataEmissao)
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  return `${d.getFullYear()}-${mm}`
}

// ---------- Qive API Client ----------

async function qiveFetch<T>(
  endpoint: string,
  apiId: string,
  apiKey: string,
  baseUrl: string,
  params: Record<string, string> = {}
): Promise<QiveResponse<T>> {
  const url = new URL(`${baseUrl}${endpoint}`)
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v))

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      'x-api-id': apiId,
      'x-api-key': apiKey,
      'Content-Type': 'application/json',
    },
  })

  if (!response.ok) {
    const body = await response.text()
    throw new Error(`Qive API error ${response.status}: ${body}`)
  }

  const json = await response.json()

  return {
    data: json.data || [],
    cursor: json.cursor || json.data?.[json.data.length - 1]?.cursor || '0',
    hasMore: (json.data || []).length === BATCH_SIZE,
  }
}

// ---------- Sync NF-e ----------

async function syncNFe(
  supabaseAdmin: ReturnType<typeof createClient>,
  apiId: string,
  apiKey: string,
  baseUrl: string,
  startCursor: string,
  cnpjEmpresa: string
): Promise<SyncResult> {
  const result: SyncResult = {
    nfs_found: 0,
    nfs_imported: 0,
    nfs_duplicated: 0,
    nfs_errors: 0,
    errors: [],
    new_cursor: startCursor,
  }

  let cursor = startCursor
  let hasMore = true
  let pageCount = 0
  const MAX_PAGES = 20 // segurança: máximo 1000 NFs por sync

  while (hasMore && pageCount < MAX_PAGES) {
    pageCount++

    const response = await qiveFetch<QiveNFe>(
      '/v1/nfe/received',
      apiId,
      apiKey,
      baseUrl,
      { cursor, limit: String(BATCH_SIZE) }
    )

    if (response.data.length === 0) break

    result.nfs_found += response.data.length

    // Filtrar só NFs destinadas ao CNPJ da empresa
    const nfsValidas = response.data.filter(
      (nf) => cnpjClean(nf.receiverFederalTaxNumber) === cnpjClean(cnpjEmpresa)
    )

    for (const nf of nfsValidas) {
      try {
        // Verificar duplicata por qive_id
        const { data: existing } = await supabaseAdmin
          .from('notas_fiscais')
          .select('id')
          .eq('qive_id', nf.id)
          .maybeSingle()

        if (existing) {
          result.nfs_duplicated++
          continue
        }

        // Também verificar por chave_acesso
        if (nf.accessKey) {
          const { data: existingChave } = await supabaseAdmin
            .from('notas_fiscais')
            .select('id')
            .eq('chave_acesso', nf.accessKey)
            .maybeSingle()

          if (existingChave) {
            result.nfs_duplicated++
            continue
          }
        }

        // Inserir NF
        const { error: insertError } = await supabaseAdmin
          .from('notas_fiscais')
          .insert({
            chave_acesso: nf.accessKey || null,
            numero_nf: nf.number || null,
            serie: nf.series || '1',
            emitente_cnpj: cnpjClean(nf.issuerFederalTaxNumber),
            emitente_razao: nf.issuerName,
            destinatario_cnpj: cnpjClean(nf.receiverFederalTaxNumber),
            valor: reaisParaCentavos(nf.value),
            data_emissao: nf.emissionDate?.split('T')[0] || null,
            competencia: nf.emissionDate
              ? extrairCompetencia(nf.emissionDate)
              : null,
            status: 'pendente',
            tipo_nf: 'produto', // NF-e = produto (default)
            origem: 'qive',
            qive_id: nf.id,
            qive_cursor: nf.cursor,
          })

        if (insertError) {
          result.nfs_errors++
          result.errors.push(`NF-e ${nf.number}: ${insertError.message}`)
        } else {
          result.nfs_imported++
        }
      } catch (err) {
        result.nfs_errors++
        result.errors.push(
          `NF-e ${nf.number}: ${err instanceof Error ? err.message : String(err)}`
        )
      }
    }

    cursor = response.cursor
    hasMore = response.hasMore
  }

  result.new_cursor = cursor
  return result
}

// ---------- Sync NFS-e ----------

async function syncNFSe(
  supabaseAdmin: ReturnType<typeof createClient>,
  apiId: string,
  apiKey: string,
  baseUrl: string,
  startCursor: string,
  cnpjEmpresa: string
): Promise<SyncResult> {
  const result: SyncResult = {
    nfs_found: 0,
    nfs_imported: 0,
    nfs_duplicated: 0,
    nfs_errors: 0,
    errors: [],
    new_cursor: startCursor,
  }

  let cursor = startCursor
  let hasMore = true
  let pageCount = 0
  const MAX_PAGES = 20

  while (hasMore && pageCount < MAX_PAGES) {
    pageCount++

    const response = await qiveFetch<QiveNFSe>(
      '/v1/nfse/received',
      apiId,
      apiKey,
      baseUrl,
      { cursor, limit: String(BATCH_SIZE) }
    )

    if (response.data.length === 0) break

    result.nfs_found += response.data.length

    const nfsValidas = response.data.filter(
      (nf) => cnpjClean(nf.receiverFederalTaxNumber) === cnpjClean(cnpjEmpresa)
    )

    for (const nf of nfsValidas) {
      try {
        // Verificar duplicata por qive_id
        const { data: existing } = await supabaseAdmin
          .from('notas_fiscais')
          .select('id')
          .eq('qive_id', nf.id)
          .maybeSingle()

        if (existing) {
          result.nfs_duplicated++
          continue
        }

        // Calcular ISS
        const issAliquota = nf.issRate || 0
        const issValor = reaisParaCentavos(nf.issValue || 0)
        const valorTotal = reaisParaCentavos(nf.value)
        const valorLiquido = nf.issWithheld
          ? valorTotal - issValor
          : valorTotal

        // Inserir NFS-e
        const { error: insertError } = await supabaseAdmin
          .from('notas_fiscais')
          .insert({
            numero_nf: nf.number || null,
            emitente_cnpj: cnpjClean(nf.issuerFederalTaxNumber),
            emitente_razao: nf.issuerName,
            destinatario_cnpj: cnpjClean(cnpjEmpresa),
            valor: valorTotal,
            valor_liquido: valorLiquido,
            data_emissao: nf.issDate?.split('T')[0] || null,
            competencia: nf.issDate
              ? extrairCompetencia(nf.issDate)
              : null,
            status: 'pendente',
            tipo_nf: 'servico',
            origem: 'qive',
            qive_id: nf.id,
            qive_cursor: nf.cursor,
            // Campos ISS
            iss_aliquota: issAliquota,
            iss_valor: issValor,
            iss_retido: nf.issWithheld || false,
            // Localização
            municipio_emitente: nf.issuerCityName || null,
            uf_emitente: nf.issuerStateAbbreviation || null,
            // Descrição do serviço
            descricao_servico: nf.serviceDescription || null,
          })

        if (insertError) {
          result.nfs_errors++
          result.errors.push(`NFS-e ${nf.number}: ${insertError.message}`)
        } else {
          result.nfs_imported++
        }
      } catch (err) {
        result.nfs_errors++
        result.errors.push(
          `NFS-e ${nf.number}: ${err instanceof Error ? err.message : String(err)}`
        )
      }
    }

    cursor = response.cursor
    hasMore = response.hasMore
  }

  result.new_cursor = cursor
  return result
}

// ---------- Main Handler ----------

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  })
}

Deno.serve(async (req) => {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  try {
    // Auth: verificar JWT do Supabase
    const authHeader = req.headers.get('authorization')
    if (!authHeader) {
      return jsonResponse({ error: 'Missing authorization header' }, 401)
    }

    // Criar Supabase client admin (service role) para bypassar RLS
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    // Criar client do usuário para verificar auth
    const supabaseUser = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      {
        global: { headers: { Authorization: authHeader } },
      }
    )

    // Verificar se o usuário está autenticado
    const {
      data: { user },
      error: authError,
    } = await supabaseUser.auth.getUser()

    if (authError || !user) {
      return jsonResponse({ error: 'Unauthorized' }, 401)
    }

    // Buscar configuração Qive
    const { data: config, error: configError } = await supabaseAdmin
      .from('qive_config')
      .select('*')
      .limit(1)
      .maybeSingle()

    if (configError || !config) {
      return jsonResponse(
        { error: 'Qive não configurada. Cadastre as credenciais da API primeiro.' },
        400
      )
    }

    if (!config.sync_enabled) {
      return jsonResponse({ error: 'Sincronização Qive está desabilitada.' }, 400)
    }

    // Determinar tipo de sync
    const url = new URL(req.url)
    const tipo = url.searchParams.get('tipo') || 'all' // 'nfe', 'nfse', 'all'

    // Criar log de sync
    const { data: syncLog } = await supabaseAdmin
      .from('qive_sync_logs')
      .insert({
        tipo,
        triggered_by: user.id,
        status: 'running',
      })
      .select('id')
      .single()

    const logId = syncLog?.id

    // Executar sync
    let resultNFe: SyncResult | null = null
    let resultNFSe: SyncResult | null = null

    const baseUrl = config.base_url || 'https://sandbox-api.arquivei.com.br'

    if (tipo === 'nfe' || tipo === 'all') {
      resultNFe = await syncNFe(
        supabaseAdmin,
        config.api_id,
        config.api_secret,
        baseUrl,
        config.cursor_nfe || '0',
        config.cnpj_empresa
      )
    }

    if (tipo === 'nfse' || tipo === 'all') {
      resultNFSe = await syncNFSe(
        supabaseAdmin,
        config.api_id,
        config.api_secret,
        baseUrl,
        config.cursor_nfse || '0',
        config.cnpj_empresa
      )
    }

    // Consolidar resultados
    const totalFound =
      (resultNFe?.nfs_found || 0) + (resultNFSe?.nfs_found || 0)
    const totalImported =
      (resultNFe?.nfs_imported || 0) + (resultNFSe?.nfs_imported || 0)
    const totalDuplicated =
      (resultNFe?.nfs_duplicated || 0) + (resultNFSe?.nfs_duplicated || 0)
    const totalErrors =
      (resultNFe?.nfs_errors || 0) + (resultNFSe?.nfs_errors || 0)
    const allErrors = [
      ...(resultNFe?.errors || []),
      ...(resultNFSe?.errors || []),
    ]

    // Atualizar cursors na config
    const cursorUpdates: Record<string, unknown> = {
      last_sync_at: new Date().toISOString(),
      last_sync_status: totalErrors > 0 ? 'error' : 'success',
      last_sync_error: allErrors.length > 0 ? allErrors[0] : null,
      last_sync_nfs_found: totalFound,
      last_sync_nfs_imported: totalImported,
    }

    if (resultNFe) cursorUpdates.cursor_nfe = resultNFe.new_cursor
    if (resultNFSe) cursorUpdates.cursor_nfse = resultNFSe.new_cursor

    await supabaseAdmin
      .from('qive_config')
      .update(cursorUpdates)
      .eq('id', config.id)

    // Atualizar log
    if (logId) {
      await supabaseAdmin
        .from('qive_sync_logs')
        .update({
          finished_at: new Date().toISOString(),
          status: totalErrors > 0 ? 'error' : 'success',
          nfs_found: totalFound,
          nfs_imported: totalImported,
          nfs_duplicated: totalDuplicated,
          nfs_errors: totalErrors,
          error_message: allErrors.length > 0 ? allErrors.join('; ') : null,
          details: JSON.stringify({
            nfe: resultNFe || null,
            nfse: resultNFSe || null,
          }),
        })
        .eq('id', logId)
    }

    // Resposta
    return jsonResponse({
      success: true,
      sync_id: logId,
      nfs_found: totalFound,
      nfs_imported: totalImported,
      nfs_duplicated: totalDuplicated,
      nfs_errors: totalErrors,
      errors: allErrors.slice(0, 10), // limitar erros na resposta
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return jsonResponse({ error: message }, 500)
  }
})
