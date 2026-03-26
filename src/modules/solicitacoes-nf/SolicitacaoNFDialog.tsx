import { useState, useEffect } from 'react'
import { Plus, Trash2, Loader2 } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { parseBRL, formatBRL } from '@/lib/formatters'

import { useCreateSolicitacaoNF, type ParcelaInsert } from './useSolicitacoesNF'
import { useBusinessUnitsSelect } from '@/modules/contas-a-pagar/useContasPagar'
import { useEmpresasSelect } from '@/modules/empresas/useEmpresas'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  prefill?: {
    bu_id: string
    cliente_id?: string
    projeto_id: string
    descricao?: string
    valorContratado?: number  // centavos
  }
}

interface FormData {
  bu_id: string
  empresa_id: string
  cliente_id: string
  projeto_id: string
  descricao: string
  observacao: string
}

interface ParcelaForm {
  valor: string
  data_vencimento: string
  observacao: string
}

const FORM_INICIAL: FormData = {
  bu_id: '',
  empresa_id: '',
  cliente_id: '',
  projeto_id: '',
  descricao: '',
  observacao: '',
}

const PARCELA_INICIAL: ParcelaForm = {
  valor: '',
  data_vencimento: '',
  observacao: '',
}

function maskBRL(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  const num = parseInt(digits, 10) / 100
  return num.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export default function SolicitacaoNFDialog({ open, onOpenChange, prefill }: Props) {
  const { user } = useAuth()
  const createMutation = useCreateSolicitacaoNF()

  const { data: bus } = useBusinessUnitsSelect()
  const { data: empresas } = useEmpresasSelect()

  const [form, setForm] = useState<FormData>(FORM_INICIAL)
  const [parcelas, setParcelas] = useState<ParcelaForm[]>([{ ...PARCELA_INICIAL }])
  const [erro, setErro] = useState('')

  // Prefill form when dialog opens with prefill data
  useEffect(() => {
    if (open && prefill) {
      setForm({
        bu_id: prefill.bu_id,
        empresa_id: '',
        cliente_id: prefill.cliente_id || '',
        projeto_id: prefill.projeto_id,
        descricao: prefill.descricao || '',
        observacao: '',
      })
      if (prefill.valorContratado && prefill.valorContratado > 0) {
        setParcelas([{
          valor: maskBRL(String(prefill.valorContratado)),
          data_vencimento: '',
          observacao: '',
        }])
      }
    }
  }, [open, prefill])

  // --- Cascading selects ---
  const { data: clientes } = useQuery({
    queryKey: ['clientes-select', form.bu_id],
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from('clientes')
        .select('id, razao_social')
        .order('razao_social')
      return data as { id: string; razao_social: string }[]
    },
    enabled: !!form.bu_id,
  })

  const { data: projetos } = useQuery({
    queryKey: ['projetos-select', form.bu_id, form.cliente_id],
    queryFn: async () => {
      let q = (supabase as any)
        .from('projetos')
        .select('id, nome')
        .eq('bu_id', form.bu_id)
        .or('fechamento_financeiro.is.null,fechamento_financeiro.eq.false')
        .order('nome')
      if (form.cliente_id) q = q.eq('cliente_id', form.cliente_id)
      const { data } = await q
      return data as { id: string; nome: string }[]
    },
    enabled: !!form.bu_id,
  })

  // --- Helpers ---
  function updateField(field: keyof FormData, value: string) {
    setForm((prev) => {
      const next = { ...prev, [field]: value }
      if (field === 'bu_id') {
        next.cliente_id = ''
        next.projeto_id = ''
      }
      if (field === 'cliente_id') {
        next.projeto_id = ''
      }
      return next
    })
  }

  function updateParcela(index: number, field: keyof ParcelaForm, value: string) {
    setParcelas((prev) =>
      prev.map((p, i) =>
        i === index
          ? { ...p, [field]: field === 'valor' ? maskBRL(value) : value }
          : p,
      ),
    )
  }

  function addParcela() {
    setParcelas((prev) => [...prev, { ...PARCELA_INICIAL }])
  }

  function removeParcela(index: number) {
    setParcelas((prev) => prev.filter((_, i) => i !== index))
  }

  const total = parcelas.reduce((acc, p) => acc + parseBRL(p.valor), 0)

  function resetForm() {
    setForm({ ...FORM_INICIAL })
    setParcelas([{ ...PARCELA_INICIAL }])
    setErro('')
  }

  async function handleSubmit() {
    setErro('')
    if (!form.bu_id) {
      setErro('Selecione a BU.')
      return
    }
    if (!form.descricao.trim()) {
      setErro('Informe a descricao dos servicos.')
      return
    }

    // Validate parcelas
    const parcelasValidas: ParcelaInsert[] = []
    for (let i = 0; i < parcelas.length; i++) {
      const p = parcelas[i]
      const valor = parseBRL(p.valor)
      if (valor <= 0) {
        setErro(`Parcela ${i + 1}: informe o valor.`)
        return
      }
      if (!p.data_vencimento) {
        setErro(`Parcela ${i + 1}: informe a data de vencimento.`)
        return
      }
      parcelasValidas.push({
        numero: i + 1,
        valor,
        data_vencimento: p.data_vencimento,
        observacao: p.observacao || undefined,
      })
    }

    const valorTotal = parcelasValidas.reduce((s, p) => s + p.valor, 0)

    await createMutation.mutateAsync({
      solicitacao: {
        bu_id: form.bu_id,
        empresa_id: form.empresa_id || undefined,
        cliente_id: form.cliente_id || undefined,
        projeto_id: form.projeto_id || undefined,
        descricao: form.descricao,
        valor_total: valorTotal,
        observacao: form.observacao || undefined,
        created_by: user?.id,
      },
      parcelas: parcelasValidas,
    })

    resetForm()
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      if (!isOpen) resetForm()
      onOpenChange(isOpen)
    }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nova Solicitacao de NF</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Row 1: BU + Empresa */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>
                BU <span className="text-red-500">*</span>
              </Label>
              <select
                value={form.bu_id}
                onChange={(e) => updateField('bu_id', e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-sm"
                disabled={!!prefill?.bu_id}
              >
                <option value="">Selecione...</option>
                {(bus || []).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nome}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Empresa</Label>
              <select
                value={form.empresa_id}
                onChange={(e) => updateField('empresa_id', e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-sm"
              >
                <option value="">Selecione...</option>
                {(empresas || []).map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.razao_social}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Cliente + Projeto */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Cliente</Label>
              <select
                value={form.cliente_id}
                onChange={(e) => updateField('cliente_id', e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-sm"
                disabled={!form.bu_id || !!prefill?.cliente_id}
              >
                <option value="">Selecione...</option>
                {(clientes || []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.razao_social}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Projeto</Label>
              <select
                value={form.projeto_id}
                onChange={(e) => updateField('projeto_id', e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-sm"
                disabled={!form.bu_id || !!prefill?.projeto_id}
              >
                <option value="">Selecione...</option>
                {(projetos || []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 3: Descricao */}
          <div className="space-y-1">
            <Label>
              Descricao dos servicos <span className="text-red-500">*</span>
            </Label>
            <Textarea
              value={form.descricao}
              onChange={(e) => updateField('descricao', e.target.value)}
              rows={3}
              placeholder="Descreva os servicos prestados..."
            />
          </div>

          {/* Row 4: Observacao geral */}
          <div className="space-y-1">
            <Label>Observacao geral</Label>
            <Textarea
              value={form.observacao}
              onChange={(e) => updateField('observacao', e.target.value)}
              rows={2}
              placeholder="Observacoes adicionais (opcional)"
            />
          </div>

          {/* Parcelas */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Label className="text-base font-semibold">Parcelas</Label>
                <span className="text-sm text-muted-foreground">
                  Total: {formatBRL(total)}
                </span>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addParcela}>
                <Plus className="mr-1 h-4 w-4" />
                Adicionar Parcela
              </Button>
            </div>

            <div className="space-y-2">
              {parcelas.map((parcela, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2 rounded-md border p-2"
                >
                  <span className="w-6 text-center text-sm text-muted-foreground">
                    {index + 1}
                  </span>
                  <div className="flex-1">
                    <Input
                      placeholder="Valor (R$)"
                      value={parcela.valor}
                      onChange={(e) => updateParcela(index, 'valor', e.target.value)}
                    />
                  </div>
                  <div className="flex-1">
                    <Input
                      type="date"
                      value={parcela.data_vencimento}
                      onChange={(e) =>
                        updateParcela(index, 'data_vencimento', e.target.value)
                      }
                    />
                  </div>
                  <div className="flex-1">
                    <Input
                      placeholder="Obs (opcional)"
                      value={parcela.observacao}
                      onChange={(e) =>
                        updateParcela(index, 'observacao', e.target.value)
                      }
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeParcela(index)}
                    disabled={parcelas.length === 1}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* Erro */}
          {erro && (
            <p className="text-sm text-destructive">{erro}</p>
          )}

          {/* Footer */}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                resetForm()
                onOpenChange(false)
              }}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={createMutation.isPending}
            >
              {createMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Criar Solicitacao
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
