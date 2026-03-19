import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAuth } from '@/contexts/AuthContext'
import { formatBRL, parseBRL } from '@/lib/formatters'
import { useRegistrarRecebimento, useUploadComprovante, FORMA_RECEBIMENTO_LABELS } from './useContasReceber'
import { useContasBancariasSelect } from '@/modules/contas-bancarias/useContasBancarias'
import type { ContaReceber, FormaRecebimento } from '@/types'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  conta: ContaReceber
}

export default function RegistrarRecebimentoDialog({ open, onOpenChange, conta }: Props) {
  const { user } = useAuth()
  const registrar = useRegistrarRecebimento()
  const uploadComprovante = useUploadComprovante()
  const { data: contasBancarias } = useContasBancariasSelect()

  // Considerar retenções no cálculo do saldo
  const totalRetido = (conta.iss_retido ? (conta.iss_valor || 0) : 0)
    + (conta.irrf_retido ? (conta.irrf_valor || 0) : 0)
    + (conta.pis_retido ? (conta.pis_valor || 0) : 0)
    + (conta.cofins_retido ? (conta.cofins_valor || 0) : 0)
    + (conta.csll_retido ? (conta.csll_valor || 0) : 0)
  const valorLiquido = (conta.valor ?? 0) - totalRetido
  const saldoRestante = valorLiquido - (conta.valor_recebido ?? 0)

  const [valorStr, setValorStr] = useState(formatBRL(saldoRestante))
  const [dataRecebimento, setDataRecebimento] = useState(
    new Date().toISOString().split('T')[0]
  )
  const [forma, setForma] = useState<FormaRecebimento>('pix')
  const [contaBancariaId, setContaBancariaId] = useState('')
  const [observacao, setObservacao] = useState('')
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [erro, setErro] = useState('')

  function resetForm() {
    const retido = (conta.iss_retido ? (conta.iss_valor || 0) : 0)
      + (conta.irrf_retido ? (conta.irrf_valor || 0) : 0)
      + (conta.pis_retido ? (conta.pis_valor || 0) : 0)
      + (conta.cofins_retido ? (conta.cofins_valor || 0) : 0)
      + (conta.csll_retido ? (conta.csll_valor || 0) : 0)
    const novoSaldo = (conta.valor ?? 0) - retido - (conta.valor_recebido ?? 0)
    setValorStr(formatBRL(novoSaldo))
    setDataRecebimento(new Date().toISOString().split('T')[0])
    setForma('pix')
    setContaBancariaId('')
    setObservacao('')
    setArquivo(null)
    setErro('')
  }

  async function handleSubmit() {
    setErro('')
    const valorCentavos = parseBRL(valorStr)

    if (valorCentavos <= 0) {
      setErro('Informe um valor valido.')
      return
    }

    if (valorCentavos > saldoRestante) {
      setErro(`Valor excede o saldo restante de ${formatBRL(saldoRestante)}.`)
      return
    }

    if (!dataRecebimento) {
      setErro('Informe a data do recebimento.')
      return
    }

    if (!contaBancariaId) {
      setErro('Selecione a conta bancaria de destino.')
      return
    }

    setSaving(true)

    try {
      let comprovanteUrl: string | undefined

      if (arquivo) {
        comprovanteUrl = await uploadComprovante.mutateAsync({
          contaReceberId: conta.id,
          file: arquivo,
        })
      }

      await registrar.mutateAsync({
        conta_receber_id: conta.id,
        valor: valorCentavos,
        data_recebimento: dataRecebimento,
        forma,
        conta_bancaria_id: contaBancariaId,
        comprovante_url: comprovanteUrl,
        observacao: observacao || undefined,
        created_by: user?.id,
      })

      resetForm()
      onOpenChange(false)
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao registrar recebimento.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) resetForm()
        onOpenChange(v)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar Recebimento</DialogTitle>
          <DialogDescription>
            Saldo restante: {formatBRL(saldoRestante)}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Valor */}
          <div className="space-y-1.5">
            <Label htmlFor="valor-recebimento">Valor</Label>
            <Input
              id="valor-recebimento"
              value={valorStr}
              onChange={(e) => setValorStr(e.target.value)}
              placeholder="R$ 0,00"
            />
          </div>

          {/* Data */}
          <div className="space-y-1.5">
            <Label htmlFor="data-recebimento">Data do Recebimento</Label>
            <Input
              id="data-recebimento"
              type="date"
              value={dataRecebimento}
              onChange={(e) => setDataRecebimento(e.target.value)}
            />
          </div>

          {/* Forma */}
          <div className="space-y-1.5">
            <Label>Forma de Recebimento</Label>
            <Select value={forma} onValueChange={(v) => setForma(v as FormaRecebimento)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(FORMA_RECEBIMENTO_LABELS).map(([key, label]) => (
                  <SelectItem key={key} value={key}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Conta Bancaria */}
          <div className="space-y-1.5">
            <Label>Conta Bancaria *</Label>
            <Select value={contaBancariaId} onValueChange={setContaBancariaId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione a conta..." />
              </SelectTrigger>
              <SelectContent>
                {(contasBancarias ?? []).map((cb) => (
                  <SelectItem key={cb.id} value={cb.id}>
                    {cb.nome} ({cb.banco_nome})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Comprovante */}
          <div className="space-y-1.5">
            <Label htmlFor="comprovante">Comprovante (opcional)</Label>
            <Input
              id="comprovante"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setArquivo(e.target.files?.[0] || null)}
            />
          </div>

          {/* Observacao */}
          <div className="space-y-1.5">
            <Label htmlFor="obs-recebimento">Observacao (opcional)</Label>
            <Textarea
              id="obs-recebimento"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              rows={2}
              placeholder="Detalhes adicionais..."
            />
          </div>

          {/* Erro */}
          {erro && (
            <p className="text-sm text-red-600">{erro}</p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={saving}>
            {saving ? 'Salvando...' : 'Confirmar Recebimento'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
