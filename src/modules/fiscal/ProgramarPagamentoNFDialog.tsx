// ============================================================
// ProgramarPagamentoNFDialog — Programar pagamento a partir de NF
// Suporta rateio em múltiplos projetos.
// Pré-preenche dados da NF, produtor apropria custo no projeto,
// e o sistema auto-gera pagamento com split de ISS quando aplicável.
// ============================================================

import { useState, useEffect, useMemo, useCallback } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/components/ui/use-toast'
import {
  CreditCard,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Building2,
  Landmark,
  Plus,
  Trash2,
} from 'lucide-react'
import { formatBRL, parseBRL } from '@/lib/formatters'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import {
  useBusinessUnitsWithType,
  useClientesByBU,
  useProjetosFiltered,
  useProjetoGruposSelect,
  useCreateContaPagar,
} from '@/modules/contas-a-pagar/useContasPagar'
import { useUpdateNFRecebida } from './useFiscal'
import type { NotaFiscalRecebida, FormaPagamento } from '@/types'
import { useQueryClient } from '@tanstack/react-query'

interface ProgramarPagamentoNFDialogProps {
  nf: NotaFiscalRecebida | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface RateioItem {
  key: number // unique key para React
  buId: string
  clienteId: string
  projetoId: string
  grupoId: string
  subgrupoId: string
  valor: number // centavos
}

const FORMAS_PAGAMENTO: { value: FormaPagamento; label: string }[] = [
  { value: 'boleto', label: 'Boleto' },
  { value: 'ted', label: 'TED' },
  { value: 'pix', label: 'PIX' },
  { value: 'gps', label: 'GPS' },
  { value: 'darf', label: 'DARF' },
  { value: 'concessionaria', label: 'Concessionária' },
]

// ---- Sub-componente: linha de rateio com selects cascading ----

function RateioLine({
  item,
  index,
  total,
  canRemove,
  onChange,
  onRemove,
}: {
  item: RateioItem
  index: number
  total: number
  canRemove: boolean
  onChange: (updated: RateioItem) => void
  onRemove: () => void
}) {
  const { data: bus } = useBusinessUnitsWithType()
  const { data: clientes } = useClientesByBU(item.buId || undefined)
  const { data: projetos } = useProjetosFiltered(item.buId || undefined, item.clienteId || undefined)
  const { data: gruposData } = useProjetoGruposSelect(item.projetoId || undefined)

  const grupos = useMemo(() => gruposData ?? [], [gruposData])
  const subgrupos = useMemo(() => {
    if (!item.grupoId) return []
    const grupo = grupos.find((g: { id: string }) => g.id === item.grupoId)
    return grupo?.subgrupos ?? []
  }, [grupos, item.grupoId])

  const percentual = total > 0 ? ((item.valor / total) * 100).toFixed(1) : '0.0'

  const handleBuChange = (v: string) => {
    onChange({ ...item, buId: v, clienteId: '', projetoId: '', grupoId: '', subgrupoId: '' })
  }
  const handleClienteChange = (v: string) => {
    onChange({ ...item, clienteId: v, projetoId: '', grupoId: '', subgrupoId: '' })
  }
  const handleProjetoChange = (v: string) => {
    onChange({ ...item, projetoId: v, grupoId: '', subgrupoId: '' })
  }
  const handleGrupoChange = (v: string) => {
    onChange({ ...item, grupoId: v, subgrupoId: '' })
  }
  const handleSubgrupoChange = (v: string) => {
    onChange({ ...item, subgrupoId: v })
  }
  const handleValorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '')
    onChange({ ...item, valor: parseInt(raw, 10) || 0 })
  }

  // Formatar centavos para input BRL
  const valorFormatado = (item.valor / 100).toFixed(2).replace('.', ',')

  return (
    <div className="border rounded-lg p-4 space-y-3 relative">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Rateio {index + 1}
        </span>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs">
            {percentual}%
          </Badge>
          {canRemove && (
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-red-500 hover:text-red-700 hover:bg-red-50"
              onClick={onRemove}
              type="button"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* BU + Valor */}
      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2 space-y-1">
          <Label className="text-xs">Unidade de Negócio *</Label>
          <Select value={item.buId} onValueChange={handleBuChange}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="BU" />
            </SelectTrigger>
            <SelectContent>
              {(bus ?? []).map((bu: { id: string; nome: string }) => (
                <SelectItem key={bu.id} value={bu.id}>
                  {bu.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Valor *</Label>
          <div className="relative">
            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">R$</span>
            <Input
              className="h-8 text-xs pl-8 font-mono"
              value={valorFormatado}
              onChange={handleValorChange}
            />
          </div>
        </div>
      </div>

      {/* Cliente (opcional) */}
      {item.buId && (clientes ?? []).length > 0 && (
        <div className="space-y-1">
          <Label className="text-xs">Cliente (filtro opcional)</Label>
          <Select value={item.clienteId} onValueChange={handleClienteChange}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os clientes</SelectItem>
              {(clientes ?? []).map((c: { id: string; razao_social: string }) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.razao_social}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Projeto */}
      {item.buId && (
        <div className="space-y-1">
          <Label className="text-xs">Projeto *</Label>
          <Select value={item.projetoId} onValueChange={handleProjetoChange}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent>
              {(projetos ?? []).map((p: { id: string; nome: string }) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Grupo + Subgrupo */}
      {item.projetoId && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Grupo de Custo *</Label>
            <Select value={item.grupoId} onValueChange={handleGrupoChange}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder="Grupo" />
              </SelectTrigger>
              <SelectContent>
                {grupos.map((g: { id: string; nome: string; numero: number }) => (
                  <SelectItem key={g.id} value={g.id}>
                    {g.numero}. {g.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Subgrupo *</Label>
            <Select value={item.subgrupoId} onValueChange={handleSubgrupoChange}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder="Subgrupo" />
              </SelectTrigger>
              <SelectContent>
                {subgrupos.map((s: { id: string; nome: string }) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
    </div>
  )
}

// ---- Componente principal ----

export function ProgramarPagamentoNFDialog({
  nf,
  open,
  onOpenChange,
}: ProgramarPagamentoNFDialogProps) {
  const { user } = useAuth()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  // ---------- Form State ----------
  const [rateios, setRateios] = useState<RateioItem[]>([])
  const [dataPagamento, setDataPagamento] = useState('')
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento>('ted')
  const [descricao, setDescricao] = useState('')
  const [issRetido, setIssRetido] = useState(false)
  const [regimeTributario, setRegimeTributario] = useState<'presumido' | 'real'>('presumido')
  const [irrfRetido, setIrrfRetido] = useState(false)
  const [irrfValorStr, setIrrfValorStr] = useState('')
  const [pisRetido, setPisRetido] = useState(false)
  const [pisValorStr, setPisValorStr] = useState('')
  const [cofinsRetido, setCofinsRetido] = useState(false)
  const [cofinsValorStr, setCofinsValorStr] = useState('')
  const [csllRetido, setCsllRetido] = useState(false)
  const [csllValorStr, setCsllValorStr] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Alíquotas por regime
  const ALIQUOTAS = {
    presumido: { pis: 0.65, cofins: 3.0, irrf: 1.5, csll: 1.0 },
    real: { pis: 1.65, cofins: 7.6, irrf: 1.5, csll: 1.0 },
  }

  // Auto-cálculo ao mudar regime ou ligar switch
  function calcRetencao(aliquota: number): string {
    const val = Math.round(valorTotal * aliquota / 100)
    return formatBRL(val)
  }

  function recalcularImpostos(regime: 'presumido' | 'real') {
    const aliq = ALIQUOTAS[regime]
    if (irrfRetido) setIrrfValorStr(calcRetencao(aliq.irrf))
    if (pisRetido) setPisValorStr(calcRetencao(aliq.pis))
    if (cofinsRetido) setCofinsValorStr(calcRetencao(aliq.cofins))
    if (csllRetido) setCsllValorStr(calcRetencao(aliq.csll))
  }
  const [nextKey, setNextKey] = useState(1)

  const createContaPagar = useCreateContaPagar()
  const updateNF = useUpdateNFRecebida()

  // ---------- Derivados ----------
  const temISS = !!nf && nf.tipo_nf === 'servico' && !!nf.iss_valor && nf.iss_valor > 0
  const valorTotal = nf?.valor ?? 0
  const issValor = temISS && issRetido ? (nf?.iss_valor ?? 0) : 0
  const irrfValor = irrfRetido ? parseBRL(irrfValorStr) : 0
  const pisValor = pisRetido ? parseBRL(pisValorStr) : 0
  const cofinsValor = cofinsRetido ? parseBRL(cofinsValorStr) : 0
  const csllValor = csllRetido ? parseBRL(csllValorStr) : 0
  const totalRetencoes = issValor + irrfValor + pisValor + cofinsValor + csllValor
  const valorFornecedor = valorTotal - totalRetencoes

  const somaRateios = rateios.reduce((acc, r) => acc + r.valor, 0)
  const diferencaRateio = valorFornecedor - somaRateios
  const rateioBalanceado = Math.abs(diferencaRateio) < 2 // tolerância de 1 centavo por arredondamento

  // ---------- Reset ao abrir ----------
  useEffect(() => {
    if (open && nf) {
      setRateios([{
        key: 0,
        buId: nf.bu_id || '',
        clienteId: '',
        projetoId: nf.projeto_id || '',
        grupoId: '',
        subgrupoId: '',
        valor: (nf.valor ?? 0) - (nf.iss_retido && nf.iss_valor ? nf.iss_valor : 0), // será recalculado via useEffect
      }])
      setNextKey(1)
      setDataPagamento('')
      setFormaPagamento('ted')
      setDescricao(nf.descricao_servico || `NF ${nf.numero_nf || ''} - ${nf.emitente_razao || ''}`.trim())
      setIssRetido(nf.iss_retido ?? false)
      setIrrfRetido(false)
      setIrrfValorStr(nf.irrf_valor ? formatBRL(nf.irrf_valor) : '')
      setPisRetido(false)
      setPisValorStr(nf.pis_valor ? formatBRL(nf.pis_valor) : '')
      setCofinsRetido(false)
      setCofinsValorStr(nf.cofins_valor ? formatBRL(nf.cofins_valor) : '')
      setCsllRetido(false)
      setCsllValorStr(nf.csll_valor ? formatBRL(nf.csll_valor) : '')
      setSubmitting(false)
    }
  }, [open, nf])

  // Atualizar valor do primeiro rateio quando ISS muda (se só tem 1 rateio)
  useEffect(() => {
    if (rateios.length === 1) {
      setRateios(prev => [{
        ...prev[0],
        valor: valorFornecedor,
      }])
    }
  }, [issRetido])

  // ---------- Handlers de Rateio ----------
  const handleRateioChange = useCallback((index: number, updated: RateioItem) => {
    setRateios(prev => prev.map((r, i) => i === index ? updated : r))
  }, [])

  const handleAddRateio = () => {
    setRateios(prev => [
      ...prev,
      {
        key: nextKey,
        buId: '',
        clienteId: '',
        projetoId: '',
        grupoId: '',
        subgrupoId: '',
        valor: Math.max(0, valorFornecedor - somaRateios),
      },
    ])
    setNextKey(k => k + 1)
  }

  const handleRemoveRateio = useCallback((index: number) => {
    setRateios(prev => {
      const next = prev.filter((_, i) => i !== index)
      // Se sobrou só 1, dar o valor total para ele
      if (next.length === 1) {
        next[0] = { ...next[0], valor: valorFornecedor }
      }
      return next
    })
  }, [valorFornecedor])

  // ---------- Validação ----------
  const erros: string[] = []
  if (!dataPagamento) erros.push('Informe a data de pagamento')
  if (!formaPagamento) erros.push('Selecione a forma de pagamento')
  if (!rateioBalanceado) erros.push(`Soma dos rateios (${formatBRL(somaRateios)}) difere do valor (${formatBRL(valorFornecedor)})`)
  for (let i = 0; i < rateios.length; i++) {
    const r = rateios[i]
    if (!r.buId) erros.push(`Rateio ${i + 1}: selecione a BU`)
    if (!r.projetoId) erros.push(`Rateio ${i + 1}: selecione o Projeto`)
    if (!r.subgrupoId) erros.push(`Rateio ${i + 1}: selecione o Subgrupo`)
    if (r.valor <= 0) erros.push(`Rateio ${i + 1}: valor deve ser maior que zero`)
  }
  const isValid = erros.length === 0

  // ---------- Submit ----------
  const handleSubmit = async () => {
    if (!nf || !isValid || !user) return
    setSubmitting(true)

    try {
      let contaPrincipalId: string | null = null

      // Criar uma conta a pagar para cada rateio
      for (let i = 0; i < rateios.length; i++) {
        const r = rateios[i]
        const conta = await createContaPagar.mutateAsync({
          fornecedor_id: nf.fornecedor_id || '',
          bu_id: r.buId,
          projeto_id: r.projetoId,
          projeto_subgrupo_id: r.subgrupoId,
          descricao: rateios.length > 1
            ? `${descricao} [Rateio ${i + 1}/${rateios.length}]`
            : descricao,
          valor: r.valor,
          valor_unitario: r.valor,
          quantidade: 1,
          numero_nf: nf.numero_nf || undefined,
          tipo_item: nf.tipo_nf === 'servico' ? 'servico' : 'produto',
          data_pagamento_desejada: dataPagamento,
          forma_pagamento: formaPagamento,
          nf_recebida_id: nf.id,
          iss_retido: i === 0 ? issRetido : false,
          iss_valor: i === 0 ? issValor : 0,
          created_by: user.id,
        })

        if (i === 0) contaPrincipalId = conta.id
      }

      // Criar DARFs para cada imposto retido
      const darfs: Array<{ tipo: string; label: string; valor: number; isIss?: boolean }> = []
      if (issRetido && issValor > 0) darfs.push({ tipo: 'iss_municipio', label: 'ISS', valor: issValor, isIss: true })
      if (irrfRetido && irrfValor > 0) darfs.push({ tipo: 'irrf', label: 'IRRF', valor: irrfValor })
      if (pisRetido && pisValor > 0) darfs.push({ tipo: 'pis', label: 'PIS', valor: pisValor })
      if (cofinsRetido && cofinsValor > 0) darfs.push({ tipo: 'cofins', label: 'COFINS', valor: cofinsValor })
      if (csllRetido && csllValor > 0) darfs.push({ tipo: 'csll', label: 'CSLL', valor: csllValor })

      for (const darf of darfs) {
        await createContaPagar.mutateAsync({
          fornecedor_id: nf.fornecedor_id || '',
          bu_id: rateios[0].buId,
          projeto_id: rateios[0].projetoId,
          projeto_subgrupo_id: rateios[0].subgrupoId,
          descricao: `${darf.label} Retido - NF ${nf.numero_nf || ''} - ${nf.emitente_razao || ''}`.trim(),
          valor: darf.valor,
          valor_unitario: darf.valor,
          quantidade: 1,
          tipo_item: 'servico',
          data_pagamento_desejada: dataPagamento,
          forma_pagamento: 'darf',
          nf_recebida_id: nf.id,
          is_iss_municipio: darf.isIss ?? false,
          iss_valor: darf.isIss ? darf.valor : 0,
          irrf_retido: darf.tipo === 'irrf',
          irrf_valor: darf.tipo === 'irrf' ? darf.valor : 0,
          pis_retido: darf.tipo === 'pis',
          pis_valor: darf.tipo === 'pis' ? darf.valor : 0,
          cofins_retido: darf.tipo === 'cofins',
          cofins_valor: darf.tipo === 'cofins' ? darf.valor : 0,
          csll_retido: darf.tipo === 'csll',
          csll_valor: darf.tipo === 'csll' ? darf.valor : 0,
          tipo_retencao: darf.tipo,
          conta_pagar_principal_id: contaPrincipalId!,
          created_by: user.id,
        })
      }

      // Atualizar NF → status = 'programada'
      await updateNF.mutateAsync({
        id: nf.id,
        status: 'programada',
        conta_pagar_id: contaPrincipalId!,
        bu_id: rateios[0].buId || undefined,
        projeto_id: rateios[0].projetoId || undefined,
      })

      // Invalidar caches
      queryClient.invalidateQueries({ queryKey: ['contas-pagar'] })
      queryClient.invalidateQueries({ queryKey: ['orcamento-pagos'] })
      queryClient.invalidateQueries({ queryKey: ['projeto-realizados'] })

      const totalContas = rateios.length + darfs.length
      toast({
        title: 'Pagamento programado!',
        description: rateios.length > 1
          ? `${totalContas} contas a pagar criadas (rateio em ${rateios.length} projetos).`
          : issRetido
            ? `Criadas 2 contas: ${formatBRL(valorFornecedor)} (fornecedor) + ${formatBRL(issValor)} (ISS município)`
            : `Conta a pagar de ${formatBRL(valorTotal)} criada com sucesso.`,
      })

      onOpenChange(false)
    } catch (err) {
      toast({
        title: 'Erro ao programar pagamento',
        description: err instanceof Error ? err.message : 'Erro desconhecido',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  if (!nf) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Programar Pagamento a partir da NF
          </DialogTitle>
          <DialogDescription>
            Aproprie o custo desta nota fiscal no projeto e subgrupo correto.
            {temISS && ' O ISS será tratado automaticamente.'}
          </DialogDescription>
        </DialogHeader>

        {/* ===== Resumo da NF ===== */}
        <div className="bg-muted/50 rounded-lg p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">{nf.emitente_razao || 'Fornecedor'}</p>
              <p className="text-xs text-muted-foreground">{nf.emitente_cnpj || ''}</p>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold font-mono">{formatBRL(valorTotal)}</p>
              <p className="text-xs text-muted-foreground">
                NF {nf.numero_nf || '—'} • {nf.data_emissao || ''}
              </p>
            </div>
          </div>

          {/* Indicador de fornecedor */}
          <div className="flex items-center gap-2">
            {nf.fornecedor_id ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                <span className="text-sm text-green-700">
                  Fornecedor identificado: {nf.fornecedores?.razao_social || nf.emitente_razao}
                </span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                <span className="text-sm text-amber-700">
                  Fornecedor não cadastrado (CNPJ: {nf.emitente_cnpj})
                </span>
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  className="ml-auto h-7 text-xs"
                  onClick={async () => {
                    // Tentar vincular pelo CNPJ
                    const cnpjClean = (nf.emitente_cnpj || '').replace(/\D/g, '')
                    if (!cnpjClean) return
                    const { data: forn } = await (supabase as any)
                      .from('fornecedores')
                      .select('id, razao_social')
                      .eq('cnpj', cnpjClean)
                      .limit(1)
                      .single()
                    if (forn) {
                      await updateNF.mutateAsync({ id: nf.id, fornecedor_id: forn.id })
                      queryClient.invalidateQueries({ queryKey: ['notas-fiscais'] })
                      queryClient.invalidateQueries({ queryKey: ['nota-fiscal', nf.id] })
                      alert(`Vinculado a: ${forn.razao_social}. Feche e reabra o dialog.`)
                    } else {
                      alert('Fornecedor não encontrado com esse CNPJ. Cadastre primeiro.')
                    }
                  }}
                >
                  Vincular Fornecedor
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => {
                    const params = new URLSearchParams()
                    if (nf.emitente_cnpj) params.set('cnpj', nf.emitente_cnpj)
                    if (nf.emitente_razao) params.set('razao', nf.emitente_razao)
                    window.open(`/fornecedores/novo?${params.toString()}`, '_blank')
                  }}
                >
                  Cadastrar
                </Button>
              </>
            )}
          </div>

          {/* Badges */}
          <div className="flex gap-2">
            <Badge variant={nf.tipo_nf === 'servico' ? 'default' : 'secondary'}>
              {nf.tipo_nf === 'servico' ? 'Serviço' : nf.tipo_nf === 'misto' ? 'Misto' : 'Produto'}
            </Badge>
            {nf.municipio_emitente && (
              <Badge variant="outline">
                {nf.municipio_emitente}{nf.uf_emitente ? `/${nf.uf_emitente}` : ''}
              </Badge>
            )}
            {temISS && (
              <Badge variant="outline" className="text-amber-600 border-amber-300">
                ISS {nf.iss_aliquota ? `${nf.iss_aliquota}%` : ''}: {formatBRL(nf.iss_valor!)}
              </Badge>
            )}
          </div>
        </div>

        {/* ===== Apropriação de Custo — Rateio ===== */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              Apropriação de Custo
            </h3>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={handleAddRateio}
              type="button"
            >
              <Plus className="h-3 w-3 mr-1" />
              Adicionar Projeto
            </Button>
          </div>

          {rateios.map((item, i) => (
            <RateioLine
              key={item.key}
              item={item}
              index={i}
              total={valorFornecedor}
              canRemove={rateios.length > 1}
              onChange={(updated) => handleRateioChange(i, updated)}
              onRemove={() => handleRemoveRateio(i)}
            />
          ))}

          {/* Barra de alocação */}
          {rateios.length > 1 && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Alocado: {formatBRL(somaRateios)} de {formatBRL(valorFornecedor)}</span>
                {!rateioBalanceado && (
                  <span className="text-red-600 font-medium">
                    {diferencaRateio > 0 ? `Falta ${formatBRL(diferencaRateio)}` : `Excede ${formatBRL(Math.abs(diferencaRateio))}`}
                  </span>
                )}
                {rateioBalanceado && (
                  <span className="text-green-600 font-medium flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" /> Balanceado
                  </span>
                )}
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    rateioBalanceado ? 'bg-green-500' : somaRateios > valorFornecedor ? 'bg-red-500' : 'bg-blue-500'
                  }`}
                  style={{ width: `${Math.min(100, valorFornecedor > 0 ? (somaRateios / valorFornecedor) * 100 : 0)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* ===== Detalhes do Pagamento ===== */}
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            Detalhes do Pagamento
          </h3>

          <div className="space-y-1.5">
            <Label>Descrição</Label>
            <Textarea
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              rows={2}
              placeholder="Descrição do pagamento"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Data de Pagamento Desejada *</Label>
              <Input
                type="date"
                value={dataPagamento}
                onChange={(e) => setDataPagamento(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Forma de Pagamento *</Label>
              <Select
                value={formaPagamento}
                onValueChange={(v) => setFormaPagamento(v as FormaPagamento)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FORMAS_PAGAMENTO.map((f) => (
                    <SelectItem key={f.value} value={f.value}>
                      {f.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* ===== Seção ISS (se aplicável) ===== */}
        {/* Retenções Tributárias */}
        <div className="space-y-4 border-t pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
              <Landmark className="h-4 w-4" />
              Retenções Tributárias
            </h3>

            {/* Seletor de regime */}
            <div className="flex items-center gap-1 rounded-lg border p-0.5">
              <button
                type="button"
                onClick={() => { setRegimeTributario('presumido'); recalcularImpostos('presumido') }}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${regimeTributario === 'presumido' ? 'bg-slate-800 text-white' : 'text-slate-500 hover:text-slate-700'}`}
              >
                L. Presumido
              </button>
              <button
                type="button"
                onClick={() => { setRegimeTributario('real'); recalcularImpostos('real') }}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${regimeTributario === 'real' ? 'bg-slate-800 text-white' : 'text-slate-500 hover:text-slate-700'}`}
              >
                L. Real
              </button>
            </div>
          </div>

          {/* ISS */}
          {temISS && (
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Reter ISS</p>
                <p className="text-xs text-muted-foreground">
                  {nf.iss_aliquota ? `${nf.iss_aliquota}%` : ''} • {formatBRL(nf?.iss_valor ?? 0)}
                  {nf.municipio_emitente ? ` • ${nf.municipio_emitente}` : ''}
                </p>
              </div>
              <Switch checked={issRetido} onCheckedChange={setIssRetido} />
            </div>
          )}

          {/* IRRF */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex-1">
              <p className="text-sm font-medium">Reter IRRF</p>
              <p className="text-xs text-muted-foreground">{ALIQUOTAS[regimeTributario].irrf}% sobre {formatBRL(valorTotal)}</p>
            </div>
            {irrfRetido && (
              <div className="flex items-center gap-1 w-32">
                <span className="text-xs text-slate-400">R$</span>
                <Input value={irrfValorStr} onChange={(e) => setIrrfValorStr(e.target.value)} placeholder="0,00" className="h-8 text-sm" />
              </div>
            )}
            <Switch checked={irrfRetido} onCheckedChange={(v) => {
              setIrrfRetido(v)
              if (v) setIrrfValorStr(calcRetencao(ALIQUOTAS[regimeTributario].irrf))
            }} />
          </div>

          {/* PIS */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex-1">
              <p className="text-sm font-medium">Reter PIS</p>
              <p className="text-xs text-muted-foreground">{ALIQUOTAS[regimeTributario].pis}% sobre {formatBRL(valorTotal)}</p>
            </div>
            {pisRetido && (
              <div className="flex items-center gap-1 w-32">
                <span className="text-xs text-slate-400">R$</span>
                <Input value={pisValorStr} onChange={(e) => setPisValorStr(e.target.value)} placeholder="0,00" className="h-8 text-sm" />
              </div>
            )}
            <Switch checked={pisRetido} onCheckedChange={(v) => {
              setPisRetido(v)
              if (v) setPisValorStr(calcRetencao(ALIQUOTAS[regimeTributario].pis))
            }} />
          </div>

          {/* COFINS */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex-1">
              <p className="text-sm font-medium">Reter COFINS</p>
              <p className="text-xs text-muted-foreground">{ALIQUOTAS[regimeTributario].cofins}% sobre {formatBRL(valorTotal)}</p>
            </div>
            {cofinsRetido && (
              <div className="flex items-center gap-1 w-32">
                <span className="text-xs text-slate-400">R$</span>
                <Input value={cofinsValorStr} onChange={(e) => setCofinsValorStr(e.target.value)} placeholder="0,00" className="h-8 text-sm" />
              </div>
            )}
            <Switch checked={cofinsRetido} onCheckedChange={(v) => {
              setCofinsRetido(v)
              if (v) setCofinsValorStr(calcRetencao(ALIQUOTAS[regimeTributario].cofins))
            }} />
          </div>

          {/* CSLL */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex-1">
              <p className="text-sm font-medium">Reter CSLL</p>
              <p className="text-xs text-muted-foreground">{ALIQUOTAS[regimeTributario].csll}% sobre {formatBRL(valorTotal)}</p>
            </div>
            {csllRetido && (
              <div className="flex items-center gap-1 w-32">
                <span className="text-xs text-slate-400">R$</span>
                <Input value={csllValorStr} onChange={(e) => setCsllValorStr(e.target.value)} placeholder="0,00" className="h-8 text-sm" />
              </div>
            )}
            <Switch checked={csllRetido} onCheckedChange={(v) => {
              setCsllRetido(v)
              if (v) setCsllValorStr(calcRetencao(ALIQUOTAS[regimeTributario].csll))
            }} />
          </div>

          {/* Resumo das retenções */}
          {totalRetencoes > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-2">
              <div className="flex items-center gap-3">
                <Building2 className="h-4 w-4 text-blue-600 shrink-0" />
                <p className="text-sm font-medium flex-1">Pagamento ao Fornecedor</p>
                <span className="font-mono font-bold text-blue-700">{formatBRL(valorFornecedor)}</span>
              </div>
              {issRetido && issValor > 0 && (
                <div className="flex items-center gap-3">
                  <Landmark className="h-4 w-4 text-amber-600 shrink-0" />
                  <p className="text-sm flex-1">ISS (DARF Municipal)</p>
                  <span className="font-mono text-sm text-amber-700">{formatBRL(issValor)}</span>
                </div>
              )}
              {irrfRetido && irrfValor > 0 && (
                <div className="flex items-center gap-3">
                  <Landmark className="h-4 w-4 text-amber-600 shrink-0" />
                  <p className="text-sm flex-1">IRRF (DARF Federal)</p>
                  <span className="font-mono text-sm text-amber-700">{formatBRL(irrfValor)}</span>
                </div>
              )}
              {pisRetido && pisValor > 0 && (
                <div className="flex items-center gap-3">
                  <Landmark className="h-4 w-4 text-amber-600 shrink-0" />
                  <p className="text-sm flex-1">PIS (DARF Federal)</p>
                  <span className="font-mono text-sm text-amber-700">{formatBRL(pisValor)}</span>
                </div>
              )}
              {cofinsRetido && cofinsValor > 0 && (
                <div className="flex items-center gap-3">
                  <Landmark className="h-4 w-4 text-amber-600 shrink-0" />
                  <p className="text-sm flex-1">COFINS (DARF Federal)</p>
                  <span className="font-mono text-sm text-amber-700">{formatBRL(cofinsValor)}</span>
                </div>
              )}
              {csllRetido && csllValor > 0 && (
                <div className="flex items-center gap-3">
                  <Landmark className="h-4 w-4 text-amber-600 shrink-0" />
                  <p className="text-sm flex-1">CSLL (DARF Federal)</p>
                  <span className="font-mono text-sm text-amber-700">{formatBRL(csllValor)}</span>
                </div>
              )}
              <div className="border-t pt-2 flex items-center gap-3">
                <ArrowRight className="h-4 w-4 text-green-600 shrink-0" />
                <p className="text-sm font-medium text-green-700 flex-1">Total NF</p>
                <span className="font-mono font-bold text-green-700">{formatBRL(valorTotal)}</span>
              </div>
            </div>
            )}
          </div>

        {/* ===== Botões ===== */}
        <div className="flex items-center justify-between pt-4 border-t">
          <div>
            {!nf.fornecedor_id && (
              <p className="text-xs text-amber-600 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" />
                Cadastre o fornecedor antes para vincular corretamente
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!isValid || submitting || !nf.fornecedor_id}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Programando...
                </>
              ) : (
                <>
                  <CreditCard className="h-4 w-4 mr-2" />
                  Programar Pagamento
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
