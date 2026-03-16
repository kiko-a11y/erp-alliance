import { useState } from 'react'
import { FileText, ExternalLink, Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { formatBRL } from '@/lib/formatters'
import { getComprovanteUrl } from '@/modules/contas-a-pagar/useContasPagar'
import type { ComprovanteItem } from '../useOrcamento'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  comprovantes: ComprovanteItem[]
  isLoading: boolean
  fornecedorNome?: string
}

export default function ComprovantesDialog({
  open,
  onOpenChange,
  comprovantes,
  isLoading,
  fornecedorNome,
}: Props) {
  const [downloading, setDownloading] = useState<string | null>(null)

  async function handleDownload(path: string, tipo: 'auto' | 'manual') {
    const key = `${path}-${tipo}`
    setDownloading(key)
    try {
      const url = await getComprovanteUrl(path)
      window.open(url, '_blank')
    } catch {
      // silently fail
    } finally {
      setDownloading(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base">
            Comprovantes de Pagamento
          </DialogTitle>
          {fornecedorNome && (
            <p className="text-sm text-slate-500">{fornecedorNome}</p>
          )}
        </DialogHeader>

        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
          </div>
        ) : comprovantes.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">
            Nenhum comprovante disponivel
          </p>
        ) : (
          <div className="space-y-3 max-h-[400px] overflow-y-auto">
            {comprovantes.map((cp) => (
              <div
                key={cp.id}
                className="rounded-lg border bg-slate-50 p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-700 truncate">
                      {cp.descricao || 'Sem descricao'}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
                      <span className="font-mono font-semibold text-emerald-600">
                        {formatBRL(cp.valorPago)}
                      </span>
                      {cp.dataPagamento && (
                        <span>
                          {new Date(cp.dataPagamento + 'T00:00:00').toLocaleDateString('pt-BR')}
                        </span>
                      )}
                      {cp.numeroProgramacao && (
                        <span className="font-mono text-slate-400">
                          #{cp.numeroProgramacao}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {cp.comprovanteAutoUrl && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs gap-1.5 text-blue-600 border-blue-200 hover:bg-blue-50"
                      onClick={() => handleDownload(cp.comprovanteAutoUrl!, 'auto')}
                      disabled={downloading === `${cp.comprovanteAutoUrl}-auto`}
                    >
                      {downloading === `${cp.comprovanteAutoUrl}-auto` ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <FileText className="h-3 w-3" />
                      )}
                      Aviso de Pagamento
                    </Button>
                  )}
                  {cp.comprovanteUrl && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs gap-1.5 text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                      onClick={() => handleDownload(cp.comprovanteUrl!, 'manual')}
                      disabled={downloading === `${cp.comprovanteUrl}-manual`}
                    >
                      {downloading === `${cp.comprovanteUrl}-manual` ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <ExternalLink className="h-3 w-3" />
                      )}
                      Comprovante Bancario
                    </Button>
                  )}
                  {!cp.comprovanteAutoUrl && !cp.comprovanteUrl && (
                    <span className="text-xs text-slate-400 italic">
                      Comprovante ainda nao disponivel
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
