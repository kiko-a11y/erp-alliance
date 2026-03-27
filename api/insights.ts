import type { VercelRequest, VercelResponse } from '@vercel/node'

const SYSTEM_PROMPT = `Voce e o analista financeiro do ERP naSala, um sistema de gestao para producao de eventos em BH e SP.

Voce recebe dados financeiros e operacionais da empresa e deve gerar de 3 a 5 insights acionaveis.

REGRAS:
- Responda SOMENTE com JSON valido, sem markdown, sem explicacoes
- Formato: { "insights": [{ "tipo": "positivo"|"atencao"|"alerta", "titulo": "string curto", "descricao": "string explicativa" }] }
- "positivo" = algo bom (margem alta, receita crescendo, pagamentos em dia)
- "atencao" = algo que merece acompanhamento (margem caindo, fluxo apertado)
- "alerta" = algo urgente (inadimplencia alta, projeto com prejuizo, caixa negativo)
- Use linguagem profissional mas acessivel, em PT-BR
- Valores monetarios em formato brasileiro (R$ 1.234,56)
- Seja especifico: cite nomes de projetos, fornecedores, clientes quando disponivel
- Foque em tendencias e comparacoes (mes atual vs anterior, orcado vs realizado)
- Maximo 5 insights, minimo 3
- Priorize alertas e acoes necessarias
- Se nao houver dados suficientes, gere insights sobre o que verificar`

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    return res.status(500).json({ error: 'API key not configured' })
  }

  const { dados } = req.body

  if (!dados) {
    return res.status(400).json({ error: 'Dados financeiros required' })
  }

  try {
    const userMessage = `Analise os seguintes dados financeiros do ERP e gere insights:

${JSON.stringify(dados, null, 2)}

Gere de 3 a 5 insights acionaveis em JSON.`

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1024,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: userMessage }],
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('Anthropic API error:', response.status, errorText)
      return res.status(response.status).json({ error: `Erro na API (${response.status})` })
    }

    const data = await response.json()
    const text = data.content?.[0]?.text || '{}'

    // Parse JSON from response (Claude might wrap in markdown)
    let parsed
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/)
      parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : { insights: [] }
    } catch {
      console.error('Failed to parse insights JSON:', text)
      parsed = { insights: [{ tipo: 'atencao', titulo: 'Erro ao processar', descricao: 'Nao foi possivel gerar insights neste momento.' }] }
    }

    return res.status(200).json(parsed)
  } catch (err) {
    console.error('Insights error:', err)
    return res.status(500).json({ error: 'Erro interno ao gerar insights' })
  }
}
