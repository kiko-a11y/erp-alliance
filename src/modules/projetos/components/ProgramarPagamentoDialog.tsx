import { useState, useRef, useEffect } from 'react'
import { Loader2, Upload, FileText, X, Receipt, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Checkbox } from '@/components/ui/checkbox'
import { formatBRL, parseBRL } from '@/lib/formatters'
import { calcTotal } from '../useOrcamento'
import type { ProjetoItemOrcamento } from '@/types'
import { useCreateContaPagar, useUploadNF } from '@/modules/contas-a-pagar/useContasPagar'
import { supabase } from '@/lib/supabase'
import { useNFsPendentesByFornecedor } from '@/modules/fiscal/useFiscal'
import { useAuth } from '@/contexts/AuthContext'
import { useCreateContaPagarFontes } from '../useFontesLei'

interface ProgramarPagamentoDialogProps {
  item: ProjetoItemOrcamento | null
  projetoId: string
  buId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface Parcela {
  data: string
  valor: string
}

const FORMAS_PAGAMENTO = [
  { value: 'pix', label: 'PIX' },
  { value: 'ted', label: 'TED' },
  { value: 'boleto', label: 'Boleto' },
  { value: 'gps', label: 'GPS' },
  { value: 'darf', label: 'DARF' },
  { value: 'concessionaria', label: 'Concessionaria' },
]

export default function ProgramarPagamentoDialog({
  item,
  projetoId,
  buId,
  open,
  onOpenChange,
}: ProgramarPagamentoDialogProps) {
  const { user } = useAuth()
  const createContaPagar = useCreateContaPagar()
  const uploadNFMutation = useUploadNF()
  const createCPFontes = useCreateContaPagarFontes()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { data: nfsPendentes } = useNFsPendentesByFornecedor(item?.fornecedor_id || undefined)

  const [form, setForm] = useState({
    forma_pagamento: 'pix',
    numero_nf: '',
    nf_recebida_id: '' as string,
  })
  const [parcelas, setParcelas] = useState<Parcela[]>([{ data: '', valor: '' }])
  const [nfFile, setNfFile] = useState<File | null>(null)
  const [temSaving, setTemSaving] = useState(false)
  const [savingValorStr, setSavingValorStr] = useState('')
  const [fontesValores, setFontesValores] = useState<Record<string, string>>({})

  // Reset ao trocar de item
  useEffect(() => {
    if (item) {
      setTemSaving(item.tem_saving ?? false)
      setSavingValorStr(item.saving_valor ? formatBRL(item.saving_valor) : '')
      // Inicializar fontes com valores alocados
      const fv: Record<string, string> = {}
      if (item.fontes_lei) {
        for (const f of item.fontes_lei) {
          fv[f.projeto_lei_id] = f.valor > 0 ? formatBRL(f.valor) : ''
        }
      }
      setFontesValores(fv)
    } else {
      setTemSaving(false)
      setSavingValorStr('')
      setFontesValores({})
    }
  }, [item?.id])

  if (!item) return null

  const totalRealizado = calcTotal(
    item.qtd_realizado,
    item.dias_realizado,
    item.valor_unitario_realizado
  )

  // Saving calculado dos campos locais
  const savingAmount = temSaving ? (parseBRL(savingValorStr) || 0) : 0

  // Fontes de lei
  const temFontesLei = item.fontes_lei && item.fontes_lei.length > 0
  const totalFontesLei = Object.values(fontesValores).reduce((s, v) => s + parseBRL(v), 0)
  const valorProgramado = Math.max(totalRealizado - savingAmount - totalFontesLei, 0)

  // Soma das parcelas
  const totalParcelas = parcelas.reduce((sum, p) => sum + (p.valor ? parseBRL(p.valor) : 0), 0)
  const temValorPreenchido = parcelas.some(p => p.valor.trim() !== '')
  // Valor total a pagar: soma das parcelas se alguma preenchida, senao valor programado
  const valorPagarTotal = temValorPreenchido ? totalParcelas : valorProgramado

  function addParcela() {
    setParcelas(prev => [...prev, { data: '', valor: '' }])
  }

  function removeParcela(index: number) {
    setParcelas(prev => prev.filter((_, i) => i !== index))
  }

  function updateParcela(index: number, field: keyof Parcela, value: string) {
    setParcelas(prev => prev.map((p, i) => i === index ? { ...p, [field]: value } : p))
  }

  function distribuirIgual() {
    const n = parcelas.length
    if (n <= 0) return
    const valorParcela = Math.floor(valorProgramado / n)
    const resto = valorProgramado - (valorParcela * n)
    setParcelas(prev => prev.map((p, i) => ({
      ...p,
      valor: formatBRL(valorParcela + (i === 0 ? resto : 0)),
    })))
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) setNfFile(file)
  }

  function handleRemoveFile() {
    setNfFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function handleSubmit() {
    if (!item || !user) return

    // Salvar saving no item do orcamento
    await supabase
      .from('projeto_itens_orcamento')
      .update({
        tem_saving: temSaving,
        saving_valor: temSaving ? savingAmount : 0,
      })
      .eq('id', item.id)

    const totalParcelas = parcelas.length
    const basePayload = {
      fornecedor_id: item.fornecedor_id!,
      bu_id: buId,
      projeto_id: projetoId,
      projeto_subgrupo_id: item.subgrupo_id,
      descricao: item.descricao || `Orcamento - ${item.projeto_subgrupos?.nome || 'Item'}`,
      quantidade: Number(item.qtd_realizado),
      valor_unitario: Math.round(
        item.valor_unitario_realizado * Number(item.dias_realizado)
      ),
      numero_nf: form.numero_nf || undefined,
      nf_recebida_id: form.nf_recebida_id || undefined,
      forma_pagamento: form.forma_pagamento,
      item_orcamento_id: item.id,
      created_by: user.id,
    }

    let principalId: string | undefined

    for (let i = 0; i < parcelas.length; i++) {
      const p = parcelas[i]
      const valorParcela = p.valor ? parseBRL(p.valor) : (totalParcelas === 1 ? valorProgramado : 0)

      const result = await createContaPagar.mutateAsync({
        ...basePayload,
        valor: valorParcela,
        data_pagamento_desejada: p.data,
        parcela_numero: totalParcelas > 1 ? i + 1 : undefined,
        parcela_total: totalParcelas > 1 ? totalParcelas : undefined,
        conta_pagar_principal_id: i > 0 ? principalId : undefined,
      })

      // A primeira parcela vira a principal
      if (i === 0 && result?.id) {
        principalId = result.id

        // Upload da nota fiscal apenas na primeira parcela
        if (nfFile) {
          try {
            await uploadNFMutation.mutateAsync({ contaId: result.id, file: nfFile })
          } catch {
            // conta criada com sucesso, erro no upload nao bloqueia
          }
        }
      }

      // Criar breakdown de fontes de pagamento
      if (result?.id && temFontesLei && totalFontesLei > 0) {
        const fontesPagamento: { projeto_lei_id: string | null; valor: number }[] = []
        // Fontes de lei
        for (const fonte of item.fontes_lei!) {
          const valorFonte = parseBRL(fontesValores[fonte.projeto_lei_id] || '')
          if (valorFonte > 0) {
            // Proporcional à parcela se houver múltiplas
            const prop = totalParcelas > 1 ? valorFonte / totalParcelas : valorFonte
            fontesPagamento.push({ projeto_lei_id: fonte.projeto_lei_id, valor: Math.round(prop) })
          }
        }
        // naSala proprio (restante)
        const totalLeiParcela = fontesPagamento.reduce((s, f) => s + f.valor, 0)
        const nasalaParcela = valorParcela - totalLeiParcela
        if (nasalaParcela > 0) {
          fontesPagamento.push({ projeto_lei_id: null, valor: nasalaParcela })
        }
        await createCPFontes.mutateAsync({ contaPagarId: result.id, fontes: fontesPagamento })
      }
    }

    onOpenChange(false)
    setForm({ forma_pagamento: 'pix', numero_nf: '', nf_recebida_id: '' })
    setParcelas([{ data: '', valor: '' }])
    setNfFile(null)
    setFontesValores({})
  }

  const saving = createContaPagar.isPending || uploadNFMutation.isPending
  const todasDatasPreenchidas = parcelas.every(p => !!p.data)
  const canSubmit = todasDatasPreenchidas && !!form.forma_pagamento && valorPagarTotal > 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Programar Pagamento</DialogTitle>
          <DialogDescription>
            Criar conta a pagar a partir do realizado deste item.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Info readonly */}
          <div className="rounded-lg bg-slate-50 p-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Fornecedor</span>
              <span className="font-medium text-slate-700">
                {item.fornecedores?.razao_social || '-'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Subgrupo</span>
              <span className="font-medium text-slate-700">
                {item.projeto_subgrupos?.nome || '-'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Descricao</span>
              <span className="font-medium text-slate-700">
                {item.descricao || '-'}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 mt-2">
              <span className="text-slate-500">Valor Total Realizado</span>
              <span className="font-bold text-emerald-700 font-mono">
                {formatBRL(totalRealizado)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-slate-400">
              <span>
                {item.qtd_realizado} x {item.dias_realizado} dias x{' '}
                {formatBRL(item.valor_unitario_realizado)}
              </span>
            </div>
          </div>

          {/* Fontes de Lei */}
          {temFontesLei && (
            <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 space-y-2">
              <p className="text-sm font-medium text-blue-700">Fontes de Lei de Incentivo</p>
              <p className="text-xs text-blue-600">
                Defina quanto deste pagamento sai de cada projeto de lei. O restante sera pago pela naSala.
              </p>
              {item.fontes_lei!.map((fonte) => (
                <div key={fonte.projeto_lei_id} className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate">{fonte.projetos_lei?.nome || '—'}</p>
                    <p className="text-[10px] text-blue-500">
                      Alocado: {formatBRL(fonte.valor)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 w-32">
                    <span className="text-xs text-slate-400">R$</span>
                    <Input
                      value={fontesValores[fonte.projeto_lei_id] || ''}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '')
                        const masked = digits ? (parseInt(digits, 10) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''
                        setFontesValores(prev => ({ ...prev, [fonte.projeto_lei_id]: masked }))
                      }}
                      placeholder="0,00"
                      className="text-right font-mono text-sm h-8"
                    />
                  </div>
                </div>
              ))}
              <div className="flex justify-between text-xs border-t border-blue-200 pt-2 mt-1">
                <span className="text-blue-600">Total Lei</span>
                <span className="font-mono font-bold text-blue-700">{formatBRL(totalFontesLei)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-600">naSala (proprio)</span>
                <span className="font-mono font-bold text-slate-700">{formatBRL(valorProgramado)}</span>
              </div>
            </div>
          )}

          {/* Saving */}
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <Checkbox
                id="tem_saving"
                checked={temSaving}
                onCheckedChange={(checked) => {
                  setTemSaving(!!checked)
                  if (!checked) setSavingValorStr('')
                }}
              />
              <label htmlFor="tem_saving" className="text-sm font-medium text-emerald-700 cursor-pointer">
                Este pagamento tem saving?
              </label>
            </div>

            {temSaving && (
              <div className="space-y-2 pt-1">
                <div className="space-y-1">
                  <Label className="text-xs text-emerald-600">Valor do saving</Label>
                  <Input
                    type="text"
                    value={savingValorStr}
                    onChange={(e) => setSavingValorStr(e.target.value)}
                    placeholder="R$ 0,00"
                    className="border-emerald-300 focus:border-emerald-500"
                  />
                </div>
                {savingAmount > 0 && (
                  <div className="flex justify-between text-sm pt-1 border-t border-emerald-200">
                    <span className="text-emerald-700">Saving: <strong className="font-mono">- {formatBRL(savingAmount)}</strong></span>
                    <span className="text-emerald-800 font-bold font-mono">
                      A pagar: {formatBRL(valorProgramado)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* NFs pendentes do fornecedor */}
          {nfsPendentes && nfsPendentes.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Receipt className="h-3.5 w-3.5 text-blue-600" />
                <Label className="text-xs text-blue-700">
                  {nfsPendentes.length} NF(s) pendente(s) deste fornecedor
                </Label>
              </div>
              <div className="max-h-32 overflow-y-auto space-y-1.5">
                {nfsPendentes.map((nfp: any) => (
                  <button
                    key={nfp.id}
                    type="button"
                    className="w-full flex items-center justify-between rounded-md border border-slate-200 px-2.5 py-2 text-left hover:bg-blue-50 hover:border-blue-300 transition-colors text-sm"
                    onClick={() => {
                      setForm(f => ({
                        ...f,
                        numero_nf: nfp.numero_nf || '',
                        nf_recebida_id: nfp.id,
                      }))
                    }}
                  >
                    <div>
                      <span className="font-medium">NF {nfp.numero_nf || '—'}</span>
                      <span className="text-xs text-muted-foreground ml-2">{nfp.data_emissao || ''}</span>
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-700">
                      {formatBRL(nfp.valor || 0)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Parcelas */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium">
                {parcelas.length > 1 ? `Parcelas (${parcelas.length}x)` : 'Data e Valor do Pagamento'}
              </Label>
              <div className="flex items-center gap-1.5">
                {parcelas.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-blue-600 hover:text-blue-700"
                    onClick={distribuirIgual}
                  >
                    Dividir igual
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs gap-1"
                  onClick={addParcela}
                >
                  <Plus className="h-3 w-3" />
                  Parcela
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              {parcelas.map((p, i) => (
                <div key={i} className="flex items-center gap-2">
                  {parcelas.length > 1 && (
                    <span className="text-xs text-slate-400 font-medium w-5 shrink-0 text-center">
                      {i + 1}.
                    </span>
                  )}
                  <Input
                    type="date"
                    value={p.data}
                    onChange={(e) => updateParcela(i, 'data', e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                    className="flex-1"
                    placeholder="Data *"
                  />
                  <Input
                    type="text"
                    value={p.valor}
                    onChange={(e) => updateParcela(i, 'valor', e.target.value)}
                    placeholder={parcelas.length === 1
                      ? formatBRL(valorProgramado) + (savingAmount > 0 ? ' (com saving)' : ' (total)')
                      : 'Valor'
                    }
                    className="flex-1"
                  />
                  {parcelas.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-slate-400 hover:text-red-500 shrink-0"
                      onClick={() => removeParcela(i)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              ))}
            </div>

            {parcelas.length === 1 && (
              <p className="text-[11px] text-slate-400">
                Deixe o valor vazio para pagar o total. Clique em "+ Parcela" para parcelar.
              </p>
            )}

            {/* Resumo das parcelas */}
            {parcelas.length > 1 && temValorPreenchido && (
              <div className="rounded-md bg-slate-50 px-3 py-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Soma das parcelas</span>
                  <span className={`font-mono font-bold ${
                    Math.abs(totalParcelas - valorProgramado) <= 1
                      ? 'text-emerald-700'
                      : 'text-amber-600'
                  }`}>
                    {formatBRL(totalParcelas)}
                  </span>
                </div>
                {Math.abs(totalParcelas - valorProgramado) > 1 && (
                  <p className="text-[11px] text-amber-500 mt-1">
                    Diferenca de {formatBRL(Math.abs(totalParcelas - valorProgramado))} em relacao ao valor a programar ({formatBRL(valorProgramado)})
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Forma pagamento */}
          <div className="space-y-1.5">
            <Label>Forma de Pagamento *</Label>
            <Select
              value={form.forma_pagamento}
              onValueChange={(v) =>
                setForm((f) => ({ ...f, forma_pagamento: v }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione..." />
              </SelectTrigger>
              <SelectContent>
                {FORMAS_PAGAMENTO.map((fp) => (
                  <SelectItem key={fp.value} value={fp.value}>
                    {fp.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Numero da NF */}
          <div className="space-y-1.5">
            <Label htmlFor="numero_nf">Numero da Nota Fiscal</Label>
            <Input
              id="numero_nf"
              type="text"
              placeholder="Ex: 12345"
              value={form.numero_nf}
              onChange={(e) =>
                setForm((f) => ({ ...f, numero_nf: e.target.value }))
              }
            />
          </div>

          {/* Upload NF */}
          <div className="space-y-1.5">
            <Label>Anexar Nota Fiscal</Label>
            {nfFile ? (
              <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                <FileText className="h-4 w-4 text-blue-500 shrink-0" />
                <span className="text-sm text-slate-700 truncate flex-1">
                  {nfFile.name}
                </span>
                <span className="text-xs text-slate-400 shrink-0">
                  {(nfFile.size / 1024).toFixed(0)} KB
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-slate-400 hover:text-red-500"
                  onClick={handleRemoveFile}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : (
              <div
                className="flex items-center justify-center gap-2 rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-3 cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 transition-colors"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-4 w-4 text-slate-400" />
                <span className="text-sm text-slate-500">
                  Clique para selecionar arquivo
                </span>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.xml"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!canSubmit || saving}
          >
            {saving && (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            )}
            {parcelas.length > 1
              ? `Programar ${parcelas.length} Parcelas`
              : 'Programar Pagamento'
            }
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
