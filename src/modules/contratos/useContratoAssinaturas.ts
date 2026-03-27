import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { ContratoAssinatura, TipoSignatario } from '@/types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ---------- Types ----------

export interface AssinaturaInsert {
  contrato_id: string
  nome_signatario: string
  email_signatario?: string
  cpf_signatario?: string
  tipo: TipoSignatario
}

export interface AssinaturaPublicData {
  assinatura: ContratoAssinatura
  contrato: {
    numero: string
    assunto: string
    conteudo_final_html?: string
    status: string
  }
}

// ---------- API functions ----------

async function fetchAssinaturas(contratoId: string): Promise<ContratoAssinatura[]> {
  const { data, error } = await db
    .from('contrato_assinaturas')
    .select('*')
    .eq('contrato_id', contratoId)
    .order('created_at', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as ContratoAssinatura[]
}

async function createAssinatura(input: AssinaturaInsert): Promise<ContratoAssinatura> {
  const { data, error } = await db
    .from('contrato_assinaturas')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as ContratoAssinatura
}

async function deleteAssinatura(id: string): Promise<void> {
  const { error } = await db
    .from('contrato_assinaturas')
    .delete()
    .eq('id', id)

  if (error) throw new Error(error.message)
}

// ---------- Public signing (no auth required) ----------

async function fetchAssinaturaByToken(token: string): Promise<AssinaturaPublicData> {
  // Fetch the signature record by its unique public token
  const { data: assinatura, error: assinError } = await db
    .from('contrato_assinaturas')
    .select('*')
    .eq('token', token)
    .single()

  if (assinError) throw new Error('Link de assinatura inválido ou expirado')

  // Fetch the contract (only public-safe fields)
  const { data: contrato, error: contratoError } = await db
    .from('contratos')
    .select('numero, assunto, conteudo_final_html, status')
    .eq('id', (assinatura as ContratoAssinatura).contrato_id)
    .single()

  if (contratoError) throw new Error('Contrato não encontrado')

  return {
    assinatura: assinatura as ContratoAssinatura,
    contrato: contrato as AssinaturaPublicData['contrato'],
  }
}

async function submitAssinatura(
  token: string,
  signatureImageBlob: Blob,
  nome: string,
  cpf?: string
): Promise<void> {
  // 1. Fetch the assinatura to get contrato_id
  const { data: assinatura, error: fetchError } = await db
    .from('contrato_assinaturas')
    .select('id, contrato_id, status')
    .eq('token', token)
    .single()

  if (fetchError) throw new Error('Link de assinatura inválido')
  if ((assinatura as ContratoAssinatura).status === 'assinado') {
    throw new Error('Este contrato já foi assinado por você')
  }

  // 2. Convert signature to base64 data URL (avoids Storage auth issues on public page)
  const arrayBuffer = await signatureImageBlob.arrayBuffer()
  const base64 = btoa(
    new Uint8Array(arrayBuffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
  )
  const dataUrl = `data:image/png;base64,${base64}`

  // 3. Update the signature record
  const { error: updateError } = await db
    .from('contrato_assinaturas')
    .update({
      assinatura_img_url: dataUrl,
      nome_signatario: nome,
      cpf_signatario: cpf || null,
      ip_address: '',
      user_agent: navigator.userAgent,
      assinado_em: new Date().toISOString(),
      status: 'assinado',
    })
    .eq('token', token)

  if (updateError) throw new Error(updateError.message)

  // 4. Check if all signatures are done → auto-close contract
  const contratoId = (assinatura as ContratoAssinatura).contrato_id
  const { data: allSigs } = await db
    .from('contrato_assinaturas')
    .select('status')
    .eq('contrato_id', contratoId)

  const allSigned = (allSigs as ContratoAssinatura[])?.every(s => s.status === 'assinado')
  if (allSigned) {
    await db
      .from('contratos')
      .update({ status: 'assinado' })
      .eq('id', contratoId)
  }
}

// ---------- Hooks ----------

export function useContratoAssinaturas(contratoId: string | undefined) {
  return useQuery({
    queryKey: ['contrato-assinaturas', contratoId],
    queryFn: () => fetchAssinaturas(contratoId!),
    enabled: !!contratoId,
  })
}

export function useCreateAssinatura() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createAssinatura,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['contrato-assinaturas', data.contrato_id] })
      queryClient.invalidateQueries({ queryKey: ['contrato'] })
      queryClient.invalidateQueries({ queryKey: ['contratos'] })
    },
  })
}

export function useDeleteAssinatura() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteAssinatura,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contrato-assinaturas'] })
      queryClient.invalidateQueries({ queryKey: ['contrato'] })
      queryClient.invalidateQueries({ queryKey: ['contratos'] })
    },
  })
}

// Public hooks (no auth)
export function useAssinaturaByToken(token: string | undefined) {
  return useQuery({
    queryKey: ['assinatura-publica', token],
    queryFn: () => fetchAssinaturaByToken(token!),
    enabled: !!token,
    retry: false,
  })
}

export function useSubmitAssinatura() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      token,
      signatureBlob,
      nome,
      cpf,
    }: {
      token: string
      signatureBlob: Blob
      nome: string
      cpf?: string
    }) => submitAssinatura(token, signatureBlob, nome, cpf),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assinatura-publica'] })
    },
  })
}
