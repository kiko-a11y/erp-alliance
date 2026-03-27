import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { CheckCircle, AlertCircle, Loader2, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAssinaturaByToken, useSubmitAssinatura } from './useContratoAssinaturas'
import AssinaturaCanvas from './components/AssinaturaCanvas'

// ---------- CPF mask helper ----------

function maskCPF(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11)
  if (digits.length <= 3) return digits
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`
  if (digits.length <= 9)
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`
}

// ---------- Page ----------

export default function AssinaturaPublicaPage() {
  const { token } = useParams<{ token: string }>()
  const { data, isLoading, error } = useAssinaturaByToken(token)
  const submitMutation = useSubmitAssinatura()

  const [nome, setNome] = useState('')
  const [cpf, setCpf] = useState('')
  const [signatureBlob, setSignatureBlob] = useState<Blob | null>(null)
  const [concordo, setConcordo] = useState(false)
  const [success, setSuccess] = useState(false)
  const [erroMsg, setErroMsg] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!token || !signatureBlob || !nome.trim() || !concordo) return

    setErroMsg(null)
    try {
      await submitMutation.mutateAsync({
        token,
        signatureBlob,
        nome: nome.trim(),
        cpf: cpf.replace(/\D/g, '') || undefined,
      })
      setSuccess(true)
    } catch (err: unknown) {
      setErroMsg(err instanceof Error ? err.message : 'Erro ao assinar contrato. Tente novamente.')
    }
  }

  // ---------- States ----------

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50">
        <AlertCircle className="h-12 w-12 text-slate-300" />
        <p className="text-lg font-medium text-slate-600">Link invalido ou expirado</p>
        <p className="text-sm text-slate-400">
          Este link de assinatura pode ter expirado ou estar incorreto.
        </p>
      </div>
    )
  }

  const { assinatura, contrato } = data

  // Already signed
  if (assinatura.status === 'assinado') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
          <CheckCircle className="h-8 w-8 text-green-600" />
        </div>
        <h2 className="text-xl font-semibold text-slate-800">Voce ja assinou este contrato</h2>
        <p className="text-sm text-slate-500">
          Sua assinatura foi registrada em{' '}
          {assinatura.assinado_em
            ? new Date(assinatura.assinado_em).toLocaleString('pt-BR', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
            : ''}
          .
        </p>
      </div>
    )
  }

  // Contract cancelled
  if (contrato.status === 'cancelado') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50">
        <XCircle className="h-12 w-12 text-red-300" />
        <p className="text-lg font-medium text-slate-600">Este contrato foi cancelado</p>
        <p className="text-sm text-slate-400">
          Nao e possivel assinar um contrato cancelado.
        </p>
      </div>
    )
  }

  // Success after signing
  if (success) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
          <CheckCircle className="h-8 w-8 text-green-600" />
        </div>
        <h2 className="text-xl font-semibold text-slate-800">Contrato assinado com sucesso!</h2>
        <p className="text-sm text-slate-500">
          Sua assinatura foi registrada. Voce pode fechar esta pagina.
        </p>
      </div>
    )
  }

  // ---------- Main signing form ----------

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-slate-800 px-4 py-4">
        <div className="mx-auto flex max-w-4xl items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-white text-sm font-bold text-slate-800">
            nS
          </div>
          <h1 className="text-lg font-semibold text-white">Assinatura de Contrato</h1>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        {/* Contract info */}
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="space-y-1">
            <p className="text-sm text-slate-500">
              Contrato <span className="font-semibold text-slate-800">{contrato.numero}</span>
            </p>
            <h2 className="text-lg font-semibold text-slate-900">{contrato.assunto}</h2>
          </div>
        </div>

        {/* Contract content */}
        {contrato.conteudo_final_html && (
          <div className="rounded-lg border border-slate-200 bg-white p-6">
            <h3 className="mb-4 text-sm font-semibold text-slate-700">Conteudo do Contrato</h3>
            <div
              className="prose prose-sm prose-slate max-w-none"
              dangerouslySetInnerHTML={{ __html: contrato.conteudo_final_html }}
            />
          </div>
        )}

        {/* Form fields */}
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h3 className="mb-4 text-sm font-semibold text-slate-700">Seus Dados</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Nome completo *</Label>
              <Input
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Seu nome completo"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>CPF</Label>
              <Input
                value={cpf}
                onChange={(e) => setCpf(maskCPF(e.target.value))}
                placeholder="000.000.000-00"
                inputMode="numeric"
              />
            </div>
          </div>
        </div>

        {/* Signature canvas */}
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h3 className="mb-4 text-sm font-semibold text-slate-700">Assinatura</h3>
          <AssinaturaCanvas
            onSave={(blob) => setSignatureBlob(blob)}
            disabled={submitMutation.isPending}
          />
          {signatureBlob && (
            <p className="mt-2 text-xs text-green-600">Assinatura capturada com sucesso.</p>
          )}
        </div>

        {/* Agreement checkbox */}
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={concordo}
              onChange={(e) => setConcordo(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-800"
            />
            <span className="text-sm text-slate-700">
              Li e concordo com os termos deste contrato
            </span>
          </label>
        </div>

        {/* Error */}
        {erroMsg && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600">
            {erroMsg}
          </div>
        )}

        {/* Submit */}
        <div className="flex justify-end">
          <Button
            type="submit"
            size="lg"
            disabled={!nome.trim() || !signatureBlob || !concordo || submitMutation.isPending}
          >
            {submitMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Assinando...
              </>
            ) : (
              'Assinar Contrato'
            )}
          </Button>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-slate-400">
          Assinatura digital via naSala ERP
        </p>
      </form>
    </div>
  )
}
