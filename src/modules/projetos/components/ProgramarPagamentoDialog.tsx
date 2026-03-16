import { useState, useRef } from 'react'
import { Loader2, Upload, FileText, X, Receipt } from 'lucide-react'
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
import { formatBRL, parseBRL } from '@/lib/formatters'
import { calcTotal } from '../useOrcamento'
import { calcSaving } from '../nscoCalc'
import type { ProjetoItemOrcamento } from '@/types'
import { useCreateContaPagar, useUploadNF } from '@/modules/contas-a-pagar/useContasPagar'
import { useNFsPendentesByFornecedor } from '@/modules/fiscal/useFiscal'
import { useAuth } from '@/contexts/AuthContext'

interface ProgramarPagamentoDialogProps {
  item: ProjetoItemOrcamento | null
  projetoId: string
  buId: string
  open: boolean
  onOpenChange: (open: boolean) => void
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
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { data: nfsPendentes } = useNFsPendentesByFornecedor(item?.fornecedor_id || undefined)

  const [form, setForm] = useState({
    data_pagamento_desejada: '',
    forma_pagamento: 'pix',
    valor_parcial: '',
    numero_nf: '',
    nf_recebida_id: '' as string,
  })
  const [nfFile, setNfFile] = useState<File | null>(null)

  if (!item) return null

  const totalRealizado = calcTotal(
    item.qtd_realizado,
    item.dias_realizado,
    item.valor_unitario_realizado
  )

  // Saving: se tem saving, o valor programado é total - saving
  const { valorProgramado, savingAmount } = calcSaving(
    totalRealizado,
    item.tem_saving,
    item.saving_valor
  )

  // Valor a pagar: parcial se preenchido, senao valor programado (já com saving descontado)
  const valorPagar = form.valor_parcial ? parseBRL(form.valor_parcial) : valorProgramado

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

    const result = await createContaPagar.mutateAsync({
      fornecedor_id: item.fornecedor_id!,
      bu_id: buId,
      projeto_id: projetoId,
      projeto_subgrupo_id: item.subgrupo_id,
      descricao: item.descricao || `Orcamento - ${item.projeto_subgrupos?.nome || 'Item'}`,
      valor: valorPagar,
      quantidade: Number(item.qtd_realizado),
      valor_unitario: Math.round(
        item.valor_unitario_realizado * Number(item.dias_realizado)
      ),
      numero_nf: form.numero_nf || undefined,
      nf_recebida_id: form.nf_recebida_id || undefined,
      data_pagamento_desejada: form.data_pagamento_desejada,
      forma_pagamento: form.forma_pagamento,
      item_orcamento_id: item.id,
      created_by: user.id,
    })

    // Upload da nota fiscal se houver
    if (nfFile && result?.id) {
      try {
        await uploadNFMutation.mutateAsync({ contaId: result.id, file: nfFile })
      } catch {
        // conta criada com sucesso, erro no upload nao bloqueia
      }
    }

    onOpenChange(false)
    setForm({ data_pagamento_desejada: '', forma_pagamento: 'pix', valor_parcial: '', numero_nf: '', nf_recebida_id: '' })
    setNfFile(null)
  }

  const saving = createContaPagar.isPending || uploadNFMutation.isPending
  const canSubmit =
    !!form.data_pagamento_desejada && !!form.forma_pagamento && valorPagar > 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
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

          {/* Saving info */}
          {savingAmount > 0 && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-emerald-700 font-medium">Saving</span>
                <span className="font-bold text-emerald-700 font-mono">
                  - {formatBRL(savingAmount)}
                </span>
              </div>
              <div className="flex justify-between border-t border-emerald-200 pt-1.5">
                <span className="text-emerald-700 font-medium">Valor a Programar</span>
                <span className="font-bold text-emerald-800 font-mono">
                  {formatBRL(valorProgramado)}
                </span>
              </div>
              {item.saving_fornecedor_recebe && (
                <p className="text-xs text-emerald-600 mt-1">
                  Fornecedor recebe direto do cliente. Saving fica como credito para a naSala.
                </p>
              )}
            </div>
          )}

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

          {/* Valor do pagamento (parcial) */}
          <div className="space-y-1.5">
            <Label htmlFor="valor_parcial">Valor do Pagamento</Label>
            <Input
              id="valor_parcial"
              type="text"
              placeholder={formatBRL(valorProgramado) + (savingAmount > 0 ? ' (com saving)' : ' (total)')}
              value={form.valor_parcial}
              onChange={(e) =>
                setForm((f) => ({ ...f, valor_parcial: e.target.value }))
              }
            />
            <p className="text-[11px] text-slate-400">
              Deixe vazio para pagar o total. Preencha para pagamento parcial.
            </p>
            {form.valor_parcial && valorPagar > 0 && valorPagar !== totalRealizado && (
              <p className="text-xs text-amber-600 font-medium">
                Pagamento parcial: {formatBRL(valorPagar)} de {formatBRL(totalRealizado)}
              </p>
            )}
          </div>

          {/* Data pagamento */}
          <div className="space-y-1.5">
            <Label htmlFor="data_pagamento">Data de Pagamento Desejada *</Label>
            <Input
              id="data_pagamento"
              type="date"
              value={form.data_pagamento_desejada}
              onChange={(e) =>
                setForm((f) => ({ ...f, data_pagamento_desejada: e.target.value }))
              }
            />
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
            Programar Pagamento
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
