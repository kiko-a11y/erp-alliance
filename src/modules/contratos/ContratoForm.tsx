import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  FileText,
  Check,
} from 'lucide-react'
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
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/components/ui/use-toast'
import { useAuth } from '@/contexts/AuthContext'
import { parseBRL } from '@/lib/formatters'
import { useContratoModelosAtivos } from './useContratoModelos'
import { useCreateContrato, type ContratoInsert } from './useContratos'
import {
  useBusinessUnitsWithType,
  useProjetosFiltered,
  useClientesByBU,
  useSearchFornecedores,
} from '@/modules/contas-a-pagar/useContasPagar'
import ContratoPreview from './components/ContratoPreview'
import type { ContratoModelo, CampoVariavel, TipoContratoDoc } from '@/types'

// ---------- Mask helper ----------

function maskBRL(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  const num = parseInt(digits, 10) / 100
  return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function maskCPFCNPJ(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (digits.length <= 11) {
    // CPF
    return digits
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
  }
  // CNPJ
  return digits
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2')
}

// ---------- Types ----------

const TIPO_LABELS: Record<TipoContratoDoc, string> = {
  fornecedor: 'Fornecedor',
  cliente: 'Cliente',
  prestacao_servico: 'Prestacao de Servico',
  outro: 'Outro',
}

interface FormData {
  bu_id: string
  projeto_id: string
  cliente_id: string
  fornecedor_id: string
  assunto: string
  valor_display: string
  data_inicio: string
  data_fim: string
  observacoes: string
}

const INITIAL_FORM: FormData = {
  bu_id: '',
  projeto_id: '',
  cliente_id: '',
  fornecedor_id: '',
  assunto: '',
  valor_display: '',
  data_inicio: '',
  data_fim: '',
  observacoes: '',
}

// ---------- Steps ----------

type Step = 1 | 2 | 3 | 4

const STEP_LABELS: Record<Step, string> = {
  1: 'Selecionar Modelo',
  2: 'Dados do Contrato',
  3: 'Variaveis do Modelo',
  4: 'Preview',
}

// ---------- Component ----------

export default function ContratoForm() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()

  const [step, setStep] = useState<Step>(1)
  const [selectedModelo, setSelectedModelo] = useState<ContratoModelo | null>(null)
  const [form, setForm] = useState<FormData>(INITIAL_FORM)
  const [variableValues, setVariableValues] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({})

  // Queries
  const { data: modelos, isLoading: loadingModelos } = useContratoModelosAtivos()
  const { data: businessUnits } = useBusinessUnitsWithType()
  const { data: projetos } = useProjetosFiltered(form.bu_id || undefined, undefined)
  const { data: clientes } = useClientesByBU(form.bu_id || undefined)
  const [fornecedorSearch, setFornecedorSearch] = useState('')
  const [fornecedorSearchDebounced, setFornecedorSearchDebounced] = useState('')
  const [showFornecedorDropdown, setShowFornecedorDropdown] = useState(false)
  const [selectedFornecedor, setSelectedFornecedor] = useState<{ id: string; razao_social: string } | null>(null)
  const { data: fornecedoresResults } = useSearchFornecedores(fornecedorSearchDebounced)

  const createMutation = useCreateContrato()

  // Determine if the template needs cliente or fornecedor
  const needsCliente = selectedModelo?.tipo === 'cliente'
  const needsFornecedor = selectedModelo?.tipo === 'fornecedor' || selectedModelo?.tipo === 'prestacao_servico'

  // Build final HTML with variables replaced
  const filledHtml = useMemo(() => {
    if (!selectedModelo?.conteudo_html) return ''
    let html = selectedModelo.conteudo_html
    for (const campo of selectedModelo.campos_variaveis ?? []) {
      const value = variableValues[campo.nome] ?? ''
      html = html.replace(new RegExp(`\\{\\{${campo.nome}\\}\\}`, 'g'), value || `{{${campo.nome}}}`)
    }
    return html
  }, [selectedModelo, variableValues])

  // ---------- Handlers ----------

  function handleSelectModelo(modelo: ContratoModelo) {
    setSelectedModelo(modelo)
    // Initialize variable values
    const vars: Record<string, string> = {}
    for (const campo of modelo.campos_variaveis ?? []) {
      vars[campo.nome] = ''
    }
    setVariableValues(vars)
    setStep(2)
  }

  function handleFormChange(field: keyof FormData, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => ({ ...prev, [field]: undefined }))

    // Reset dependent fields
    if (field === 'bu_id') {
      setForm((prev) => ({ ...prev, projeto_id: '', cliente_id: '', fornecedor_id: '' }))
      setSelectedFornecedor(null)
      setFornecedorSearch('')
    }
  }

  function handleValorChange(value: string) {
    setForm((prev) => ({ ...prev, valor_display: maskBRL(value) }))
  }

  function handleVariableChange(nome: string, value: string, tipo: CampoVariavel['tipo']) {
    let finalValue = value
    if (tipo === 'cpf_cnpj') {
      finalValue = maskCPFCNPJ(value)
    } else if (tipo === 'currency') {
      finalValue = maskBRL(value)
    }
    setVariableValues((prev) => ({ ...prev, [nome]: finalValue }))
  }

  function handleFornecedorSearchChange(value: string) {
    setFornecedorSearch(value)
    setShowFornecedorDropdown(true)
    setTimeout(() => setFornecedorSearchDebounced(value), 300)
  }

  function handleSelectFornecedor(f: { id: string; razao_social: string }) {
    setSelectedFornecedor(f)
    setForm((prev) => ({ ...prev, fornecedor_id: f.id }))
    setFornecedorSearch(f.razao_social)
    setShowFornecedorDropdown(false)
  }

  function validateStep2(): boolean {
    const newErrors: Partial<Record<string, string>> = {}
    if (!form.bu_id) newErrors.bu_id = 'Selecione a BU'
    if (!form.assunto) newErrors.assunto = 'Informe o assunto'
    if (needsCliente && !form.cliente_id) newErrors.cliente_id = 'Selecione o cliente'
    if (needsFornecedor && !form.fornecedor_id) newErrors.fornecedor_id = 'Selecione o fornecedor'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  function validateStep3(): boolean {
    const newErrors: Partial<Record<string, string>> = {}
    for (const campo of selectedModelo?.campos_variaveis ?? []) {
      if (campo.obrigatorio && !variableValues[campo.nome]?.trim()) {
        newErrors[campo.nome] = `Campo "${campo.label}" e obrigatorio`
      }
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  function handleNext() {
    if (step === 2 && !validateStep2()) return
    if (step === 3 && !validateStep3()) return
    setStep((s) => Math.min(4, s + 1) as Step)
  }

  function handleBack() {
    setErrors({})
    setStep((s) => Math.max(1, s - 1) as Step)
  }

  async function handleSave() {
    const valorCentavos = form.valor_display ? parseBRL(form.valor_display) : 0

    const input: ContratoInsert = {
      modelo_id: selectedModelo?.id ?? null,
      bu_id: form.bu_id,
      projeto_id: form.projeto_id || null,
      cliente_id: needsCliente ? (form.cliente_id || null) : null,
      fornecedor_id: needsFornecedor ? (form.fornecedor_id || null) : null,
      assunto: form.assunto,
      dados_preenchidos: variableValues,
      conteudo_final_html: filledHtml,
      valor_centavos: valorCentavos,
      data_inicio: form.data_inicio || null,
      data_fim: form.data_fim || null,
      status: 'rascunho',
      observacoes: form.observacoes || undefined,
      created_by: user?.id,
    }

    try {
      const result = await createMutation.mutateAsync(input)
      toast({
        title: 'Contrato criado com sucesso!',
        description: `Numero: ${result.numero}`,
      })
      navigate(`/contratos/${result.id}`)
    } catch (err: unknown) {
      toast({
        title: 'Erro ao criar contrato',
        description: err instanceof Error ? err.message : 'Erro desconhecido',
        variant: 'destructive',
      })
    }
  }

  // ---------- Render ----------

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/contratos')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Novo Contrato</h1>
          <p className="text-sm text-slate-500">
            {STEP_LABELS[step]} (Etapa {step} de 4)
          </p>
        </div>
      </div>

      {/* Step Indicator */}
      <div className="flex items-center gap-2">
        {([1, 2, 3, 4] as Step[]).map((s) => (
          <div key={s} className="flex items-center gap-2">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium ${
                s < step
                  ? 'bg-emerald-500 text-white'
                  : s === step
                    ? 'bg-slate-800 text-white'
                    : 'bg-slate-100 text-slate-400'
              }`}
            >
              {s < step ? <Check className="h-4 w-4" /> : s}
            </div>
            <span className={`hidden text-sm sm:block ${s === step ? 'font-medium text-slate-800' : 'text-slate-400'}`}>
              {STEP_LABELS[s]}
            </span>
            {s < 4 && <div className="h-px w-8 bg-slate-200" />}
          </div>
        ))}
      </div>

      {/* Step 1: Select Template */}
      {step === 1 && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Selecione um modelo de contrato para comecar:
          </p>

          {loadingModelos ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
            </div>
          ) : !modelos || modelos.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-8 text-center">
              <FileText className="mx-auto h-12 w-12 text-slate-300" />
              <p className="mt-3 text-sm text-slate-500">
                Nenhum modelo de contrato ativo encontrado.
              </p>
              <p className="text-xs text-slate-400">
                Crie modelos em Configuracoes &gt; Modelos de Contrato.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {modelos.map((modelo) => (
                <Card
                  key={modelo.id}
                  className="cursor-pointer transition-shadow hover:shadow-md"
                  onClick={() => handleSelectModelo(modelo)}
                >
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">{modelo.nome}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {modelo.descricao && (
                      <p className="mb-2 text-sm text-slate-500 line-clamp-2">
                        {modelo.descricao}
                      </p>
                    )}
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">
                        {TIPO_LABELS[modelo.tipo]}
                      </Badge>
                      {modelo.business_unit?.nome && (
                        <Badge variant="outline">
                          {modelo.business_unit.nome}
                        </Badge>
                      )}
                      {(modelo.campos_variaveis?.length ?? 0) > 0 && (
                        <span className="text-xs text-slate-400">
                          {modelo.campos_variaveis.length} campo{modelo.campos_variaveis.length !== 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Step 2: Contract Details */}
      {step === 2 && selectedModelo && (
        <Card>
          <CardHeader>
            <CardTitle>Dados do Contrato</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {/* BU */}
              <div className="space-y-2">
                <Label>BU *</Label>
                <Select value={form.bu_id} onValueChange={(v) => handleFormChange('bu_id', v)}>
                  <SelectTrigger className={errors.bu_id ? 'border-red-500' : ''}>
                    <SelectValue placeholder="Selecione a BU" />
                  </SelectTrigger>
                  <SelectContent>
                    {businessUnits?.map((bu) => (
                      <SelectItem key={bu.id} value={bu.id}>
                        {bu.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.bu_id && <p className="text-xs text-red-500">{errors.bu_id}</p>}
              </div>

              {/* Projeto */}
              <div className="space-y-2">
                <Label>Projeto</Label>
                <Select
                  value={form.projeto_id}
                  onValueChange={(v) => handleFormChange('projeto_id', v === '_none' ? '' : v)}
                  disabled={!form.bu_id}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o projeto (opcional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Nenhum</SelectItem>
                    {projetos?.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Cliente (if needed) */}
              {needsCliente && (
                <div className="space-y-2">
                  <Label>Cliente *</Label>
                  <Select
                    value={form.cliente_id}
                    onValueChange={(v) => handleFormChange('cliente_id', v)}
                    disabled={!form.bu_id}
                  >
                    <SelectTrigger className={errors.cliente_id ? 'border-red-500' : ''}>
                      <SelectValue placeholder="Selecione o cliente" />
                    </SelectTrigger>
                    <SelectContent>
                      {clientes?.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.razao_social}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.cliente_id && <p className="text-xs text-red-500">{errors.cliente_id}</p>}
                </div>
              )}

              {/* Fornecedor (if needed) */}
              {needsFornecedor && (
                <div className="relative space-y-2">
                  <Label>Fornecedor *</Label>
                  <Input
                    placeholder="Buscar fornecedor..."
                    value={fornecedorSearch}
                    onChange={(e) => handleFornecedorSearchChange(e.target.value)}
                    onFocus={() => fornecedorSearch && setShowFornecedorDropdown(true)}
                    onBlur={() => setTimeout(() => setShowFornecedorDropdown(false), 200)}
                    className={errors.fornecedor_id ? 'border-red-500' : ''}
                  />
                  {selectedFornecedor && (
                    <p className="text-xs text-emerald-600">
                      Selecionado: {selectedFornecedor.razao_social}
                    </p>
                  )}
                  {errors.fornecedor_id && <p className="text-xs text-red-500">{errors.fornecedor_id}</p>}
                  {showFornecedorDropdown && fornecedoresResults && fornecedoresResults.length > 0 && (
                    <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-48 overflow-auto rounded-md border border-slate-200 bg-white shadow-lg">
                      {fornecedoresResults.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          className="w-full px-3 py-2 text-left text-sm hover:bg-slate-50"
                          onMouseDown={() => handleSelectFornecedor({ id: f.id, razao_social: f.razao_social })}
                        >
                          {f.razao_social}
                          {f.nome_fantasia && (
                            <span className="ml-1 text-xs text-slate-400">({f.nome_fantasia})</span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Assunto */}
              <div className="space-y-2 sm:col-span-2">
                <Label>Assunto *</Label>
                <Input
                  placeholder="Ex: Contrato de prestacao de servicos para evento X"
                  value={form.assunto}
                  onChange={(e) => handleFormChange('assunto', e.target.value)}
                  className={errors.assunto ? 'border-red-500' : ''}
                />
                {errors.assunto && <p className="text-xs text-red-500">{errors.assunto}</p>}
              </div>

              {/* Valor */}
              <div className="space-y-2">
                <Label>Valor (opcional)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">R$</span>
                  <Input
                    placeholder="0,00"
                    value={form.valor_display}
                    onChange={(e) => handleValorChange(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              {/* Data Inicio */}
              <div className="space-y-2">
                <Label>Data Inicio</Label>
                <Input
                  type="date"
                  value={form.data_inicio}
                  onChange={(e) => handleFormChange('data_inicio', e.target.value)}
                />
              </div>

              {/* Data Fim */}
              <div className="space-y-2">
                <Label>Data Fim</Label>
                <Input
                  type="date"
                  value={form.data_fim}
                  onChange={(e) => handleFormChange('data_fim', e.target.value)}
                />
              </div>

              {/* Observacoes */}
              <div className="space-y-2 sm:col-span-2">
                <Label>Observacoes</Label>
                <Textarea
                  placeholder="Observacoes adicionais..."
                  value={form.observacoes}
                  onChange={(e) => handleFormChange('observacoes', e.target.value)}
                  rows={3}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Template Variables */}
      {step === 3 && selectedModelo && (
        <Card>
          <CardHeader>
            <CardTitle>Variaveis do Modelo</CardTitle>
            <p className="text-sm text-slate-500">
              Preencha os campos abaixo para completar o contrato.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {(!selectedModelo.campos_variaveis || selectedModelo.campos_variaveis.length === 0) ? (
              <p className="text-sm text-slate-500">
                Este modelo nao possui variaveis para preencher.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {selectedModelo.campos_variaveis.map((campo) => (
                  <div key={campo.nome} className={`space-y-2 ${campo.tipo === 'textarea' ? 'sm:col-span-2' : ''}`}>
                    <Label>
                      {campo.label}
                      {campo.obrigatorio && ' *'}
                    </Label>
                    {renderVariableInput(campo, variableValues[campo.nome] ?? '', (v) => handleVariableChange(campo.nome, v, campo.tipo))}
                    {errors[campo.nome] && (
                      <p className="text-xs text-red-500">{errors[campo.nome]}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Step 4: Preview */}
      {step === 4 && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Preview do Contrato</CardTitle>
              <p className="text-sm text-slate-500">
                Revise o contrato antes de salvar como rascunho.
              </p>
            </CardHeader>
            <CardContent>
              <ContratoPreview html={filledHtml} />
            </CardContent>
          </Card>
        </div>
      )}

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          onClick={step === 1 ? () => navigate('/contratos') : handleBack}
        >
          <ArrowLeft className="h-4 w-4" />
          {step === 1 ? 'Voltar' : 'Etapa Anterior'}
        </Button>

        <div className="flex items-center gap-2">
          {step < 4 && step > 1 && (
            <Button onClick={handleNext}>
              Proxima Etapa
              <ArrowRight className="h-4 w-4" />
            </Button>
          )}
          {step === 4 && (
            <Button
              onClick={handleSave}
              disabled={createMutation.isPending}
            >
              {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Salvar Rascunho
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

// ---------- Helper: render variable input ----------

function renderVariableInput(
  campo: CampoVariavel,
  value: string,
  onChange: (value: string) => void
) {
  switch (campo.tipo) {
    case 'textarea':
      return (
        <Textarea
          placeholder={campo.label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={3}
        />
      )
    case 'date':
      return (
        <Input
          type="date"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )
    case 'number':
      return (
        <Input
          type="number"
          placeholder="0"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )
    case 'cpf_cnpj':
      return (
        <Input
          placeholder="000.000.000-00 ou 00.000.000/0001-00"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={18}
        />
      )
    case 'currency':
      return (
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">R$</span>
          <Input
            placeholder="0,00"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="pl-10"
          />
        </div>
      )
    default:
      return (
        <Input
          placeholder={campo.label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )
  }
}
