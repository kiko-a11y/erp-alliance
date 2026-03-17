import { useState, useEffect } from 'react'
import { Loader2, Banknote, ArrowRightLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { formatBRL, parseBRL } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'
import {
  useBaixaCredito,
  useContasBancariasSelect,
  useContasPagarFornecedor,
  type CreditoFornecedor,
} from './useCreditosFornecedor'

interface Props {
  credito: CreditoFornecedor | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

type TipoBaixa = 'recebimento_caixa' | 'desconto_pagamento'

export default function BaixaCreditoDialog({ credito, open, onOpenChange }: Props) {
  const { user } = useAuth()
  const baixaMut = useBaixaCredito()
  const { data: contas } = useContasBancariasSelect()
  const { data: contasPagar } = useContasPagarFornecedor(credito?.fornecedor_id ?? null)

  const [tipo, setTipo] = useState<TipoBaixa>('recebimento_caixa')
  const [valorStr, setValorStr] = useState('')
  const [contaBancariaId, setContaBancariaId] = useState('')
  const [contaPagarId, setContaPagarId] = useState('')
  const [data, setData] = useState('')
  const [obs, setObs] = useState('')
  const [erro, setErro] = useState('')

  // Reset ao abrir/trocar credito
  useEffect(() => {
    if (credito && open) {
      const saldo = credito.valor - credito.valor_utilizado
      setTipo('recebimento_caixa')
      setValorStr(formatBRL(saldo))
      setContaBancariaId('')
      setContaPagarId('')
      setData(new Date().toISOString().split('T')[0])
      setObs('')
      setErro('')
    }
  }, [credito, open])

  if (!credito) return null

  const saldo = credito.valor - credito.valor_utilizado
  const valor = parseBRL(valorStr)

  async function handleConfirm() {
    if (!credito || !user) return
    setErro('')

    if (!valor || valor <= 0) {
      setErro('Informe um valor valido.')
      return
    }
    if (valor > saldo) {
      setErro(`Valor nao pode ser maior que o saldo pendente (${formatBRL(saldo)}).`)
      return
    }
    if (!data) {
      setErro('Informe a data.')
      return
    }
    if (tipo === 'recebimento_caixa' && !contaBancariaId) {
      setErro('Selecione a conta bancaria de destino.')
      return
    }
    if (tipo === 'desconto_pagamento' && !contaPagarId) {
      setErro('Selecione a conta a pagar para desconto.')
      return
    }

    await baixaMut.mutateAsync({
      credito_id: credito.id,
      valor,
      tipo,
      conta_bancaria_id: tipo === 'recebimento_caixa' ? contaBancariaId : undefined,
      conta_pagar_id: tipo === 'desconto_pagamento' ? contaPagarId : undefined,
      data,
      observacao: obs || undefined,
      created_by: user.id,
    })

    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Baixa de Credito</DialogTitle>
          <DialogDescription>
            Registre o recebimento ou desconto do credito de <strong>{credito.fornecedor_nome}</strong>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Resumo */}
          <div className="rounded-lg bg-slate-50 p-3 space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Valor total</span>
              <span className="font-mono">{formatBRL(credito.valor)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Ja utilizado</span>
              <span className="font-mono">{formatBRL(credito.valor_utilizado)}</span>
            </div>
            <div className="flex justify-between border-t pt-1">
              <span className="text-slate-500 font-medium">Saldo pendente</span>
              <span className="font-mono font-bold text-amber-700">{formatBRL(saldo)}</span>
            </div>
          </div>

          {/* Tipo de baixa */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-slate-600">Tipo de baixa</Label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTipo('recebimento_caixa')}
                className={cn(
                  'flex flex-col items-center gap-1.5 rounded-lg border p-3 text-xs transition-colors',
                  tipo === 'recebimento_caixa'
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                )}
              >
                <Banknote className="h-5 w-5" />
                <span className="font-medium">Recebido em caixa</span>
                <span className="text-[10px] opacity-70">Fornecedor pagou</span>
              </button>
              <button
                type="button"
                onClick={() => setTipo('desconto_pagamento')}
                className={cn(
                  'flex flex-col items-center gap-1.5 rounded-lg border p-3 text-xs transition-colors',
                  tipo === 'desconto_pagamento'
                    ? 'border-blue-400 bg-blue-50 text-blue-700'
                    : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                )}
              >
                <ArrowRightLeft className="h-5 w-5" />
                <span className="font-medium">Desconto em pagamento</span>
                <span className="text-[10px] opacity-70">Abatido de conta a pagar</span>
              </button>
            </div>
          </div>

          {/* Valor e data */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Valor *</Label>
              <Input
                value={valorStr}
                onChange={(e) => setValorStr(e.target.value)}
                placeholder="R$ 0,00"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Data *</Label>
              <Input
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
              />
            </div>
          </div>

          {/* Conta bancária (recebimento) */}
          {tipo === 'recebimento_caixa' && (
            <div className="space-y-1">
              <Label className="text-xs">Conta bancaria de destino *</Label>
              <select
                value={contaBancariaId}
                onChange={(e) => setContaBancariaId(e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-sm"
              >
                <option value="">Selecione...</option>
                {contas?.map((c) => (
                  <option key={c.id} value={c.id}>{c.nome} ({c.banco})</option>
                ))}
              </select>
            </div>
          )}

          {/* Conta a pagar (desconto) */}
          {tipo === 'desconto_pagamento' && (
            <div className="space-y-1">
              <Label className="text-xs">Conta a pagar para descontar *</Label>
              {!contasPagar || contasPagar.length === 0 ? (
                <p className="text-xs text-slate-400 bg-slate-50 rounded p-2">
                  Nenhuma conta a pagar pendente para este fornecedor.
                </p>
              ) : (
                <select
                  value={contaPagarId}
                  onChange={(e) => setContaPagarId(e.target.value)}
                  className="w-full rounded-md border px-3 py-2 text-sm"
                >
                  <option value="">Selecione...</option>
                  {contasPagar.map((cp) => (
                    <option key={cp.id} value={cp.id}>
                      {cp.descricao} — {formatBRL(cp.valor)} (vcto {new Date(cp.data_pagamento_desejada + 'T12:00:00').toLocaleDateString('pt-BR')})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Observação */}
          <div className="space-y-1">
            <Label className="text-xs">Observacao</Label>
            <Input
              value={obs}
              onChange={(e) => setObs(e.target.value)}
              placeholder="Ex: Recebido via PIX em 15/03"
            />
          </div>

          {erro && (
            <p className="text-sm text-red-600 bg-red-50 rounded-lg p-2">{erro}</p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button
            onClick={handleConfirm}
            disabled={baixaMut.isPending}
            className={tipo === 'recebimento_caixa' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'}
          >
            {baixaMut.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            Confirmar Baixa
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
