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
import { Switch } from '@/components/ui/switch'
import { formatBRL, parseBRL } from '@/lib/formatters'
import { calcTotal } from '../useOrcamento'
import type { ProjetoItemOrcamento } from '@/types'
import { useCreateContaPagar, useUploadNF } from '@/modules/contas-a-pagar/useContasPagar'
import { supabase } from '@/lib/supabase'
import { useNFsPendentesByFornecedor } from '@/modules/fiscal/useFiscal'
import { useAuth } from '@/contexts/AuthContext'
import { useCreateContaPagarFontes } from '../useFontesLei'
import { parseNFeXML, type NFDataExtended } from '@/lib/parseNFeXML'

interface ProgramarPagamentoDialogProps {
  items: ProjetoItemOrcamento[]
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

// Alíquotas de retenção padrão (Lei 10.833/2003)
// Na prática, PIS/COFINS/CSLL/IRRF sobre serviços são fixos, não mudam por regime
// O regime do fornecedor define se retém ou não (Simples/MEI = não retém federais)
const ALIQUOTAS_RETENCAO = {
  irrf: 1.5,
  pis: 0.65,
  cofins: 3.0,
  csll: 1.0,
}

export default function ProgramarPagamentoDialog({
  items,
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
  const { data: nfsPendentes } = useNFsPendentesByFornecedor(items[0]?.fornecedor_id || undefined)

  const [form, setForm] = useState({
    forma_pagamento: 'pix',
    numero_nf: '',
    nf_recebida_id: '' as string,
  })
  const [parcelas, setParcelas] = useState<Parcela[]>([{ data: '', valor: '' }])
  const [nfFile, setNfFile] = useState<File | null>(null)
  const [temSaving, setTemSaving] = useState(false)
  const [savingValorStr, setSavingValorStr] = useState('')
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [fontesValores, setFontesValores] = useState<Record<string, string>>({})

  // NF XML parsing state
  const [nfData, setNfData] = useState<NFDataExtended | null>(null)

  // Tax retention state
  const [issRetido, setIssRetido] = useState(false)
  const [fornecedorSimples, setFornecedorSimples] = useState(false) // true = Simples/MEI, não retém federais
  const [irrfRetido, setIrrfRetido] = useState(false)
  const [irrfValorStr, setIrrfValorStr] = useState('')
  const [pisRetido, setPisRetido] = useState(false)
  const [pisValorStr, setPisValorStr] = useState('')
  const [cofinsRetido, setCofinsRetido] = useState(false)
  const [cofinsValorStr, setCofinsValorStr] = useState('')
  const [csllRetido, setCsllRetido] = useState(false)
  const [csllValorStr, setCsllValorStr] = useState('')

  // Reset ao trocar de items
  const itemsKey = items.map(i => i.id).join(',')
  useEffect(() => {
    if (items.length > 0) {
      // For saving, use first item values (bulk: will apply to all)
      const first = items[0]
      setTemSaving(first.tem_saving ?? false)
      setSavingValorStr(first.saving_valor ? formatBRL(first.saving_valor) : '')
      // Inicializar fontes com valores alocados (merge across all items)
      const fv: Record<string, string> = {}
      for (const item of items) {
        if (item.fontes_lei) {
          for (const f of item.fontes_lei) {
            if (!fv[f.projeto_lei_id]) {
              fv[f.projeto_lei_id] = f.valor > 0 ? formatBRL(f.valor) : ''
            } else if (f.valor > 0) {
              // Sum values from multiple items for same fonte
              const existing = parseBRL(fv[f.projeto_lei_id])
              fv[f.projeto_lei_id] = formatBRL(existing + f.valor)
            }
          }
        }
      }
      setFontesValores(fv)
    } else {
      setTemSaving(false)
      setSavingValorStr('')
      setFontesValores({})
    }
    // Reset tax state
    setNfData(null)
    setIssRetido(false)
    setFornecedorSimples(false)
    setIrrfRetido(false)
    setIrrfValorStr('')
    setPisRetido(false)
    setPisValorStr('')
    setCofinsRetido(false)
    setCofinsValorStr('')
    setCsllRetido(false)
    setCsllValorStr('')
    // Reset form
    setForm({ forma_pagamento: 'pix', numero_nf: '', nf_recebida_id: '' })
    setParcelas([{ data: '', valor: '' }])
    setNfFile(null)
    // Buscar regime tributário do fornecedor
    const fornId = items[0]?.fornecedor_id
    if (fornId) {
      (supabase as any)
        .from('fornecedores')
        .select('regime_tributario')
        .eq('id', fornId)
        .single()
        .then(({ data }: any) => {
          if (data?.regime_tributario) {
            const isSimples = ['simples', 'mei'].includes(data.regime_tributario)
            setFornecedorSimples(isSimples)
          }
        })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey])

  if (items.length === 0) return null

  const item = items[0] // Reference item for fornecedor, subgrupo, etc.

  // Compute totalRealizado as sum of all items
  const totalRealizado = items.reduce(
    (sum, it) => sum + calcTotal(it.qtd_realizado, it.dias_realizado, it.valor_unitario_realizado),
    0
  )

  // Saving calculado dos campos locais
  const savingAmount = temSaving ? (parseBRL(savingValorStr) || 0) : 0

  // Fontes de lei - merge across all items
  const allFontesLei = items.flatMap(it => it.fontes_lei ?? [])
  // Deduplicate by projeto_lei_id, keeping the first occurrence for display
  const uniqueFontesMap = new Map<string, typeof allFontesLei[number]>()
  for (const f of allFontesLei) {
    if (!uniqueFontesMap.has(f.projeto_lei_id)) {
      uniqueFontesMap.set(f.projeto_lei_id, f)
    }
  }
  const mergedFontesLei = Array.from(uniqueFontesMap.values())
  const temFontesLei = mergedFontesLei.length > 0
  const totalFontesLei = Object.values(fontesValores).reduce((s, v) => s + parseBRL(v), 0)

  // Tax retentions
  const totalRetencoes =
    (issRetido && nfData?.iss_valor ? nfData.iss_valor : 0) +
    (irrfRetido ? parseBRL(irrfValorStr) : 0) +
    (pisRetido ? parseBRL(pisValorStr) : 0) +
    (cofinsRetido ? parseBRL(cofinsValorStr) : 0) +
    (csllRetido ? parseBRL(csllValorStr) : 0)

  const valorProgramado = Math.max(totalRealizado - savingAmount - totalFontesLei - totalRetencoes, 0)

  // Soma das parcelas
  const totalParcelas = parcelas.reduce((sum, p) => sum + (p.valor ? parseBRL(p.valor) : 0), 0)
  const temValorPreenchido = parcelas.some(p => p.valor.trim() !== '')
  // Valor total a pagar: soma das parcelas se alguma preenchida, senao valor programado
  const valorPagarTotal = temValorPreenchido ? totalParcelas : valorProgramado

  function calcRetencao(aliquota: number): string {
    const val = Math.round(totalRealizado * aliquota / 100)
    return formatBRL(val)
  }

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

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setNfFile(file)

    // If XML, parse it
    if (file.name.toLowerCase().endsWith('.xml')) {
      try {
        const xmlText = await file.text()
        const parsed = parseNFeXML(xmlText)
        if (parsed) {
          setNfData(parsed)
          // Auto-fill numero_nf
          if (parsed.numero_nf) {
            setForm(f => ({ ...f, numero_nf: parsed.numero_nf || f.numero_nf }))
          }
          // Auto-fill ISS (retém independente do regime)
          if (parsed.iss_retido && parsed.iss_valor) {
            setIssRetido(true)
          }

          // Buscar regime do fornecedor AGORA (não depender do state assíncrono)
          let isSimples = fornecedorSimples
          const fornId = item.fornecedor_id
          if (fornId) {
            try {
              const { data: fornData } = await (supabase as any)
                .from('fornecedores')
                .select('regime_tributario')
                .eq('id', fornId)
                .single()
              if (fornData?.regime_tributario) {
                isSimples = ['simples', 'mei'].includes(fornData.regime_tributario)
                setFornecedorSimples(isSimples)
              }
            } catch {
              // silencioso
            }
          }

          // Impostos federais: só retém se fornecedor NÃO é Simples/MEI
          if (!isSimples) {
            if (parsed.irrf_valor && parsed.irrf_valor > 0) {
              setIrrfRetido(true)
              setIrrfValorStr(formatBRL(parsed.irrf_valor))
            }
            if (parsed.pis_valor && parsed.pis_valor > 0) {
              setPisRetido(true)
              setPisValorStr(formatBRL(parsed.pis_valor))
            }
            if (parsed.cofins_valor && parsed.cofins_valor > 0) {
              setCofinsRetido(true)
              setCofinsValorStr(formatBRL(parsed.cofins_valor))
            }
            if (parsed.csll_valor && parsed.csll_valor > 0) {
              setCsllRetido(true)
              setCsllValorStr(formatBRL(parsed.csll_valor))
            }
          }
        }
      } catch {
        // XML parse failed, just use file as attachment
      }
    }
  }

  function handleRemoveFile() {
    setNfFile(null)
    setNfData(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
    // Reset tax state when removing NF
    setIssRetido(false)
    setIrrfRetido(false)
    setIrrfValorStr('')
    setPisRetido(false)
    setPisValorStr('')
    setCofinsRetido(false)
    setCofinsValorStr('')
    setCsllRetido(false)
    setCsllValorStr('')
  }

  async function handleSubmit() {
    if (items.length === 0 || !user) return
    setSubmitError(null)

    try {
    // Salvar saving em TODOS os items do orcamento
    for (const it of items) {
      await supabase
        .from('projeto_itens_orcamento')
        .update({
          tem_saving: temSaving,
          saving_valor: temSaving ? savingAmount : 0,
        })
        .eq('id', it.id)
    }

    const totalParcelasCount = parcelas.length

    // Build description for combined items
    const descricao = items.length > 1
      ? items.map(it => it.descricao || it.projeto_subgrupos?.nome || 'Item').join(' + ')
      : item.descricao || `Orcamento - ${item.projeto_subgrupos?.nome || 'Item'}`

    const basePayload = {
      fornecedor_id: item.fornecedor_id!,
      bu_id: buId,
      projeto_id: projetoId,
      projeto_subgrupo_id: item.subgrupo_id,
      descricao,
      quantidade: items.length === 1 ? Number(item.qtd_realizado) : 1,
      valor_unitario: items.length === 1
        ? Math.round(item.valor_unitario_realizado * Number(item.dias_realizado))
        : totalRealizado,
      numero_nf: form.numero_nf || undefined,
      nf_recebida_id: form.nf_recebida_id || undefined,
      forma_pagamento: form.forma_pagamento,
      item_orcamento_id: item.id,
      created_by: user.id,
    }

    let principalId: string | undefined

    for (let i = 0; i < parcelas.length; i++) {
      const p = parcelas[i]
      const valorParcela = p.valor ? parseBRL(p.valor) : (totalParcelasCount === 1 ? valorProgramado : 0)

      const result = await createContaPagar.mutateAsync({
        ...basePayload,
        valor: valorParcela,
        data_pagamento_desejada: p.data,
        parcela_numero: totalParcelasCount > 1 ? i + 1 : undefined,
        parcela_total: totalParcelasCount > 1 ? totalParcelasCount : undefined,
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
        for (const fonte of mergedFontesLei) {
          const valorFonte = parseBRL(fontesValores[fonte.projeto_lei_id] || '')
          if (valorFonte > 0) {
            // Proporcional à parcela se houver múltiplas
            const prop = totalParcelasCount > 1 ? valorFonte / totalParcelasCount : valorFonte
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

    // Build DARF list for tax retentions
    const darfs: { tipo: string; label: string; valor: number }[] = []
    if (issRetido && nfData?.iss_valor && nfData.iss_valor > 0)
      darfs.push({ tipo: 'iss_municipio', label: 'ISS', valor: nfData.iss_valor })
    if (irrfRetido) {
      const v = parseBRL(irrfValorStr)
      if (v > 0) darfs.push({ tipo: 'irrf', label: 'IRRF', valor: v })
    }
    if (pisRetido) {
      const v = parseBRL(pisValorStr)
      if (v > 0) darfs.push({ tipo: 'pis', label: 'PIS', valor: v })
    }
    if (cofinsRetido) {
      const v = parseBRL(cofinsValorStr)
      if (v > 0) darfs.push({ tipo: 'cofins', label: 'COFINS', valor: v })
    }
    if (csllRetido) {
      const v = parseBRL(csllValorStr)
      if (v > 0) darfs.push({ tipo: 'csll', label: 'CSLL', valor: v })
    }

    for (const darf of darfs) {
      await createContaPagar.mutateAsync({
        fornecedor_id: item.fornecedor_id!,
        bu_id: buId,
        projeto_id: projetoId,
        projeto_subgrupo_id: item.subgrupo_id,
        descricao: `${darf.label} Retido - ${item.descricao || 'Orcamento'}`,
        valor: darf.valor,
        valor_unitario: darf.valor,
        quantidade: 1,
        data_pagamento_desejada: parcelas[0].data,
        forma_pagamento: 'darf',
        tipo_retencao: darf.tipo,
        conta_pagar_principal_id: principalId!,
        created_by: user.id,
      })
    }

    onOpenChange(false)
    setForm({ forma_pagamento: 'pix', numero_nf: '', nf_recebida_id: '' })
    setParcelas([{ data: '', valor: '' }])
    setNfFile(null)
    setNfData(null)
    setFontesValores({})
    // Reset tax state
    setIssRetido(false)
    setIrrfRetido(false)
    setIrrfValorStr('')
    setPisRetido(false)
    setPisValorStr('')
    setCofinsRetido(false)
    setCofinsValorStr('')
    setCsllRetido(false)
    setCsllValorStr('')
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Erro ao programar pagamento.')
    }
  }

  const saving = createContaPagar.isPending || uploadNFMutation.isPending
  const todasDatasPreenchidas = parcelas.every(p => !!p.data)
  const canSubmit = todasDatasPreenchidas && !!form.forma_pagamento && valorPagarTotal > 0

  const showTaxSection = nfData !== null || issRetido || irrfRetido || pisRetido || cofinsRetido || csllRetido

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      if (!isOpen) {
        // Reset all state when dialog is dismissed via overlay/ESC
        setForm({ forma_pagamento: 'pix', numero_nf: '', nf_recebida_id: '' })
        setParcelas([{ data: '', valor: '' }])
        setNfFile(null)
        setNfData(null)
        setTemSaving(false)
        setSavingValorStr('')
        setFontesValores({})
        setIssRetido(false)
        setFornecedorSimples(false)
        setIrrfRetido(false)
        setIrrfValorStr('')
        setPisRetido(false)
        setPisValorStr('')
        setCofinsRetido(false)
        setCofinsValorStr('')
        setCsllRetido(false)
        setCsllValorStr('')
      }
      onOpenChange(isOpen)
    }}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Programar Pagamento</DialogTitle>
          <DialogDescription>
            {items.length > 1
              ? `Criar conta a pagar combinando ${items.length} itens selecionados.`
              : 'Criar conta a pagar a partir do realizado deste item.'}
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

            {items.length === 1 ? (
              <>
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
              </>
            ) : (
              <div className="space-y-1 border-t border-slate-200 pt-2 mt-1">
                <p className="text-xs text-slate-500 font-medium">{items.length} itens selecionados:</p>
                <ul className="space-y-0.5 max-h-24 overflow-y-auto">
                  {items.map(it => {
                    const val = calcTotal(it.qtd_realizado, it.dias_realizado, it.valor_unitario_realizado)
                    return (
                      <li key={it.id} className="flex justify-between text-xs">
                        <span className="text-slate-600 truncate flex-1 mr-2">
                          {it.descricao || it.projeto_subgrupos?.nome || 'Item'}
                        </span>
                        <span className="font-mono text-slate-700 shrink-0">{formatBRL(val)}</span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}

            <div className="flex justify-between border-t border-slate-200 pt-2 mt-2">
              <span className="text-slate-500">Valor Total Realizado</span>
              <span className="font-bold text-emerald-700 font-mono">
                {formatBRL(totalRealizado)}
              </span>
            </div>
            {items.length === 1 && (
              <div className="flex justify-between text-xs text-slate-400">
                <span>
                  {item.qtd_realizado} x {item.dias_realizado} dias x{' '}
                  {formatBRL(item.valor_unitario_realizado)}
                </span>
              </div>
            )}
          </div>

          {/* Fontes de Lei */}
          {temFontesLei && (
            <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 space-y-2">
              <p className="text-sm font-medium text-blue-700">Fontes de Lei de Incentivo</p>
              <p className="text-xs text-blue-600">
                Defina quanto deste pagamento sai de cada projeto de lei. O restante sera pago pela naSala.
              </p>
              {mergedFontesLei.map((fonte) => (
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
                {nfsPendentes.map((nfp: Record<string, unknown>) => (
                  <button
                    key={nfp.id as string}
                    type="button"
                    className="w-full flex items-center justify-between rounded-md border border-slate-200 px-2.5 py-2 text-left hover:bg-blue-50 hover:border-blue-300 transition-colors text-sm"
                    onClick={() => {
                      setForm(f => ({
                        ...f,
                        numero_nf: (nfp.numero_nf as string) || '',
                        nf_recebida_id: nfp.id as string,
                      }))
                    }}
                  >
                    <div>
                      <span className="font-medium">NF {(nfp.numero_nf as string) || '—'}</span>
                      <span className="text-xs text-muted-foreground ml-2">{(nfp.data_emissao as string) || ''}</span>
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-700">
                      {formatBRL((nfp.valor as number) || 0)}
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
              accept=".xml"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          {/* Retencoes Tributarias */}
          {showTaxSection && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 space-y-3">
              <p className="text-sm font-medium text-amber-800">Retencoes Tributarias</p>

              {/* Info regime fornecedor */}
              <div className="rounded-md bg-amber-100/50 p-2 text-xs text-amber-700">
                {fornecedorSimples ? (
                  <p>⚠️ Fornecedor <strong>Simples Nacional / MEI</strong> — impostos federais (IRRF, PIS, COFINS, CSLL) nao sao retidos. Apenas ISS pode ser retido se BH→BH.</p>
                ) : (
                  <p>Fornecedor <strong>Lucro Presumido / Real</strong> — aliquotas padrao de retencao aplicadas. Valores editaveis.</p>
                )}
              </div>

              {/* ISS - only for servico */}
              {(nfData?.tipo_nf === 'servico' || nfData?.tipo_nf === 'misto') && nfData?.iss_valor && nfData.iss_valor > 0 && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={issRetido}
                      onCheckedChange={setIssRetido}
                    />
                    <span className="text-xs font-medium text-amber-800">ISS</span>
                    {nfData.iss_aliquota && (
                      <span className="text-[10px] text-amber-600">({nfData.iss_aliquota}%)</span>
                    )}
                  </div>
                  <span className="font-mono text-xs text-amber-800">
                    {formatBRL(nfData.iss_valor)}
                  </span>
                </div>
              )}

              {/* IRRF */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={irrfRetido}
                      onCheckedChange={(checked) => {
                        setIrrfRetido(checked)
                        if (checked && !irrfValorStr) {
                          setIrrfValorStr(calcRetencao(ALIQUOTAS_RETENCAO.irrf))
                        }
                        if (!checked) setIrrfValorStr('')
                      }}
                    />
                    <span className="text-xs font-medium text-amber-800">IRRF</span>
                    <span className="text-[10px] text-amber-600">({ALIQUOTAS_RETENCAO.irrf}%)</span>
                  </div>
                </div>
                {irrfRetido && (
                  <Input
                    type="text"
                    value={irrfValorStr}
                    onChange={(e) => setIrrfValorStr(e.target.value)}
                    placeholder="R$ 0,00"
                    className="h-8 text-xs font-mono"
                  />
                )}
              </div>

              {/* PIS */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={pisRetido}
                      onCheckedChange={(checked) => {
                        setPisRetido(checked)
                        if (checked && !pisValorStr) {
                          setPisValorStr(calcRetencao(ALIQUOTAS_RETENCAO.pis))
                        }
                        if (!checked) setPisValorStr('')
                      }}
                    />
                    <span className="text-xs font-medium text-amber-800">PIS</span>
                    <span className="text-[10px] text-amber-600">({ALIQUOTAS_RETENCAO.pis}%)</span>
                  </div>
                </div>
                {pisRetido && (
                  <Input
                    type="text"
                    value={pisValorStr}
                    onChange={(e) => setPisValorStr(e.target.value)}
                    placeholder="R$ 0,00"
                    className="h-8 text-xs font-mono"
                  />
                )}
              </div>

              {/* COFINS */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={cofinsRetido}
                      onCheckedChange={(checked) => {
                        setCofinsRetido(checked)
                        if (checked && !cofinsValorStr) {
                          setCofinsValorStr(calcRetencao(ALIQUOTAS_RETENCAO.cofins))
                        }
                        if (!checked) setCofinsValorStr('')
                      }}
                    />
                    <span className="text-xs font-medium text-amber-800">COFINS</span>
                    <span className="text-[10px] text-amber-600">({ALIQUOTAS_RETENCAO.cofins}%)</span>
                  </div>
                </div>
                {cofinsRetido && (
                  <Input
                    type="text"
                    value={cofinsValorStr}
                    onChange={(e) => setCofinsValorStr(e.target.value)}
                    placeholder="R$ 0,00"
                    className="h-8 text-xs font-mono"
                  />
                )}
              </div>

              {/* CSLL */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={csllRetido}
                      onCheckedChange={(checked) => {
                        setCsllRetido(checked)
                        if (checked && !csllValorStr) {
                          setCsllValorStr(calcRetencao(ALIQUOTAS_RETENCAO.csll))
                        }
                        if (!checked) setCsllValorStr('')
                      }}
                    />
                    <span className="text-xs font-medium text-amber-800">CSLL</span>
                    <span className="text-[10px] text-amber-600">({ALIQUOTAS_RETENCAO.csll}%)</span>
                  </div>
                </div>
                {csllRetido && (
                  <Input
                    type="text"
                    value={csllValorStr}
                    onChange={(e) => setCsllValorStr(e.target.value)}
                    placeholder="R$ 0,00"
                    className="h-8 text-xs font-mono"
                  />
                )}
              </div>

              {/* Summary */}
              {totalRetencoes > 0 && (
                <div className="border-t border-amber-200 pt-2 space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-amber-700">Total Retencoes</span>
                    <span className="font-mono font-bold text-amber-800">- {formatBRL(totalRetencoes)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-amber-700">Valor Liquido</span>
                    <span className="font-mono font-bold text-emerald-700">{formatBRL(valorProgramado)}</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {submitError && (
          <p className="text-sm text-red-600 px-1">{submitError}</p>
        )}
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
