import { useState, useEffect, useMemo } from 'react'
import { formatBRL } from '@/lib/formatters'
import { Loader2, CheckCircle2 } from 'lucide-react'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/contexts/AuthContext'
import { useDespesasRecorrentesAtivas, useGerarLancamentosMes } from './useDespesasRecorrentes'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const TIPO_LABELS: Record<string, string> = {
  fixa: 'Fixa',
  fixa_variavel: 'Fixa Var.',
  variavel: 'Variavel',
}


function maskBRL(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  const num = parseInt(digits, 10) / 100
  return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function parseBRLInput(str: string): number {
  const cleaned = str.replace(/[^\d,]/g, '').replace(',', '.')
  return Math.round(parseFloat(cleaned || '0') * 100)
}

function getDefaultCompetencia(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

interface ItemState {
  incluir: boolean
  valorAjustado: string
}

export default function GerarLancamentosDialog({ open, onOpenChange }: Props) {
  const { user } = useAuth()
  const [competencia, setCompetencia] = useState(getDefaultCompetencia)
  const [itensState, setItensState] = useState<Map<string, ItemState>>(new Map())
  const [success, setSuccess] = useState(false)

  const { data: despesas, isLoading } = useDespesasRecorrentesAtivas()
  const gerarMutation = useGerarLancamentosMes()

  useEffect(() => {
    if (!despesas) return
    setItensState((prev) => {
      const existing = new Map(prev)
      let changed = false
      for (const d of despesas) {
        if (!existing.has(d.id)) {
          changed = true
          const valorPrefill = d.tipo === 'variavel' ? '' : maskBRL(String(d.valor_base ?? 0))
          existing.set(d.id, { incluir: true, valorAjustado: valorPrefill })
        }
      }
      return changed ? new Map(existing) : prev
    })
  }, [despesas])

  function getItemState(id: string): ItemState {
    return itensState.get(id) ?? { incluir: true, valorAjustado: '' }
  }

  function updateItem(id: string, patch: Partial<ItemState>) {
    setItensState((prev) => {
      const next = new Map(prev)
      const current = next.get(id) ?? { incluir: true, valorAjustado: '' }
      next.set(id, { ...current, ...patch })
      return next
    })
  }

  const summary = useMemo(() => {
    if (!despesas) return { count: 0, total: 0 }
    let count = 0
    let total = 0
    for (const d of despesas) {
      const state = getItemState(d.id)
      if (state.incluir && state.valorAjustado) {
        count++
        total += parseBRLInput(state.valorAjustado)
      }
    }
    return { count, total }
  }, [despesas, itensState])

  async function handleGerar() {
    if (!user || !despesas) return

    const itens = despesas.map((d: any) => {
      const state = getItemState(d.id)
      return {
        despesa_recorrente_id: d.id,
        valor: parseBRLInput(state.valorAjustado),
        incluir: state.incluir && !!state.valorAjustado && parseBRLInput(state.valorAjustado) > 0,
      }
    })

    await gerarMutation.mutateAsync({
      competencia,
      itens,
      userId: user.id,
    })

    setSuccess(true)
  }

  function handleClose() {
    setSuccess(false)
    setCompetencia(getDefaultCompetencia())
    setItensState(new Map())
    gerarMutation.reset()
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Gerar Lancamentos do Mes</DialogTitle>
          <DialogDescription>
            Selecione a competencia e ajuste os valores para gerar os lancamentos em Contas a Pagar.
          </DialogDescription>
        </DialogHeader>

        {success ? (
          <div className="py-8 text-center space-y-4">
            <div className="flex justify-center">
              <div className="rounded-full bg-emerald-100 p-4">
                <CheckCircle2 className="h-10 w-10 text-emerald-600" />
              </div>
            </div>
            <div>
              <p className="text-lg font-semibold text-slate-800">Lancamentos gerados!</p>
              <p className="text-sm text-slate-500 mt-1">
                {summary.count} lancamento{summary.count !== 1 ? 's' : ''} criado{summary.count !== 1 ? 's' : ''} para {competencia}.
              </p>
            </div>
            <Button onClick={handleClose}>Fechar</Button>
          </div>
        ) : (
          <>
            <div className="space-y-1.5">
              <Label>Competencia</Label>
              <Input
                type="month"
                value={competencia}
                onChange={(e) => setCompetencia(e.target.value)}
                className="w-[200px]"
              />
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
              </div>
            ) : !despesas?.length ? (
              <div className="py-8 text-center text-sm text-slate-500">
                Nenhuma despesa recorrente ativa encontrada.
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[50px]">Incluir</TableHead>
                      <TableHead>Nome</TableHead>
                      <TableHead className="w-[90px]">Tipo</TableHead>
                      <TableHead>Plano Contas</TableHead>
                      <TableHead className="text-right w-[120px]">Valor Base</TableHead>
                      <TableHead className="w-[160px]">Valor Ajustado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {despesas.map((d: any) => {
                      const state = getItemState(d.id)
                      const isVariavel = d.tipo === 'variavel'
                      return (
                        <TableRow key={d.id} className={!state.incluir ? 'opacity-50' : ''}>
                          <TableCell>
                            <input
                              type="checkbox"
                              checked={state.incluir}
                              onChange={(e) => updateItem(d.id, { incluir: e.target.checked })}
                              className="accent-slate-800 h-4 w-4"
                            />
                          </TableCell>
                          <TableCell className="font-medium text-slate-800">{d.nome}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">
                              {TIPO_LABELS[d.tipo] || d.tipo}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm text-slate-600">
                            {d.plano_contas_admin
                              ? `${d.plano_contas_admin.codigo} - ${d.plano_contas_admin.nome}`
                              : '-'}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm">
                            {isVariavel ? (
                              <span className="text-slate-400">-</span>
                            ) : (
                              formatBRL(d.valor_base ?? 0)
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="relative">
                              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-slate-400">R$</span>
                              <Input
                                value={state.valorAjustado}
                                onChange={(e) => updateItem(d.id, { valorAjustado: maskBRL(e.target.value) })}
                                placeholder="0,00"
                                className="pl-8 h-8 text-sm"
                                disabled={!state.incluir}
                              />
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}

            <div className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-4 py-3">
              <div className="text-sm text-slate-600">
                <span className="font-medium text-slate-800">{summary.count}</span> ite{summary.count !== 1 ? 'ns' : 'm'} selecionado{summary.count !== 1 ? 's' : ''}
              </div>
              <div className="text-sm font-medium text-slate-800">
                Total: <span className="font-mono">{formatBRL(summary.total)}</span>
              </div>
            </div>

            {gerarMutation.error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {gerarMutation.error.message}
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={handleClose}>
                Cancelar
              </Button>
              <Button
                onClick={handleGerar}
                disabled={gerarMutation.isPending || summary.count === 0}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                {gerarMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Gerar {summary.count} Lancamento{summary.count !== 1 ? 's' : ''}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
