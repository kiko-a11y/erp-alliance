import type { VercelRequest, VercelResponse } from '@vercel/node'

interface SignatarioEmail {
  nome: string
  email: string
  token: string
  tipo: string
}

interface RequestBody {
  contrato_numero: string
  contrato_assunto: string
  signatarios: SignatarioEmail[]
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) {
    return res.status(500).json({ error: 'RESEND_API_KEY not configured' })
  }

  const { contrato_numero, contrato_assunto, signatarios } = req.body as RequestBody

  if (!signatarios || signatarios.length === 0) {
    return res.status(400).json({ error: 'Nenhum signatario informado' })
  }

  const baseUrl = req.headers.origin || 'https://www.nasala.app.br'
  const results: { email: string; success: boolean; error?: string }[] = []

  for (const sig of signatarios) {
    if (!sig.email) continue

    const tipoLabel =
      sig.tipo === 'contratante' ? 'Parte Contratante' :
      sig.tipo === 'contratada' ? 'Parte Contratada' : 'Testemunha'

    const signUrl = `${baseUrl}/contratos/assinar/${sig.token}`

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background-color: #1e293b; padding: 24px; border-radius: 8px 8px 0 0; text-align: center;">
          <h1 style="color: white; margin: 0; font-size: 24px;">naSala</h1>
          <p style="color: #94a3b8; margin: 4px 0 0;">Assinatura de Contrato</p>
        </div>

        <div style="background-color: #f8fafc; padding: 24px; border: 1px solid #e2e8f0;">
          <p style="color: #334155; font-size: 16px;">
            Ola <strong>${sig.nome}</strong>,
          </p>

          <p style="color: #475569; font-size: 14px; line-height: 1.6;">
            Voce foi incluido(a) como <strong>${tipoLabel}</strong> no contrato abaixo e precisa assina-lo eletronicamente:
          </p>

          <div style="background-color: white; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 16px 0;">
            <p style="margin: 0 0 4px; color: #64748b; font-size: 12px;">Contrato</p>
            <p style="margin: 0; color: #1e293b; font-size: 16px; font-weight: bold;">${contrato_numero}</p>
            <p style="margin: 8px 0 0; color: #475569; font-size: 14px;">${contrato_assunto}</p>
          </div>

          <div style="text-align: center; margin: 24px 0;">
            <a href="${signUrl}"
               style="display: inline-block; background-color: #1e293b; color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: bold;">
              Assinar Contrato
            </a>
          </div>

          <p style="color: #94a3b8; font-size: 12px; text-align: center;">
            Ou copie e cole este link no navegador:<br>
            <a href="${signUrl}" style="color: #3b82f6; word-break: break-all;">${signUrl}</a>
          </p>
        </div>

        <div style="padding: 16px; text-align: center; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 8px 8px;">
          <p style="color: #94a3b8; font-size: 11px; margin: 0;">
            Este email foi enviado pelo ERP naSala. Se voce nao reconhece este contrato, ignore esta mensagem.
          </p>
        </div>
      </div>
    `

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'naSala ERP <noreply@nasala.app.br>',
          to: [sig.email],
          subject: `Assine o contrato ${contrato_numero} — ${contrato_assunto}`,
          html,
        }),
      })

      if (!response.ok) {
        const err = await response.json()
        results.push({ email: sig.email, success: false, error: err.message || 'Erro ao enviar' })
      } else {
        results.push({ email: sig.email, success: true })
      }
    } catch (err) {
      results.push({
        email: sig.email,
        success: false,
        error: err instanceof Error ? err.message : 'Erro de rede',
      })
    }
  }

  const sent = results.filter(r => r.success).length
  const failed = results.filter(r => !r.success).length

  return res.status(200).json({
    message: `${sent} email(s) enviado(s)${failed > 0 ? `, ${failed} falha(s)` : ''}`,
    results,
  })
}
