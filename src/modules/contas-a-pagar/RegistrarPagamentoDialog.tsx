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
import { useRegistrarPagamento } from './useContasPagar'
import { useContasBancariasSelect } from '@/modules/contas-bancarias/useContasBancarias'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  conta: {
    id: string
    valor: number
    valor_pago: number
    fornecedores?: { razao_social?: string } | null
  }
}

export default function RegistrarPagamentoDialog({ open, onOpenChange, conta }: Props) {
  const { user } = useAuth()
  const registrar = useRegistrarPagamento()
  const { data: contasBancarias } = useContasBancariasSelect()

  const saldoRestante = (conta.valor ?? 0) - (conta.valor_pago ?? 0)

  const [valorStr, setValorStr] = useState(formatBRL(saldoRestante))
  const [dataPagamento, setDataPagamento] = useState(
    new Date().toISOString().split('T')[0]
  )
  const [contaBancariaId, setContaBancariaId] = useState('')
  const [observacao, setObservacao] = useState('')
  const [saving, setSaving] = useState(false)
  const [erro, setErro] = useState('')

  function resetForm() {
    const novoSaldo = (conta.valor ?? 0) - (conta.valor_pago ?? 0)
    setValorStr(formatBRL(novoSaldo))
    setDataPagamento(new Date().toISOString().split('T')[0])
    setContaBancariaId('')
    setObservacao('')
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

    if (!dataPagamento) {
      setErro('Informe a data do pagamento.')
      return
    }

    if (!contaBancariaId) {
      setErro('Selecione a conta bancaria de saida.')
      return
    }

    setSaving(true)

    try {
      await registrar.mutateAsync({
        conta_id: conta.id,
        valor: valorCentavos,
        data_pagamento: dataPagamento,
        conta_bancaria_id: contaBancariaId,
        observacao: observacao || undefined,
        created_by: user?.id,
      })

      resetForm()
      onOpenChange(false)
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao registrar pagamento.')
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
          <DialogTitle>Registrar Pagamento</DialogTitle>
          <DialogDescription>
            {conta.fornecedores?.razao_social && (
              <span className="block font-medium text-slate-700">{conta.fornecedores.razao_social}</span>
            )}
            Saldo a pagar: {formatBRL(saldoRestante)}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Valor */}
          <div className="space-y-1.5">
            <Label>Valor do Pagamento</Label>
            <Input
              value={valorStr}
              onChange={(e) => setValorStr(e.target.value)}
              placeholder="R$ 0,00"
            />
          </div>

          {/* Data */}
          <div className="space-y-1.5">
            <Label>Data do Pagamento</Label>
            <Input
              type="date"
              value={dataPagamento}
              onChange={(e) => setDataPagamento(e.target.value)}
            />
          </div>

          {/* Conta Bancaria */}
          <div className="space-y-1.5">
            <Label>Conta Bancaria de Saida *</Label>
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

          {/* Observacao */}
          <div className="space-y-1.5">
            <Label>Observacao (opcional)</Label>
            <Textarea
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
            {saving ? 'Salvando...' : 'Confirmar Pagamento'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
