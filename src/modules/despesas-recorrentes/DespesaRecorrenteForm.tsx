import { useState, useMemo, useRef, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { useAuth } from '@/contexts/AuthContext'
import {
  useBusinessUnitsSelect,
  usePlanoContasAdmin,
  useSearchFornecedores,
  FORMA_PAGAMENTO_LABELS,
} from '@/modules/contas-a-pagar/useContasPagar'
import { useEmpresasSelect } from '@/modules/empresas/useEmpresas'
import {
  useDespesaRecorrente,
  useCreateDespesaRecorrente,
  useUpdateDespesaRecorrente,
  type DespesaRecorrenteInsert,
} from './useDespesasRecorrentes'

type TipoDespesa = 'fixa' | 'fixa_variavel' | 'variavel'

const FREQUENCIA_OPTIONS = [
  { value: 'mensal', label: 'Mensal' },
  { value: 'bimestral', label: 'Bimestral' },
  { value: 'trimestral', label: 'Trimestral' },
  { value: 'semestral', label: 'Semestral' },
  { value: 'anual', label: 'Anual' },
]

function maskBRL(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  const num = parseInt(digits, 10) / 100
  return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function formatCentavosInput(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
}

function parseBRLInput(str: string): number {
  const cleaned = str.replace(/[^\d,]/g, '').replace(',', '.')
  return Math.round(parseFloat(cleaned || '0') * 100)
}

interface FormData {
  nome: string
  tipo: TipoDespesa
  frequencia: string
  ativa: boolean
  plano_contas_admin_id: string
  bu_id: string
  fornecedor_id: string
  empresa_id: string
  valor_base: string
  dia_vencimento: string
  forma_pagamento: string
  observacoes: string
  tem_rateio: boolean
  rateio_bus: Record<string, number>
}

const INITIAL_FORM: FormData = {
  nome: '',
  tipo: 'fixa',
  frequencia: 'mensal',
  ativa: true,
  plano_contas_admin_id: '',
  bu_id: '',
  fornecedor_id: '',
  empresa_id: '',
  valor_base: '',
  dia_vencimento: '',
  forma_pagamento: '',
  observacoes: '',
  tem_rateio: false,
  rateio_bus: {},
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildFormFromDespesa(despesa: any): FormData {
  const rateio = despesa.rateio_bus as Record<string, number> | null
  return {
    nome: despesa.nome ?? '',
    tipo: despesa.tipo ?? 'fixa',
    frequencia: despesa.frequencia ?? 'mensal',
    ativa: despesa.ativa ?? true,
    plano_contas_admin_id: despesa.plano_contas_admin_id ?? '',
    bu_id: despesa.bu_id ?? '',
    fornecedor_id: despesa.fornecedor_id ?? '',
    empresa_id: despesa.empresa_id ?? '',
    valor_base: despesa.valor_base ? formatCentavosInput(despesa.valor_base) : '',
    dia_vencimento: despesa.dia_vencimento?.toString() ?? '',
    forma_pagamento: despesa.forma_pagamento ?? '',
    observacoes: despesa.observacoes ?? '',
    tem_rateio: !!(rateio && Object.keys(rateio).length > 0),
    rateio_bus: rateio ?? {},
  }
}

// ---------- Wrapper: carrega dados e passa para o form ----------

export default function DespesaRecorrenteForm() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEditing = !!id

  const { data: despesa, isLoading, error } = useDespesaRecorrente(id)

  if (isEditing && isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  if (isEditing && error) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/despesas-recorrentes')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-2xl font-bold text-slate-800">Erro ao carregar</h1>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p className="font-medium">Nao foi possivel carregar a despesa</p>
          <p className="mt-1">{error.message}</p>
        </div>
      </div>
    )
  }

  if (isEditing && !despesa) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  // key={id} força React a REMONTAR o form quando mudar de registro
  return <DespesaRecorrenteFormInner key={id ?? 'new'} despesa={despesa} />
}

// ---------- Form interno: recebe despesa como prop ----------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function DespesaRecorrenteFormInner({ despesa }: { despesa?: any }) {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEditing = !!id
  const { user } = useAuth()

  // Inicializa o form JÁ com os dados corretos (sem useEffect)
  const initialForm = despesa ? buildFormFromDespesa(despesa) : INITIAL_FORM
  const initialFornecedorNome = despesa?.fornecedores?.razao_social ?? ''

  const [form, setForm] = useState<FormData>(initialForm)
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({})

  const [fornecedorSearch, setFornecedorSearch] = useState('')
  const [fornecedorNome, setFornecedorNome] = useState(initialFornecedorNome)
  const [showFornecedorDropdown, setShowFornecedorDropdown] = useState(false)
  const fornecedorRef = useRef<HTMLDivElement>(null)

  const { data: businessUnits } = useBusinessUnitsSelect()
  const { data: planoContas } = usePlanoContasAdmin()
  const { data: empresas } = useEmpresasSelect()
  const { data: fornecedoresResults } = useSearchFornecedores(fornecedorSearch)

  const createMutation = useCreateDespesaRecorrente()
  const updateMutation = useUpdateDespesaRecorrente()

  const planoContasGrouped = useMemo(() => {
    if (!planoContas) return []
    const grupos = new Map<string, typeof planoContas>()
    for (const pc of planoContas) {
      const grupo = pc.grupo || 'Outros'
      if (!grupos.has(grupo)) grupos.set(grupo, [])
      grupos.get(grupo)!.push(pc)
    }
    return Array.from(grupos.entries()).map(([grupo, contas]) => ({ grupo, contas }))
  }, [planoContas])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (fornecedorRef.current && !fornecedorRef.current.contains(e.target as Node)) {
        setShowFornecedorDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  function updateField(field: keyof FormData, value: string | boolean) {
    setForm((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  function handleRateioChange(buId: string, value: string) {
    const num = Math.min(100, Math.max(0, parseInt(value) || 0))
    setForm((prev) => ({
      ...prev,
      rateio_bus: { ...prev.rateio_bus, [buId]: num },
    }))
  }

  const totalRateio = Object.values(form.rateio_bus).reduce((sum, v) => sum + (v || 0), 0)

  function validate(): boolean {
    const newErrors: Partial<Record<string, string>> = {}

    if (!form.nome.trim()) newErrors.nome = 'Nome e obrigatorio'
    if (!form.plano_contas_admin_id) newErrors.plano_contas_admin_id = 'Selecione o plano de contas'
    if (!form.bu_id) newErrors.bu_id = 'Selecione a BU'
    if (!form.frequencia) newErrors.frequencia = 'Selecione a frequencia'
    if (!form.forma_pagamento) newErrors.forma_pagamento = 'Selecione a forma de pagamento'

    if (form.tipo !== 'variavel') {
      if (!form.valor_base || parseBRLInput(form.valor_base) <= 0) {
        newErrors.valor_base = 'Valor base deve ser maior que zero'
      }
    }

    if (form.tem_rateio && totalRateio !== 100) {
      newErrors.rateio = 'O rateio deve somar exatamente 100%'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validate() || !user) return

    // Montar rateio: limpar BUs com 0%
    let rateioFinal: Record<string, number> | null = null
    if (form.tem_rateio) {
      const cleaned: Record<string, number> = {}
      for (const [buId, pct] of Object.entries(form.rateio_bus)) {
        if (pct > 0) cleaned[buId] = pct
      }
      if (Object.keys(cleaned).length > 0) rateioFinal = cleaned
    }

    const payload: DespesaRecorrenteInsert = {
      nome: form.nome.trim(),
      tipo: form.tipo,
      plano_contas_admin_id: form.plano_contas_admin_id,
      bu_id: form.bu_id,
      fornecedor_id: form.fornecedor_id || undefined,
      empresa_id: form.empresa_id || undefined,
      valor_base: form.tipo === 'variavel' ? 0 : parseBRLInput(form.valor_base),
      dia_vencimento: form.dia_vencimento ? parseInt(form.dia_vencimento, 10) : undefined,
      forma_pagamento: form.forma_pagamento,
      frequencia: form.frequencia,
      observacoes: form.observacoes.trim() || undefined,
      created_by: user.id,
      rateio_bus: rateioFinal,
    }

    try {
      if (isEditing) {
        await updateMutation.mutateAsync({ id, ...payload, ativa: form.ativa })
      } else {
        await createMutation.mutateAsync(payload)
      }
      navigate('/despesas-recorrentes')
    } catch (err) {
      console.error('Erro ao salvar despesa recorrente:', err)
    }
  }

  const saving = createMutation.isPending || updateMutation.isPending
  const mutationError = createMutation.error || updateMutation.error

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/despesas-recorrentes')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            {isEditing ? 'Editar Despesa Recorrente' : 'Nova Despesa Recorrente'}
          </h1>
          <p className="text-sm text-slate-500">
            {isEditing ? 'Atualize os dados da despesa' : 'Cadastre uma nova despesa recorrente'}
          </p>
        </div>
      </div>

      {mutationError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p className="font-medium">Erro ao salvar</p>
          <p className="mt-1">{mutationError.message}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Identificacao</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nome *</Label>
              <Input
                value={form.nome}
                onChange={(e) => updateField('nome', e.target.value)}
                placeholder="Ex: Aluguel escritorio, Internet, etc."
                className={errors.nome ? 'border-red-500' : ''}
              />
              {errors.nome && <p className="text-xs text-red-600">{errors.nome}</p>}
            </div>

            <div className="space-y-1.5">
              <Label>Tipo *</Label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="tipo"
                    checked={form.tipo === 'fixa'}
                    onChange={() => updateField('tipo', 'fixa')}
                    className="accent-slate-800"
                  />
                  <span className="text-sm">Fixa</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="tipo"
                    checked={form.tipo === 'fixa_variavel'}
                    onChange={() => updateField('tipo', 'fixa_variavel')}
                    className="accent-slate-800"
                  />
                  <span className="text-sm">Fixa Variavel</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="tipo"
                    checked={form.tipo === 'variavel'}
                    onChange={() => updateField('tipo', 'variavel')}
                    className="accent-slate-800"
                  />
                  <span className="text-sm">Variavel</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Frequencia *</Label>
                <Select
                  value={form.frequencia}
                  onValueChange={(v) => updateField('frequencia', v)}
                >
                  <SelectTrigger className={errors.frequencia ? 'border-red-500' : ''}>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {FREQUENCIA_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.frequencia && <p className="text-xs text-red-600">{errors.frequencia}</p>}
              </div>

              {isEditing && (
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <label className="flex items-center gap-2 cursor-pointer pt-2">
                    <input
                      type="checkbox"
                      checked={form.ativa}
                      onChange={(e) => updateField('ativa', e.target.checked)}
                      className="accent-slate-800 h-4 w-4"
                    />
                    <span className="text-sm text-slate-600">Despesa ativa</span>
                  </label>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Vinculacao</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Plano de Contas *</Label>
              <Select
                value={form.plano_contas_admin_id}
                onValueChange={(v) => updateField('plano_contas_admin_id', v === '_none' ? '' : v)}
              >
                <SelectTrigger className={errors.plano_contas_admin_id ? 'border-red-500' : ''}>
                  <SelectValue placeholder="Selecione a conta..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">Selecione...</SelectItem>
                  {planoContasGrouped.map(({ grupo, contas }) => (
                    <div key={grupo}>
                      <div className="px-2 py-1.5 text-xs font-semibold text-slate-500 uppercase tracking-wide">
                        {grupo}
                      </div>
                      {contas.map((pc) => (
                        <SelectItem key={pc.id} value={pc.id}>
                          {pc.codigo} - {pc.nome}
                        </SelectItem>
                      ))}
                    </div>
                  ))}
                </SelectContent>
              </Select>
              {errors.plano_contas_admin_id && <p className="text-xs text-red-600">{errors.plano_contas_admin_id}</p>}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Business Unit *</Label>
                <Select
                  value={form.bu_id}
                  onValueChange={(v) => updateField('bu_id', v === '_none' ? '' : v)}
                >
                  <SelectTrigger className={errors.bu_id ? 'border-red-500' : ''}>
                    <SelectValue placeholder="Selecione a BU..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Selecione...</SelectItem>
                    {businessUnits?.map((bu) => (
                      <SelectItem key={bu.id} value={bu.id}>{bu.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.bu_id && <p className="text-xs text-red-600">{errors.bu_id}</p>}
              </div>

              <div className="space-y-1.5">
                <Label>Empresa</Label>
                <Select
                  value={form.empresa_id}
                  onValueChange={(v) => updateField('empresa_id', v === '_none' ? '' : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Nenhuma" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Nenhuma</SelectItem>
                    {empresas?.map((e) => (
                      <SelectItem key={e.id} value={e.id}>{e.razao_social}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5" ref={fornecedorRef}>
              <Label>Fornecedor</Label>
              {form.fornecedor_id ? (
                <div className="flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm">
                  <span className="flex-1 text-slate-800">{fornecedorNome || form.fornecedor_id}</span>
                  <button
                    type="button"
                    onClick={() => {
                      updateField('fornecedor_id', '')
                      setFornecedorNome('')
                      setFornecedorSearch('')
                    }}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    value={fornecedorSearch}
                    onChange={(e) => {
                      setFornecedorSearch(e.target.value)
                      setShowFornecedorDropdown(true)
                    }}
                    onFocus={() => fornecedorSearch.length >= 2 && setShowFornecedorDropdown(true)}
                    placeholder="Buscar fornecedor..."
                    className="pl-9"
                  />
                  {showFornecedorDropdown && fornecedorSearch.length >= 2 && fornecedoresResults && fornecedoresResults.length > 0 && (
                    <div className="absolute top-full left-0 right-0 z-50 mt-1 max-h-48 overflow-y-auto rounded-md border border-slate-200 bg-white shadow-lg">
                      {fornecedoresResults.map((f: any) => (
                        <button
                          key={f.id}
                          type="button"
                          className="w-full px-3 py-2 text-left text-sm hover:bg-slate-50 border-b border-slate-100 last:border-0"
                          onClick={() => {
                            updateField('fornecedor_id', f.id)
                            setFornecedorNome(f.razao_social)
                            setFornecedorSearch('')
                            setShowFornecedorDropdown(false)
                          }}
                        >
                          <span className="font-medium text-slate-800">{f.razao_social}</span>
                          {f.cnpj && <span className="ml-2 text-xs text-slate-400">{f.cnpj}</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Rateio por BU */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Rateio por Business Unit</CardTitle>
            <p className="text-sm text-slate-500">
              Ative o rateio para distribuir esta despesa entre varias BUs na geracao mensal.
              Cada BU recebera um lancamento proporcional para efeito de DRE.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.tem_rateio}
                onChange={(e) => {
                  const checked = e.target.checked
                  setForm((prev) => ({
                    ...prev,
                    tem_rateio: checked,
                    rateio_bus: checked ? prev.rateio_bus : {},
                  }))
                }}
                className="accent-slate-800 h-4 w-4"
              />
              <span className="text-sm font-medium text-slate-700">Ratear esta despesa entre BUs</span>
            </label>

            {form.tem_rateio && (
              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">
                  Informe o percentual para cada BU. A soma deve ser exatamente 100%.
                </p>

                {businessUnits?.map((bu) => (
                  <div key={bu.id} className="flex items-center gap-4">
                    <span className="text-sm font-medium w-40 truncate">{bu.nome}</span>
                    <div className="relative w-32">
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        value={form.rateio_bus[bu.id] || ''}
                        onChange={(e) => handleRateioChange(bu.id, e.target.value)}
                        placeholder="0"
                        className="pr-8"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">%</span>
                    </div>
                  </div>
                ))}

                <Separator />

                <div className="flex items-center gap-4">
                  <span className="text-sm font-bold w-40">Total</span>
                  <span className={`text-sm font-bold ${totalRateio === 100 ? 'text-green-600' : totalRateio > 100 ? 'text-red-600' : 'text-slate-600'}`}>
                    {totalRateio}%
                  </span>
                </div>
                {errors.rateio && <p className="text-xs text-red-600">{errors.rateio}</p>}
                {totalRateio > 0 && totalRateio !== 100 && (
                  <p className="text-xs text-amber-600">O total deve somar 100%</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Valores</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Valor Base {form.tipo !== 'variavel' ? '*' : ''}</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">R$</span>
                  <Input
                    value={form.valor_base}
                    onChange={(e) => updateField('valor_base', maskBRL(e.target.value))}
                    placeholder="0,00"
                    disabled={form.tipo === 'variavel'}
                    className={`pl-10 ${errors.valor_base ? 'border-red-500' : ''}`}
                  />
                </div>
                {form.tipo === 'variavel' && (
                  <p className="text-xs text-slate-400">Valor definido na geracao mensal</p>
                )}
                {errors.valor_base && <p className="text-xs text-red-600">{errors.valor_base}</p>}
              </div>

              <div className="space-y-1.5">
                <Label>Dia Vencimento</Label>
                <Input
                  type="number"
                  min="1"
                  max="31"
                  value={form.dia_vencimento}
                  onChange={(e) => updateField('dia_vencimento', e.target.value)}
                  placeholder="1-31"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Forma de Pagamento *</Label>
                <Select
                  value={form.forma_pagamento}
                  onValueChange={(v) => updateField('forma_pagamento', v === '_none' ? '' : v)}
                >
                  <SelectTrigger className={errors.forma_pagamento ? 'border-red-500' : ''}>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Selecione...</SelectItem>
                    {Object.entries(FORMA_PAGAMENTO_LABELS).map(([key, label]) => (
                      <SelectItem key={key} value={key}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.forma_pagamento && <p className="text-xs text-red-600">{errors.forma_pagamento}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Observacoes</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={form.observacoes}
              onChange={(e) => updateField('observacoes', e.target.value)}
              placeholder="Observacoes adicionais..."
              rows={3}
            />
          </CardContent>
        </Card>

        <Separator />

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => navigate('/despesas-recorrentes')}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={saving} className="w-full sm:w-auto">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditing ? 'Salvar Alteracoes' : 'Cadastrar Despesa'}
          </Button>
        </div>
      </form>
    </div>
  )
}
