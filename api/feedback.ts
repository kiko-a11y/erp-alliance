import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createClient } from '@supabase/supabase-js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL
  const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({ error: 'Supabase not configured' })
  }

  const supabase = createClient(supabaseUrl, supabaseKey)
  const { tipo, descricao, pagina, usuario_nome, usuario_id } = req.body

  if (!tipo || !descricao) {
    return res.status(400).json({ error: 'tipo and descricao required' })
  }

  const { data, error } = await supabase
    .from('ai_feedback')
    .insert({ tipo, descricao, pagina, usuario_nome, usuario_id })
    .select('id')
    .single()

  if (error) {
    console.error('Feedback insert error:', error)
    return res.status(500).json({ error: 'Erro ao salvar feedback' })
  }

  return res.status(200).json({ id: data.id })
}
