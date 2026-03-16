import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

serve(async (req) => {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Metodo nao permitido' }, 405)
  }

  try {
    const body = await req.json()

    // Validacoes
    if (!body.razao_social?.trim()) {
      return jsonResponse({ error: 'Razao social e obrigatoria' }, 400)
    }

    const cnpj = body.cnpj?.replace(/\D/g, '') || null
    const cpf = body.cpf?.replace(/\D/g, '') || null

    if (!cnpj && !cpf) {
      return jsonResponse({ error: 'CNPJ ou CPF e obrigatorio' }, 400)
    }

    // Supabase admin client (bypass RLS)
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    const insertData = {
      cnpj,
      cpf,
      razao_social: body.razao_social.trim(),
      nome_fantasia: body.nome_fantasia?.trim() || null,
      tipo_servico: body.tipo_servico?.trim() || null,
      categoria: body.categoria || 'Servicos',
      situacao_cadastral: body.situacao_cadastral || null,
      endereco: body.endereco || {},
      contato: body.contato || {},
      dados_bancarios: body.dados_bancarios || {},
      status_cadastro: 'pendente',
      ativo: false,
    }

    const { data, error } = await supabaseAdmin
      .from('fornecedores')
      .insert(insertData)
      .select('id')
      .single()

    if (error) {
      if (error.code === '23505') {
        return jsonResponse({ error: 'Fornecedor com este CNPJ/CPF ja esta cadastrado' }, 409)
      }
      console.error('Insert error:', error)
      return jsonResponse({ error: 'Erro ao salvar cadastro' }, 500)
    }

    return jsonResponse({ success: true, id: data.id }, 201)
  } catch (err) {
    console.error('Unexpected error:', err)
    return jsonResponse({ error: 'Erro interno ao processar cadastro' }, 500)
  }
})
