import type { VercelRequest, VercelResponse } from '@vercel/node'

const ASAAS_BASE = process.env.ASAAS_ENVIRONMENT === 'production'
  ? 'https://api.asaas.com/v3'
  : 'https://sandbox.asaas.com/api/v3'

const ASAAS_KEY = process.env.ASAAS_API_KEY ?? ''

async function asaasRequest(method: string, path: string, body?: unknown) {
  const res = await fetch(`${ASAAS_BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'access_token': ASAAS_KEY,
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data?.errors?.[0]?.description ?? `Asaas error ${res.status}`)
  }
  return data
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { action, payload } = req.body ?? {}

  try {
    switch (action) {

      // ─── Criar ou buscar cliente no Asaas ───
      case 'create_customer': {
        const { nome, cpf, email, telefone, endereco, cidade, estado, cep } = payload
        // Tenta buscar por CPF primeiro para evitar duplicatas
        if (cpf) {
          const existing = await asaasRequest('GET', `/customers?cpfCnpj=${cpf.replace(/\D/g, '')}`)
          if (existing?.data?.length > 0) {
            return res.json({ customerId: existing.data[0].id })
          }
        }
        const customer = await asaasRequest('POST', '/customers', {
          name: nome,
          cpfCnpj: cpf?.replace(/\D/g, '') || undefined,
          email: email || undefined,
          phone: telefone?.replace(/\D/g, '') || undefined,
          address: endereco || undefined,
          addressNumber: undefined,
          city: cidade || undefined,
          state: estado || undefined,
          postalCode: cep?.replace(/\D/g, '') || undefined,
        })
        return res.json({ customerId: customer.id })
      }

      // ─── Emitir boleto/PIX para uma parcela ───
      case 'create_charge': {
        const {
          customerId, valor, dataVencimento, descricao,
          alunoNome, parcelaId,
        } = payload

        if (!customerId) throw new Error('customerId é obrigatório')

        const charge = await asaasRequest('POST', '/payments', {
          customer: customerId,
          billingType: 'BOLETO',  // BOLETO gera boleto + PIX automaticamente
          value: valor / 100,     // Asaas usa reais, não centavos
          dueDate: dataVencimento,
          description: descricao ?? `Alliance Formaturas — ${alunoNome}`,
          externalReference: parcelaId,
          fine: { value: 2 },          // Multa 2% após vencimento
          interest: { value: 1 },      // Juros 1% ao mês
          postalService: false,
        })

        return res.json({
          chargeId: charge.id,
          boletoUrl: charge.bankSlipUrl,
          nossoNumero: charge.nossoNumero,
          status: charge.status,
        })
      }

      // ─── Consultar status de uma cobrança ───
      case 'get_charge': {
        const { chargeId } = payload
        const charge = await asaasRequest('GET', `/payments/${chargeId}`)
        return res.json({
          status: charge.status,
          value: Math.round(charge.value * 100),
          netValue: Math.round((charge.netValue ?? charge.value) * 100),
          paymentDate: charge.paymentDate,
          clientPaymentDate: charge.clientPaymentDate,
          boletoUrl: charge.bankSlipUrl,
          pixQrCode: charge.pixQrCodeUrl,
        })
      }

      // ─── Gerar link do boleto / QR Pix ───
      case 'get_charge_links': {
        const { chargeId } = payload
        const [charge, pix] = await Promise.all([
          asaasRequest('GET', `/payments/${chargeId}`),
          asaasRequest('GET', `/payments/${chargeId}/pixQrCode`).catch(() => null),
        ])
        return res.json({
          boletoUrl: charge.bankSlipUrl,
          boletoBarcode: charge.nossoNumero,
          pixQrCode: pix?.encodedImage ?? null,
          pixPayload: pix?.payload ?? null,
          status: charge.status,
        })
      }

      // ─── Cancelar cobrança ───
      case 'cancel_charge': {
        const { chargeId } = payload
        await asaasRequest('DELETE', `/payments/${chargeId}`)
        return res.json({ success: true })
      }

      // ─── Listar cobranças de um cliente ───
      case 'list_charges': {
        const { customerId, status } = payload
        const params = new URLSearchParams({ customer: customerId })
        if (status) params.append('status', status)
        const data = await asaasRequest('GET', `/payments?${params}`)
        return res.json(data)
      }

      default:
        return res.status(400).json({ error: `Ação desconhecida: ${action}` })
    }
  } catch (err: any) {
    console.error('[Asaas API Error]', err)
    return res.status(500).json({ error: err?.message ?? 'Erro interno' })
  }
}
