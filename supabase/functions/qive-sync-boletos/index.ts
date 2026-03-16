// ============================================================
// Edge Function: qive-sync-boletos
// Sincroniza Boletos DDA da API Qive com o ERP naSala
//
// POST /qive-sync-boletos
//
// Headers obrigatórios:
//   Authorization: Bearer <supabase_jwt>
// ============================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// ---------- Types ----------

interface QiveBoleto {
  id: string
  barcode: string              // código de barras
  digitableLine?: string       // linha digitável
  value: number                // valor em reais
  issueDate: string            // data emissão
  dueDate: string              // data vencimento
  status: string               // 'open', 'paid', 'canceled', 'overdue'
  discount: number             // desconto
  interest: number             // mora/multa
  totalValue: number           // valor total a pagar
  issuerName: string           // beneficiário razão
  issuerFederalTaxNumber: string // CNPJ beneficiário
  issuerTradeName?: string     // nome fantasia
  receiverFederalTaxNumber: string // CNPJ pagador
  cursor: string
}

interface QiveResponse {
  data: QiveBoleto[]
  cursor: string
  hasMore: boolean
}

interface SyncResult {
  boletos_found: number
  boletos_imported: number
  boletos_duplicated: number
  boletos_updated: number
  boletos_errors: number
  errors: string[]
  new_cursor: string
}

// ---------- Constants ----------

const BATCH_SIZE = 50

// ---------- Helpers ----------

function cnpjClean(cnpj: string): string {
  return (cnpj || '').replace(/\D/g, '')
}

function reaisParaCentavos(valor: number): number {
  return Math.round((valor || 0) * 100)
}

function mapStatus(qiveStatus: string): string {
  const map: Record<string, string> = {
    open: 'aberto',
    paid: 'pago',
    canceled: 'cancelado',
    overdue: 'vencido',
  }
  return map[qiveStatus?.toLowerCase()] || 'aberto'
}

// ---------- Qive API Client ----------

async function qiveFetchBoletos(
  apiId: string,
  apiKey: string,
  baseUrl: string,
  cursor: string
): Promise<QiveResponse> {
  const url = new URL(`${baseUrl}/v1/bank-billet`)
  url.searchParams.set('cursor', cursor)
  url.searchParams.set('limit', String(BATCH_SIZE))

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

// ---------- Sync Boletos ----------

async function syncBoletos(
  supabaseAdmin: ReturnType<typeof createClient>,
  apiId: string,
  apiKey: string,
  baseUrl: string,
  startCursor: string,
  cnpjEmpresa: string
): Promise<SyncResult> {
  const result: SyncResult = {
    boletos_found: 0,
    boletos_imported: 0,
    boletos_duplicated: 0,
    boletos_updated: 0,
    boletos_errors: 0,
    errors: [],
    new_cursor: startCursor,
  }

  let cursor = startCursor
  let hasMore = true
  let pageCount = 0
  const MAX_PAGES = 20

  while (hasMore && pageCount < MAX_PAGES) {
    pageCount++

    const response = await qiveFetchBoletos(apiId, apiKey, baseUrl, cursor)

    if (response.data.length === 0) break

    result.boletos_found += response.data.length

    // Filtrar só boletos do CNPJ da empresa
    const boletosValidos = response.data.filter(
      (b) => cnpjClean(b.receiverFederalTaxNumber) === cnpjClean(cnpjEmpresa)
    )

    for (const boleto of boletosValidos) {
      try {
        // Verificar duplicata por qive_id
        const { data: existing } = await supabaseAdmin
          .from('boletos_dda')
          .select('id, status')
          .eq('qive_id', boleto.id)
          .maybeSingle()

        if (existing) {
          // Se já existe, atualizar status se mudou
          const novoStatus = mapStatus(boleto.status)
          if (existing.status !== novoStatus) {
            await supabaseAdmin
              .from('boletos_dda')
              .update({
                status: novoStatus,
                valor_mora_multa: reaisParaCentavos(boleto.interest),
                valor_desconto: reaisParaCentavos(boleto.discount),
                valor_total: reaisParaCentavos(boleto.totalValue || boleto.value),
              })
              .eq('id', existing.id)
            result.boletos_updated++
          } else {
            result.boletos_duplicated++
          }
          continue
        }

        // Tentar associar a um fornecedor pelo CNPJ
        const cnpjBeneficiario = cnpjClean(boleto.issuerFederalTaxNumber)
        let fornecedorId = null
        if (cnpjBeneficiario) {
          const { data: fornecedor } = await supabaseAdmin
            .from('fornecedores')
            .select('id')
            .eq('cnpj', cnpjBeneficiario)
            .maybeSingle()
          if (fornecedor) {
            fornecedorId = fornecedor.id
          }
        }

        // Calcular valor total
        const valorDoc = reaisParaCentavos(boleto.value)
        const valorDesconto = reaisParaCentavos(boleto.discount)
        const valorMora = reaisParaCentavos(boleto.interest)
        const valorTotal = boleto.totalValue
          ? reaisParaCentavos(boleto.totalValue)
          : valorDoc - valorDesconto + valorMora

        // Inserir boleto
        const { error: insertError } = await supabaseAdmin
          .from('boletos_dda')
          .insert({
            numero_boleto: boleto.barcode || null,
            linha_digitavel: boleto.digitableLine || null,
            beneficiario_cnpj: cnpjBeneficiario,
            beneficiario_razao: boleto.issuerName || null,
            beneficiario_fantasia: boleto.issuerTradeName || null,
            pagador_cnpj: cnpjClean(boleto.receiverFederalTaxNumber),
            valor_documento: valorDoc,
            valor_desconto: valorDesconto,
            valor_mora_multa: valorMora,
            valor_total: valorTotal,
            data_emissao: boleto.issueDate?.split('T')[0] || null,
            data_vencimento: boleto.dueDate?.split('T')[0],
            status: mapStatus(boleto.status),
            fornecedor_id: fornecedorId,
            qive_id: boleto.id,
            origem: 'qive',
          })

        if (insertError) {
          result.boletos_errors++
          result.errors.push(`Boleto ${boleto.barcode}: ${insertError.message}`)
        } else {
          result.boletos_imported++
        }
      } catch (err) {
        result.boletos_errors++
        result.errors.push(
          `Boleto ${boleto.barcode}: ${err instanceof Error ? err.message : String(err)}`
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
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  try {
    const authHeader = req.headers.get('authorization')
    if (!authHeader) {
      return jsonResponse({ error: 'Missing authorization header' }, 401)
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    const supabaseUser = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    )

    const { data: { user }, error: authError } = await supabaseUser.auth.getUser()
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

    const baseUrl = config.base_url || 'https://sandbox-api.arquivei.com.br'

    // Criar log
    const { data: syncLog } = await supabaseAdmin
      .from('qive_sync_logs')
      .insert({
        tipo: 'boletos',
        triggered_by: user.id,
        status: 'running',
      })
      .select('id')
      .single()

    const logId = syncLog?.id

    // Executar sync
    const result = await syncBoletos(
      supabaseAdmin,
      config.api_id,
      config.api_secret,
      baseUrl,
      config.cursor_boletos || '0',
      config.cnpj_empresa
    )

    // Atualizar cursor
    await supabaseAdmin
      .from('qive_config')
      .update({
        cursor_boletos: result.new_cursor,
      })
      .eq('id', config.id)

    // Atualizar log
    if (logId) {
      await supabaseAdmin
        .from('qive_sync_logs')
        .update({
          finished_at: new Date().toISOString(),
          status: result.boletos_errors > 0 ? 'error' : 'success',
          nfs_found: result.boletos_found,
          nfs_imported: result.boletos_imported,
          nfs_duplicated: result.boletos_duplicated,
          nfs_errors: result.boletos_errors,
          error_message: result.errors.length > 0 ? result.errors.join('; ') : null,
          details: JSON.stringify(result),
        })
        .eq('id', logId)
    }

    return jsonResponse({
      success: true,
      sync_id: logId,
      boletos_found: result.boletos_found,
      boletos_imported: result.boletos_imported,
      boletos_duplicated: result.boletos_duplicated,
      boletos_updated: result.boletos_updated,
      boletos_errors: result.boletos_errors,
      errors: result.errors.slice(0, 10),
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return jsonResponse({ error: message }, 500)
  }
})
