import { Loader2, HandCoins } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { formatBRL } from '@/lib/formatters'
import { calcTotal } from '../useOrcamento'
import { calcNsco } from '../nscoCalc'
import type { ProjetoItemOrcamento, Projeto } from '@/types'
import { useBaixaDireta } from '../useOrcamento'
import { useAuth } from '@/contexts/AuthContext'

interface BaixaDiretaDialogProps {
  item: ProjetoItemOrcamento | null
  projeto: Projeto
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function BaixaDiretaDialog({ item, projeto, open, onOpenChange }: BaixaDiretaDialogProps) {
  const { user } = useAuth()
  const baixaDireta = useBaixaDireta()

  if (!item) return null

  const totalRealizado = calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado)
  const formaFat = item.forma_faturamento || 'pagamento_direto'
  const nsco = calcNsco({
    valorTotal: totalRealizado,
    formaFaturamento: formaFat,
    feePercentual: projeto.fee_percentual || 0,
    impostoPercentual: projeto.imposto_percentual || 0,
  })

  async function handleConfirm() {
    if (!item || !user) return
    await baixaDireta.mutateAsync({
      itemId: item.id,
      projetoId: item.projeto_id,
      userId: user.id,
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HandCoins className="h-5 w-5 text-teal-600" />
            Baixa Direta — Pagamento pelo Cliente
          </DialogTitle>
          <DialogDescription>
            Confirme que o cliente pagou diretamente ao fornecedor.
            Este valor não passará pelo caixa da nSala.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div className="rounded-lg bg-slate-50 p-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Fornecedor</span>
              <span className="font-medium">{item.fornecedores?.razao_social || '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Descricao</span>
              <span className="font-medium">{item.descricao || '-'}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2">
              <span className="text-slate-500">Valor Contratado</span>
              <span className="font-bold font-mono text-slate-700">{formatBRL(totalRealizado)}</span>
            </div>
          </div>

          <div className="rounded-lg bg-teal-50 border border-teal-200 p-3 space-y-2 text-sm">
            <p className="font-semibold text-teal-800">O que acontece:</p>
            <ul className="space-y-1 text-teal-700">
              <li>&#10003; Cliente paga <strong className="font-mono">{formatBRL(totalRealizado)}</strong> direto ao fornecedor</li>
              <li>&#10003; Nao gera conta a pagar no caixa da nSala</li>
              <li>&#10003; nSala recebe apenas Fee + Impostos: <strong className="font-mono">{formatBRL(nsco.feeAmount + nsco.impostoAmount)}</strong></li>
            </ul>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={baixaDireta.isPending}
            className="bg-teal-600 hover:bg-teal-700"
          >
            {baixaDireta.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            Confirmar Baixa Direta
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
