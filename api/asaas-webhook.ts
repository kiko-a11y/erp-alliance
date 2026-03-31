import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!  // chave service_role (não anon) para bypass RLS
)

// Mapa de status Asaas → status interno
const STATUS_MAP: Record<string, string> = {
  PENDING: 'pendente',
  RECEIVED: 'pago',
  CONFIRMED: 'pago',
  OVERDUE: 'vencido',
  REFUNDED: 'cancelado',
  RECEIVED_IN_CASH: 'pago',
  CANCELED: 'cancelado',
  DUNNING_REQUESTED: 'vencido',
  DUNNING_RECEIVED: 'pago',
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end()

  // Valida token de autenticação do webhook
  const tokenRecebido = req.headers['asaas-access-token'] ?? req.headers['authorization']
  const tokenEsperado = process.env.ASAAS_WEBHOOK_TOKEN
  if (tokenEsperado && tokenRecebido !== tokenEsperado) {
    console.warn('[Webhook] Token inválido:', tokenRecebido)
    return res.status(401).json({ error: 'Unauthorized' })
  }

  try {
    const event = req.body
    const { event: eventType, payment } = event

    console.log('[Asaas Webhook]', eventType, payment?.id)

    // Só processa eventos de pagamento confirmado/recebido
    if (!['PAYMENT_RECEIVED', 'PAYMENT_CONFIRMED', 'PAYMENT_OVERDUE', 'PAYMENT_CANCELED'].includes(eventType)) {
      return res.status(200).json({ ok: true, ignored: true })
    }

    if (!payment?.externalReference) {
      return res.status(200).json({ ok: true, noRef: true })
    }

    const parcelaId = payment.externalReference
    const novoStatus = STATUS_MAP[payment.status] ?? 'pendente'

    const updateData: Record<string, unknown> = {
      asaas_status: payment.status,
      status: novoStatus,
    }

    if (['RECEIVED', 'CONFIRMED', 'RECEIVED_IN_CASH', 'DUNNING_RECEIVED'].includes(payment.status)) {
      updateData.data_pagamento = payment.paymentDate ?? payment.clientPaymentDate ?? new Date().toISOString().split('T')[0]
      updateData.valor_pago = Math.round((payment.value ?? 0) * 100)
    }

    const { error } = await supabase
      .from('aluno_parcelas')
      .update(updateData)
      .eq('id', parcelaId)

    if (error) {
      console.error('[Webhook] Erro ao atualizar parcela:', error)
      return res.status(500).json({ error: error.message })
    }

    return res.status(200).json({ ok: true, parcelaId, status: novoStatus })
  } catch (err: any) {
    console.error('[Webhook Error]', err)
    return res.status(500).json({ error: err.message })
  }
}
