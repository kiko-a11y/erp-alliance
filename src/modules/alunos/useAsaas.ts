import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import toast from 'react-hot-toast'

async function asaasCall(action: string, payload: Record<string, unknown>) {
  const res = await fetch('/api/asaas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, payload }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data?.error ?? 'Erro na API Asaas')
  return data
}

// ─── Criar cliente no Asaas e salvar o ID no aluno ───
export function useCreateAsaasCustomer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (aluno: {
      id: string; nome: string; cpf?: string; email?: string
      telefone?: string; endereco?: string; cidade?: string
      estado?: string; cep?: string
      responsavel_nome?: string; responsavel_cpf?: string
      responsavel_email?: string; responsavel_telefone?: string
    }) => {
      // Usa dados do responsável se disponível (é quem paga)
      const nome = aluno.responsavel_nome || aluno.nome
      const cpf = aluno.responsavel_cpf || aluno.cpf
      const email = aluno.responsavel_email || aluno.email
      const telefone = aluno.responsavel_telefone || aluno.telefone

      const { customerId } = await asaasCall('create_customer', {
        nome, cpf, email, telefone,
        endereco: aluno.endereco,
        cidade: aluno.cidade,
        estado: aluno.estado,
        cep: aluno.cep,
      })

      // Salva asaas_customer_id no aluno
      await (supabase as any)
        .from('alunos')
        .update({ asaas_customer_id: customerId })
        .eq('id', aluno.id)

      return customerId as string
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['alunos'] })
    },
    onError: (err: Error) => toast.error(`Erro Asaas: ${err.message}`),
  })
}

// ─── Emitir boleto para uma parcela ───
export function useEmitirBoleto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      parcelaId, customerId, valor, dataVencimento, descricao, alunoNome,
    }: {
      parcelaId: string; customerId: string; valor: number
      dataVencimento: string; descricao?: string; alunoNome: string
    }) => {
      const result = await asaasCall('create_charge', {
        customerId, valor, dataVencimento,
        descricao: descricao ?? alunoNome,
        alunoNome, parcelaId,
      })

      // Salva os dados do boleto na parcela
      await (supabase as any)
        .from('aluno_parcelas')
        .update({
          asaas_charge_id: result.chargeId,
          asaas_boleto_url: result.boletoUrl,
          asaas_status: result.status,
        })
        .eq('id', parcelaId)

      return result
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['alunos'] })
      toast.success('Boleto emitido!')
    },
    onError: (err: Error) => toast.error(`Erro ao emitir boleto: ${err.message}`),
  })
}

// ─── Emitir boletos para TODAS as parcelas pendentes de um aluno ───
export function useEmitirTodosBoletos() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      customerId, alunoNome, parcelas,
    }: {
      alunoId: string; customerId: string; alunoNome: string
      parcelas: { id: string; valor: number; data_vencimento: string; descricao?: string; asaas_charge_id?: string }[]
    }) => {
      const pendentes = parcelas.filter(p => !p.asaas_charge_id)
      if (pendentes.length === 0) {
        toast('Todos os boletos já foram emitidos')
        return 0
      }

      let emitidos = 0
      for (const parcela of pendentes) {
        try {
          const result = await asaasCall('create_charge', {
            customerId, valor: parcela.valor,
            dataVencimento: parcela.data_vencimento,
            descricao: parcela.descricao ?? alunoNome,
            alunoNome, parcelaId: parcela.id,
          })
          await (supabase as any)
            .from('aluno_parcelas')
            .update({
              asaas_charge_id: result.chargeId,
              asaas_boleto_url: result.boletoUrl,
              asaas_status: result.status,
            })
            .eq('id', parcela.id)
          emitidos++
        } catch (err) {
          console.error(`Erro na parcela ${parcela.id}:`, err)
        }
      }
      return emitidos
    },
    onSuccess: (emitidos) => {
      qc.invalidateQueries({ queryKey: ['alunos'] })
      if (emitidos) toast.success(`${emitidos} boleto${emitidos !== 1 ? 's' : ''} emitido${emitidos !== 1 ? 's' : ''}!`)
    },
    onError: (err: Error) => toast.error(`Erro: ${err.message}`),
  })
}

// ─── Buscar links do boleto (boleto URL + PIX QR code) ───
export function useChargeLinks(chargeId?: string | null) {
  return useQuery({
    queryKey: ['asaas-charge', chargeId],
    enabled: !!chargeId,
    queryFn: () => asaasCall('get_charge_links', { chargeId }),
    staleTime: 5 * 60_000, // 5 min
  })
}

// ─── Cancelar boleto ───
export function useCancelCharge() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ chargeId, parcelaId }: { chargeId: string; parcelaId: string }) => {
      await asaasCall('cancel_charge', { chargeId })
      await (supabase as any)
        .from('aluno_parcelas')
        .update({ asaas_charge_id: null, asaas_boleto_url: null, asaas_status: null, status: 'cancelado' })
        .eq('id', parcelaId)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['alunos'] })
      toast.success('Boleto cancelado')
    },
    onError: (err: Error) => toast.error(`Erro: ${err.message}`),
  })
}
