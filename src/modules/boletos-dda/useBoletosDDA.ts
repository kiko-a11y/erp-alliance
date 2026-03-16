import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

const db = supabase as any

// ---------- Types ----------

export interface BoletoDDA {
  id: string
  numero_boleto: string | null
  linha_digitavel: string | null
  beneficiario_cnpj: string
  beneficiario_razao: string | null
  beneficiario_fantasia: string | null
  pagador_cnpj: string
  valor_documento: number
  valor_desconto: number
  valor_mora_multa: number
  valor_total: number
  data_emissao: string | null
  data_vencimento: string
  status: 'aberto' | 'pago' | 'vencido' | 'cancelado'
  conta_pagar_id: string | null
  fornecedor_id: string | null
  qive_id: string | null
  origem: string
  observacoes: string | null
  created_at: string
  updated_at: string
  // Joins
  fornecedor?: { id: string; razao_social: string } | null
  conta_pagar?: { id: string; descricao: string; status: string } | null
}

// ---------- Queries ----------

export function useBoletosDDA(filtros?: {
  status?: string
  busca?: string
  periodo?: 'vencidos' | 'hoje' | 'semana' | 'mes' | 'todos'
}) {
  return useQuery({
    queryKey: ['boletos-dda', filtros],
    queryFn: async () => {
      let query = db
        .from('boletos_dda')
        .select(`
          *,
          fornecedor:fornecedores(id, razao_social),
          conta_pagar:contas_pagar(id, descricao, status)
        `)
        .order('data_vencimento', { ascending: true })

      if (filtros?.status && filtros.status !== 'todos') {
        query = query.eq('status', filtros.status)
      }

      if (filtros?.busca) {
        query = query.or(
          `beneficiario_razao.ilike.%${filtros.busca}%,beneficiario_cnpj.ilike.%${filtros.busca}%,numero_boleto.ilike.%${filtros.busca}%`
        )
      }

      if (filtros?.periodo && filtros.periodo !== 'todos') {
        const hoje = new Date().toISOString().split('T')[0]
        if (filtros.periodo === 'vencidos') {
          query = query.lt('data_vencimento', hoje).eq('status', 'aberto')
        } else if (filtros.periodo === 'hoje') {
          query = query.eq('data_vencimento', hoje)
        } else if (filtros.periodo === 'semana') {
          const semana = new Date()
          semana.setDate(semana.getDate() + 7)
          query = query.gte('data_vencimento', hoje).lte('data_vencimento', semana.toISOString().split('T')[0])
        } else if (filtros.periodo === 'mes') {
          const mes = new Date()
          mes.setMonth(mes.getMonth() + 1)
          query = query.gte('data_vencimento', hoje).lte('data_vencimento', mes.toISOString().split('T')[0])
        }
      }

      const { data, error } = await query
      if (error) throw error
      return (data || []) as BoletoDDA[]
    },
  })
}

export function useBoletoDDA(id: string | undefined) {
  return useQuery({
    queryKey: ['boleto-dda', id],
    queryFn: async () => {
      if (!id) return null
      const { data, error } = await db
        .from('boletos_dda')
        .select(`
          *,
          fornecedor:fornecedores(id, razao_social),
          conta_pagar:contas_pagar(id, descricao, status)
        `)
        .eq('id', id)
        .single()
      if (error) throw error
      return data as BoletoDDA
    },
    enabled: !!id,
  })
}

// ---------- Resumo / KPIs ----------

export function useBoletosDDAResumo() {
  return useQuery({
    queryKey: ['boletos-dda-resumo'],
    queryFn: async () => {
      const { data, error } = await db
        .from('boletos_dda')
        .select('status, valor_total, data_vencimento')

      if (error) throw error

      const boletos = (data || []) as { status: string; valor_total: number; data_vencimento: string }[]
      const hoje = new Date().toISOString().split('T')[0]

      const totalAberto = boletos
        .filter((b) => b.status === 'aberto')
        .reduce((s, b) => s + (b.valor_total || 0), 0)

      const totalVencido = boletos
        .filter((b) => b.status === 'aberto' && b.data_vencimento < hoje)
        .reduce((s, b) => s + (b.valor_total || 0), 0)

      const qtdVencidos = boletos
        .filter((b) => b.status === 'aberto' && b.data_vencimento < hoje).length

      const totalPago = boletos
        .filter((b) => b.status === 'pago')
        .reduce((s, b) => s + (b.valor_total || 0), 0)

      const qtdTotal = boletos.length
      const qtdAbertos = boletos.filter((b) => b.status === 'aberto').length
      const qtdPagos = boletos.filter((b) => b.status === 'pago').length

      return {
        totalAberto,
        totalVencido,
        totalPago,
        qtdTotal,
        qtdAbertos,
        qtdVencidos,
        qtdPagos,
      }
    },
  })
}

// ---------- Mutations ----------

export function useAtualizarBoleto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...dados }: Partial<BoletoDDA> & { id: string }) => {
      const { error } = await db
        .from('boletos_dda')
        .update(dados)
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['boletos-dda'] })
      qc.invalidateQueries({ queryKey: ['boletos-dda-resumo'] })
    },
  })
}

export function useVincularContaPagar() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ boletoId, contaPagarId }: { boletoId: string; contaPagarId: string | null }) => {
      const { error } = await db
        .from('boletos_dda')
        .update({ conta_pagar_id: contaPagarId })
        .eq('id', boletoId)
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['boletos-dda'] })
    },
  })
}

export function useMarcarBoleto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'pago' | 'cancelado' | 'aberto' }) => {
      const { error } = await db
        .from('boletos_dda')
        .update({ status })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['boletos-dda'] })
      qc.invalidateQueries({ queryKey: ['boletos-dda-resumo'] })
    },
  })
}

// ---------- Sync com Qive ----------

export function useSyncBoletos() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('Não autenticado')

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/qive-sync-boletos`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      )

      if (!response.ok) {
        const body = await response.json().catch(() => ({ error: 'Erro desconhecido' }))
        throw new Error(body.error || `Erro ${response.status}`)
      }

      return response.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['boletos-dda'] })
      qc.invalidateQueries({ queryKey: ['boletos-dda-resumo'] })
    },
  })
}

// ---------- Criar conta a pagar a partir do boleto ----------

export function useCriarContaPagarDoBoleto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (boleto: BoletoDDA) => {
      // Criar conta a pagar
      const { data, error } = await db
        .from('contas_pagar')
        .insert({
          descricao: `Boleto - ${boleto.beneficiario_razao || boleto.beneficiario_cnpj}`,
          fornecedor_id: boleto.fornecedor_id,
          valor: boleto.valor_total,
          data_vencimento: boleto.data_vencimento,
          status: 'pendente',
          observacoes: `Boleto DDA importado automaticamente. Nº: ${boleto.numero_boleto || 'N/A'}`,
        })
        .select('id')
        .single()

      if (error) throw error

      // Vincular boleto à conta a pagar
      await db
        .from('boletos_dda')
        .update({ conta_pagar_id: data.id })
        .eq('id', boleto.id)

      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['boletos-dda'] })
      qc.invalidateQueries({ queryKey: ['contas-a-pagar'] })
    },
  })
}
