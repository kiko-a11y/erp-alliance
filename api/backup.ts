import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createClient } from '@supabase/supabase-js'

// All tables to backup (in dependency order)
const TABLES = [
  'business_units',
  'users',
  'user_business_units',
  'empresas',
  'fornecedores',
  'clientes',
  'projetos',
  'projeto_datas',
  'projeto_membros',
  'projeto_convidados',
  'projeto_grupo_template',
  'projeto_subgrupo_template',
  'projeto_grupos',
  'projeto_subgrupos',
  'projeto_itens_orcamento',
  'projeto_receitas',
  'receita_tipo_template',
  'projeto_socios',
  'projeto_versoes',
  'projeto_arquivos',
  'plano_contas_admin',
  'contas_pagar',
  'aprovacoes',
  'contas_receber',
  'contas_bancarias',
  'notas_fiscais',
  'remessas',
  'remessa_itens',
  'retornos',
  'retorno_itens',
  'extratos_bancarios',
  'extrato_lancamentos',
  'conciliacoes',
  'despesas_recorrentes',
  'geracao_mensal',
  'geracao_mensal_itens',
  'funcionarios',
  'funcionario_ferias',
  'funcionario_rescisoes',
  'folhas_pagamento',
  'folha_itens',
  'folha_contas_pagar',
  'proponentes',
  'projetos_lei',
  'patrocinadores',
  'alocacoes_incentivo',
  'patrocinios_anuais',
  'patrocinio_parcelas',
  'patrocinio_apropriacoes',
  'operacoes',
  'operacao_tarefas',
  'operacao_comentarios',
  'transferencias_bancarias',
  'cartoes_corporativos',
  'cartao_faturas',
  'cartao_lancamentos',
  'produtos',
  'produto_categorias',
  'estoque_movimentacoes',
  'formularios',
  'formulario_campos',
  'formulario_respostas',
  'formulario_resposta_valores',
  'contrato_modelos',
  'contratos',
  'contrato_assinaturas',
  'configuracoes',
  'audit_log',
  'notificacoes',
]

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Only POST with correct secret
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  // Auth: Vercel Cron (Authorization header) or manual (x-backup-secret header or query)
  const cronSecret = process.env.CRON_SECRET
  const backupSecret = process.env.BACKUP_SECRET
  const authHeader = req.headers['authorization'] as string
  const manualSecret = (req.query.secret as string) || (req.headers['x-backup-secret'] as string)

  const isVercelCron = cronSecret && authHeader === `Bearer ${cronSecret}`
  const isManual = backupSecret && manualSecret && manualSecret.trim() === backupSecret.trim()

  if (!isVercelCron && !isManual) {
    return res.status(401).json({ error: 'Unauthorized' })
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({ error: 'Supabase credentials not configured' })
  }

  const supabase = createClient(supabaseUrl, supabaseKey)

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  const backupData: Record<string, { count: number; data: unknown[] }> = {}
  const errors: string[] = []

  for (const table of TABLES) {
    try {
      // Fetch all rows (paginated for large tables)
      let allRows: unknown[] = []
      let from = 0
      const pageSize = 1000
      let hasMore = true

      while (hasMore) {
        const { data, error } = await (supabase as any)
          .from(table)
          .select('*')
          .range(from, from + pageSize - 1)

        if (error) {
          // Table might not exist yet — skip silently
          if (error.code === '42P01' || error.message?.includes('does not exist')) {
            break
          }
          errors.push(`${table}: ${error.message}`)
          break
        }

        if (data && data.length > 0) {
          allRows = allRows.concat(data)
          from += pageSize
          hasMore = data.length === pageSize
        } else {
          hasMore = false
        }
      }

      backupData[table] = { count: allRows.length, data: allRows }
    } catch (err) {
      errors.push(`${table}: ${err instanceof Error ? err.message : 'unknown error'}`)
    }
  }

  // Summary
  const totalRecords = Object.values(backupData).reduce((sum, t) => sum + t.count, 0)
  const tablesBackedUp = Object.keys(backupData).filter(t => backupData[t].count > 0).length

  // Try to save to Supabase Storage
  let storageUrl: string | null = null
  try {
    const fileName = `backup-${timestamp}.json`
    const blob = JSON.stringify({ timestamp, tables: backupData, errors }, null, 0)

    const { error: uploadError } = await supabase.storage
      .from('backups')
      .upload(fileName, blob, {
        contentType: 'application/json',
        upsert: true,
      })

    if (!uploadError) {
      const { data: urlData } = supabase.storage
        .from('backups')
        .getPublicUrl(fileName)
      storageUrl = urlData?.publicUrl || null
    } else {
      errors.push(`Storage upload: ${uploadError.message}`)
    }
  } catch (err) {
    errors.push(`Storage: ${err instanceof Error ? err.message : 'upload failed'}`)
  }

  return res.status(200).json({
    success: true,
    timestamp,
    summary: {
      tablesBackedUp,
      totalRecords,
      errors: errors.length,
    },
    storageUrl,
    errors: errors.length > 0 ? errors : undefined,
  })
}
