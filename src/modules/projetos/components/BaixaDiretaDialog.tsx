import { useState } from 'react'
import { Loader2, HandCoins, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { formatBRL, parseBRL } from '@/lib/formatters'
import { calcTotal } from '../useOrcamento'
import { calcNsco } from '../nscoCalc'
import type { ProjetoItemOrcamento, Projeto } from '@/types'
import { useBaixaDireta } from '../useOrcamento'
import { useAuth } from '@/contexts/AuthContext'
import { useCreateContaPagar, useFornecedoresSelect } from '@/modules/contas-a-pagar/useContasPagar'
import { useCreateCredito } from '@/modules/creditos-fornecedor/useCreditosFornecedor'

interface BaixaDiretaDialogProps {
  item: ProjetoItemOrcamento | null
  projeto: Projeto
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface CustoEfetivo {
  fornecedor_id: string
  descricao: string
  valor: string
  data_pagamento: string
  forma_pagamento: string
}

const CUSTO_INICIAL: CustoEfetivo = {
  fornecedor_id: '',
  descricao: '',
  valor: '',
  data_pagamento: '',
  forma_pagamento: 'pix',
}

const FORMAS = [
  { value: 'pix', label: 'PIX' },
  { value: 'ted', label: 'TED' },
  { value: 'boleto', label: 'Boleto' },
]

export default function BaixaDiretaDialog({ item, projeto, open, onOpenChange }: BaixaDiretaDialogProps) {
  const { user } = useAuth()
  const baixaDireta = useBaixaDireta()
  const createContaPagar = useCreateContaPagar()
  const createCredito = useCreateCredito()
  const { data: fornecedores } = useFornecedoresSelect()

  const [temCustoEfetivo, setTemCustoEfetivo] = useState(false)
  const [custos, setCustos] = useState<CustoEfetivo[]>([{ ...CUSTO_INICIAL }])
  const [temSaving, setTemSaving] = useState(false)
  const [savingValorStr, setSavingValorStr] = useState('')
  const [savingObs, setSavingObs] = useState('')
  const [erro, setErro] = useState('')

  if (!item) return null

  const totalRealizado = calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado)
  const formaFat = item.forma_faturamento || 'pagamento_direto'
  const nsco = calcNsco({
    valorTotal: totalRealizado,
    formaFaturamento: formaFat,
    feePercentual: projeto.fee_percentual || 0,
    impostoPercentual: projeto.imposto_percentual || 0,
  })

  const totalCustos = custos.reduce((s, c) => s + (parseBRL(c.valor) || 0), 0)

  function addCusto() {
    setCustos(prev => [...prev, { ...CUSTO_INICIAL }])
  }

  function removeCusto(index: number) {
    setCustos(prev => prev.filter((_, i) => i !== index))
  }

  function updateCusto(index: number, field: keyof CustoEfetivo, value: string) {
    setCustos(prev => prev.map((c, i) => i === index ? { ...c, [field]: value } : c))
  }

  const savingValor = parseBRL(savingValorStr)

  function resetState() {
    setTemCustoEfetivo(false)
    setCustos([{ ...CUSTO_INICIAL }])
    setTemSaving(false)
    setSavingValorStr('')
    setSavingObs('')
    setErro('')
  }

  async function handleConfirm() {
    if (!item || !user) return
    setErro('')

    // Validar custos efetivos
    if (temCustoEfetivo) {
      for (let i = 0; i < custos.length; i++) {
        const c = custos[i]
        const valor = parseBRL(c.valor)
        if (!c.fornecedor_id) {
          setErro(`Custo ${i + 1}: selecione o fornecedor.`)
          return
        }
        if (!valor || valor <= 0) {
          setErro(`Custo ${i + 1}: informe o valor.`)
          return
        }
        if (!c.data_pagamento) {
          setErro(`Custo ${i + 1}: informe a data de pagamento.`)
          return
        }
        if (valor > totalRealizado) {
          setErro(`Custo ${i + 1}: valor nao pode ser maior que o valor contratado.`)
          return
        }
      }
    }

    // 1. Confirmar baixa direta
    await baixaDireta.mutateAsync({
      itemId: item.id,
      projetoId: item.projeto_id,
      userId: user.id,
    })

    // 2. Criar crédito com fornecedor (saving)
    if (temSaving && savingValor > 0 && item.fornecedor_id) {
      await createCredito.mutateAsync({
        fornecedor_id: item.fornecedor_id,
        projeto_id: item.projeto_id,
        item_orcamento_id: item.id,
        bu_id: projeto.bu_id,
        valor: savingValor,
        observacao: savingObs || `Saving - ${item.fornecedores?.razao_social || 'Fornecedor'} - ${item.descricao || 'Baixa Direta'}`,
        created_by: user.id,
      })
    }

    // 3. Criar contas a pagar para custos efetivos
    if (temCustoEfetivo) {
      for (const custo of custos) {
        const valor = parseBRL(custo.valor)
        if (!valor || valor <= 0) continue

        await createContaPagar.mutateAsync({
          fornecedor_id: custo.fornecedor_id,
          bu_id: projeto.bu_id,
          projeto_id: projeto.id,
          projeto_subgrupo_id: item.subgrupo_id,
          descricao: custo.descricao || `Custo efetivo - ${item.descricao || item.projeto_subgrupos?.nome || 'Item'}`,
          quantidade: 1,
          valor_unitario: valor,
          valor: valor,
          data_pagamento_desejada: custo.data_pagamento,
          forma_pagamento: custo.forma_pagamento,
          item_orcamento_id: item.id,
          created_by: user.id,
        })
      }
    }

    resetState()
    onOpenChange(false)
  }

  // Filtrar fornecedores internos (não mostrar na lista de custo efetivo)
  const fornecedoresExternos = (fornecedores || []).filter((f: any) => !f.is_interno)

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) resetState(); onOpenChange(v) }}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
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

          {/* Saving */}
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 space-y-3">
            <div className="flex items-center gap-2">
              <Checkbox
                id="temSaving"
                checked={temSaving}
                onCheckedChange={(v) => {
                  setTemSaving(!!v)
                  if (!v) setSavingValorStr('')
                }}
              />
              <Label htmlFor="temSaving" className="text-sm font-medium text-emerald-700 cursor-pointer">
                Este pagamento gera saving (credito com fornecedor)?
              </Label>
            </div>

            {temSaving && (
              <div className="space-y-2 pt-1">
                <p className="text-xs text-emerald-600">
                  O valor do saving ficara como credito pendente com o fornecedor para a naSala.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs text-emerald-600">Valor do saving *</Label>
                    <Input
                      value={savingValorStr}
                      onChange={(e) => setSavingValorStr(e.target.value)}
                      placeholder="R$ 0,00"
                      className="border-emerald-300 focus:border-emerald-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-emerald-600">Observacao</Label>
                    <Input
                      value={savingObs}
                      onChange={(e) => setSavingObs(e.target.value)}
                      placeholder="Ex: Desconto negociado"
                      className="border-emerald-300 focus:border-emerald-500"
                    />
                  </div>
                </div>
                {savingValor > 0 && (
                  <div className="rounded bg-emerald-100 px-2 py-1.5 text-xs text-emerald-800">
                    <HandCoins className="h-3.5 w-3.5 inline mr-1" />
                    Sera criado um credito de <strong className="font-mono">{formatBRL(savingValor)}</strong> com {item.fornecedores?.razao_social || 'o fornecedor'}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Custo Efetivo */}
          <div className="rounded-lg border border-slate-200 p-3 space-y-3">
            <div className="flex items-center gap-2">
              <Checkbox
                id="temCusto"
                checked={temCustoEfetivo}
                onCheckedChange={(v) => setTemCustoEfetivo(!!v)}
              />
              <Label htmlFor="temCusto" className="text-sm font-medium cursor-pointer">
                Tem custo efetivo associado (freelancers, subcontratados, etc.)
              </Label>
            </div>

            {temCustoEfetivo && (
              <div className="space-y-3 pt-1">
                <p className="text-xs text-slate-500">
                  Informe os custos reais que a nSala precisa pagar a fornecedores externos dentro desta linha.
                  Esses valores serao programados como contas a pagar.
                </p>

                {custos.map((custo, idx) => (
                  <div key={idx} className="rounded-lg border border-amber-200 bg-amber-50/50 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-amber-700">
                        Custo {custos.length > 1 ? `${idx + 1}` : 'efetivo'}
                      </span>
                      {custos.length > 1 && (
                        <button onClick={() => removeCusto(idx)} className="text-red-400 hover:text-red-600">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">Fornecedor externo *</Label>
                      <select
                        value={custo.fornecedor_id}
                        onChange={(e) => updateCusto(idx, 'fornecedor_id', e.target.value)}
                        className="w-full rounded-md border px-2 py-1.5 text-sm"
                      >
                        <option value="">Selecione...</option>
                        {fornecedoresExternos.map((f: any) => (
                          <option key={f.id} value={f.id}>{f.razao_social}</option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Valor *</Label>
                        <Input
                          placeholder="R$ 0,00"
                          value={custo.valor}
                          onChange={(e) => updateCusto(idx, 'valor', e.target.value)}
                          className="text-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Data pagamento *</Label>
                        <Input
                          type="date"
                          value={custo.data_pagamento}
                          onChange={(e) => updateCusto(idx, 'data_pagamento', e.target.value)}
                          className="text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Descricao</Label>
                        <Input
                          placeholder="Ex: Freelancer design"
                          value={custo.descricao}
                          onChange={(e) => updateCusto(idx, 'descricao', e.target.value)}
                          className="text-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Forma</Label>
                        <select
                          value={custo.forma_pagamento}
                          onChange={(e) => updateCusto(idx, 'forma_pagamento', e.target.value)}
                          className="w-full rounded-md border px-2 py-1.5 text-sm"
                        >
                          {FORMAS.map(f => (
                            <option key={f.value} value={f.value}>{f.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ))}

                <Button type="button" variant="outline" size="sm" className="gap-1 text-xs" onClick={addCusto}>
                  <Plus className="h-3 w-3" />
                  Adicionar outro custo
                </Button>

                {totalCustos > 0 && (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 p-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-amber-700">Total custos efetivos:</span>
                      <span className="font-bold font-mono text-amber-800">{formatBRL(totalCustos)}</span>
                    </div>
                    <div className="flex justify-between text-xs text-amber-600 mt-1">
                      <span>Margem interna restante:</span>
                      <span className="font-mono">{formatBRL(Math.max(totalRealizado - totalCustos, 0))}</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {erro && (
            <p className="text-sm text-red-600 bg-red-50 rounded-lg p-2">{erro}</p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => { resetState(); onOpenChange(false) }}>
            Cancelar
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={baixaDireta.isPending || createContaPagar.isPending || createCredito.isPending}
            className="bg-teal-600 hover:bg-teal-700"
          >
            {(baixaDireta.isPending || createContaPagar.isPending || createCredito.isPending) && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            Confirmar Baixa Direta
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
