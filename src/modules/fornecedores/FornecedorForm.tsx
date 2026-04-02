import { useState, useEffect } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Search, CheckCircle2 } from 'lucide-react'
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { validateCNPJ, validateCPF, formatCNPJ, formatCPF } from '@/lib/formatters'
import {
  useFornecedor,
  useCreateFornecedor,
  useUpdateFornecedor,
  useCnpjLookup,
  useDistinctSubgrupoNames,
  CATEGORIAS_FORNECEDOR,
  type FornecedorInsert,
} from './useFornecedores'

// ---------- Mask helpers ----------

function maskCNPJ(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 14)
  return digits
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
}

function maskCPF(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11)
  return digits
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1-$2')
}

function maskCEP(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8)
  return digits.replace(/^(\d{5})(\d)/, '$1-$2')
}

function maskPhone(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11)
  if (digits.length <= 10) {
    return digits
      .replace(/^(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{4})(\d)/, '$1-$2')
  }
  return digits
    .replace(/^(\d{2})(\d)/, '($1) $2')
    .replace(/(\d{5})(\d)/, '$1-$2')
}

// ---------- Types ----------

type TipoPessoa = 'juridica' | 'fisica'

interface FormData {
  tipo_pessoa: TipoPessoa
  cnpj: string
  cpf: string
  razao_social: string
  nome_fantasia: string
  categoria: string
  tipo_servico: string
  situacao_cadastral: string
  inscricao_municipal: string
  inscricao_estadual: string
  is_interno: boolean
  // Endereco
  logradouro: string
  numero: string
  complemento: string
  bairro: string
  cidade: string
  uf: string
  cep: string
  // Contato
  telefone: string
  email: string
  responsavel: string
  // Dados bancarios
  banco: string
  agencia: string
  conta: string
  tipo_conta: string
  pix: string
  tipo_pix: string
  condicao_pagamento: string
  subgrupo_padrao: string
  regime_tributario: string
}

const INITIAL_FORM: FormData = {
  tipo_pessoa: 'juridica',
  cnpj: '',
  cpf: '',
  razao_social: '',
  nome_fantasia: '',
  categoria: '',
  tipo_servico: '',
  situacao_cadastral: '',
  inscricao_municipal: '',
  inscricao_estadual: '',
  is_interno: false,
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: '',
  cep: '',
  telefone: '',
  email: '',
  responsavel: '',
  banco: '',
  agencia: '',
  conta: '',
  tipo_conta: '',
  pix: '',
  tipo_pix: '',
  condicao_pagamento: '',
  subgrupo_padrao: '',
  regime_tributario: '',
}

const UF_LIST = [
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
  'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN',
  'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO',
]

// ---------- Component ----------

export default function FornecedorForm() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const isEditing = !!id

  const [form, setForm] = useState<FormData>(() => {
    const cnpjParam = searchParams.get('cnpj')
    const razaoParam = searchParams.get('razao')
    if (!isEditing && (cnpjParam || razaoParam)) {
      return {
        ...INITIAL_FORM,
        cnpj: cnpjParam ? maskCNPJ(cnpjParam) : '',
        razao_social: razaoParam || '',
      }
    }
    return INITIAL_FORM
  })
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({})
  const [cnpjLoaded, setCnpjLoaded] = useState(false)

  const { data: fornecedor, isLoading: loadingFornecedor } = useFornecedor(id)
  const createMutation = useCreateFornecedor()
  const updateMutation = useUpdateFornecedor()
  const cnpjLookup = useCnpjLookup()
  const { data: subgrupoNomes } = useDistinctSubgrupoNames()

  // Preenche form ao editar
  useEffect(() => {
    if (fornecedor) {
      setForm({
        tipo_pessoa: fornecedor.cpf && !fornecedor.cnpj ? 'fisica' : 'juridica',
        cnpj: fornecedor.cnpj ? formatCNPJ(fornecedor.cnpj) : '',
        cpf: fornecedor.cpf ? formatCPF(fornecedor.cpf) : '',
        razao_social: fornecedor.razao_social || '',
        nome_fantasia: fornecedor.nome_fantasia || '',
        categoria: fornecedor.categoria || '',
        tipo_servico: fornecedor.tipo_servico || '',
        situacao_cadastral: fornecedor.situacao_cadastral || '',
        inscricao_municipal: fornecedor.inscricao_municipal || '',
        inscricao_estadual: fornecedor.inscricao_estadual || '',
        is_interno: fornecedor.is_interno ?? false,
        logradouro: fornecedor.endereco?.logradouro || '',
        numero: fornecedor.endereco?.numero || '',
        complemento: fornecedor.endereco?.complemento || '',
        bairro: fornecedor.endereco?.bairro || '',
        cidade: fornecedor.endereco?.cidade || '',
        uf: fornecedor.endereco?.uf || '',
        cep: fornecedor.endereco?.cep || '',
        telefone: fornecedor.contato?.telefone || '',
        email: fornecedor.contato?.email || '',
        responsavel: fornecedor.contato?.responsavel || '',
        banco: fornecedor.dados_bancarios?.banco || '',
        agencia: fornecedor.dados_bancarios?.agencia || '',
        conta: fornecedor.dados_bancarios?.conta || '',
        tipo_conta: fornecedor.dados_bancarios?.tipo_conta || '',
        pix: fornecedor.dados_bancarios?.pix || '',
        tipo_pix: fornecedor.dados_bancarios?.tipo_pix || '',
        condicao_pagamento: fornecedor.dados_bancarios?.condicao_pagamento || '',
        subgrupo_padrao: fornecedor.subgrupo_padrao || '',
        regime_tributario: (fornecedor as any).regime_tributario || '',
      })
    }
  }, [fornecedor])

  function updateField(field: keyof FormData, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  // Auto-lookup CNPJ
  async function handleCnpjLookup() {
    const cnpjDigits = form.cnpj.replace(/\D/g, '')

    if (!validateCNPJ(cnpjDigits)) {
      setErrors((prev) => ({ ...prev, cnpj: 'CNPJ invalido' }))
      return
    }

    cnpjLookup.mutate(cnpjDigits, {
      onSuccess: (data) => {
        // Detectar regime tributário automaticamente
        let regime = ''
        if (data.opcao_pelo_mei) {
          regime = 'mei'
        } else if (data.opcao_pelo_simples) {
          regime = 'simples'
        } else if (data.porte === '03' || data.descricao_porte?.toLowerCase().includes('grande')) {
          regime = 'real'
        } else {
          regime = 'presumido'
        }

        setForm((prev) => ({
          ...prev,
          razao_social: data.razao_social || '',
          nome_fantasia: data.nome_fantasia || '',
          situacao_cadastral: data.situacao_cadastral || '',
          categoria: prev.categoria || 'Servicos',
          logradouro: data.logradouro || '',
          numero: data.numero || '',
          complemento: data.complemento || '',
          bairro: data.bairro || '',
          cidade: data.municipio || '',
          uf: data.uf || '',
          cep: data.cep ? maskCEP(data.cep) : '',
          telefone: data.ddd_telefone_1 ? maskPhone(data.ddd_telefone_1) : '',
          email: data.email || '',
          regime_tributario: regime,
        }))
        setCnpjLoaded(true)
        setErrors((prev) => ({ ...prev, cnpj: undefined }))
      },
      onError: () => {
        setErrors((prev) => ({
          ...prev,
          cnpj: 'CNPJ nao encontrado na Receita Federal',
        }))
      },
    })
  }

  function validate(): boolean {
    const newErrors: Partial<Record<keyof FormData, string>> = {}

    if (!form.razao_social.trim()) {
      newErrors.razao_social = 'Razao social e obrigatoria'
    }

    if (form.tipo_pessoa === 'juridica') {
      const cnpjDigits = form.cnpj.replace(/\D/g, '')
      if (!cnpjDigits) {
        newErrors.cnpj = 'CNPJ e obrigatorio'
      } else if (!validateCNPJ(cnpjDigits)) {
        newErrors.cnpj = 'CNPJ invalido'
      }
    } else {
      const cpfDigits = form.cpf.replace(/\D/g, '')
      if (!cpfDigits) {
        newErrors.cpf = 'CPF e obrigatorio'
      } else if (!validateCPF(cpfDigits)) {
        newErrors.cpf = 'CPF invalido'
      }
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!validate()) return

    const payload: FornecedorInsert = {
      cnpj: form.tipo_pessoa === 'juridica' ? form.cnpj.replace(/\D/g, '') : undefined,
      cpf: form.tipo_pessoa === 'fisica' ? form.cpf.replace(/\D/g, '') : undefined,
      razao_social: form.razao_social.trim(),
      nome_fantasia: form.nome_fantasia.trim() || undefined,
      categoria: form.categoria || undefined,
      tipo_servico: form.tipo_servico.trim() || undefined,
      situacao_cadastral: form.situacao_cadastral || undefined,
      inscricao_municipal: form.inscricao_municipal.trim() || undefined,
      inscricao_estadual: form.inscricao_estadual.trim() || undefined,
      is_interno: form.is_interno,
      subgrupo_padrao: form.subgrupo_padrao.trim() || undefined,
      regime_tributario: form.regime_tributario || undefined,
      endereco: {
        logradouro: form.logradouro || undefined,
        numero: form.numero || undefined,
        complemento: form.complemento || undefined,
        bairro: form.bairro || undefined,
        cidade: form.cidade || undefined,
        uf: form.uf || undefined,
        cep: form.cep.replace(/\D/g, '') || undefined,
      },
      contato: {
        telefone: form.telefone || undefined,
        email: form.email || undefined,
        responsavel: form.responsavel || undefined,
      },
      dados_bancarios: {
        banco: form.banco || undefined,
        agencia: form.agencia || undefined,
        conta: form.conta || undefined,
        tipo_conta: (form.tipo_conta as 'corrente' | 'poupanca') || undefined,
        pix: form.pix || undefined,
        tipo_pix: (form.tipo_pix as 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria') || undefined,
        condicao_pagamento: (form.condicao_pagamento as 'pix' | 'ted' | 'boleto') || undefined,
      },
    }

    if (isEditing) {
      updateMutation.mutate(
        { id, ...payload },
        { onSuccess: () => navigate(`/fornecedores/${id}`) }
      )
    } else {
      createMutation.mutate(payload, {
        onSuccess: (data) => navigate(`/fornecedores/${data.id}`),
      })
    }
  }

  const saving = createMutation.isPending || updateMutation.isPending
  const mutationError = createMutation.error || updateMutation.error

  if (isEditing && loadingFornecedor) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/fornecedores')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            {isEditing ? 'Editar Fornecedor' : 'Novo Fornecedor'}
          </h1>
          <p className="text-sm text-slate-500">
            {isEditing ? 'Atualize os dados do fornecedor' : 'Preencha os dados para cadastrar'}
          </p>
        </div>
      </div>

      {mutationError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {mutationError.message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Identificacao */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Identificacao</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Tipo pessoa */}
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="tipo_pessoa"
                  checked={form.tipo_pessoa === 'juridica'}
                  onChange={() => updateField('tipo_pessoa', 'juridica')}
                  className="accent-slate-800"
                />
                <span className="text-sm">Pessoa Juridica (CNPJ)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="tipo_pessoa"
                  checked={form.tipo_pessoa === 'fisica'}
                  onChange={() => updateField('tipo_pessoa', 'fisica')}
                  className="accent-slate-800"
                />
                <span className="text-sm">Pessoa Fisica (CPF)</span>
              </label>
            </div>

            {/* CNPJ com busca */}
            {form.tipo_pessoa === 'juridica' ? (
              <div className="space-y-1.5">
                <Label>CNPJ *</Label>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <Input
                      value={form.cnpj}
                      onChange={(e) => {
                        updateField('cnpj', maskCNPJ(e.target.value))
                        setCnpjLoaded(false)
                      }}
                      placeholder="00.000.000/0000-00"
                      error={!!errors.cnpj}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCnpjLookup}
                    disabled={cnpjLookup.isPending || form.cnpj.replace(/\D/g, '').length < 14}
                  >
                    {cnpjLookup.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : cnpjLoaded ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Search className="h-4 w-4" />
                    )}
                    Consultar
                  </Button>
                </div>
                {errors.cnpj && (
                  <p className="text-xs text-red-600">{errors.cnpj}</p>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label>CPF *</Label>
                <Input
                  value={form.cpf}
                  onChange={(e) => updateField('cpf', maskCPF(e.target.value))}
                  placeholder="000.000.000-00"
                  error={!!errors.cpf}
                />
                {errors.cpf && (
                  <p className="text-xs text-red-600">{errors.cpf}</p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Razao Social *</Label>
                <Input
                  value={form.razao_social}
                  onChange={(e) => updateField('razao_social', e.target.value)}
                  error={!!errors.razao_social}
                />
                {errors.razao_social && (
                  <p className="text-xs text-red-600">{errors.razao_social}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Nome Fantasia</Label>
                <Input
                  value={form.nome_fantasia}
                  onChange={(e) => updateField('nome_fantasia', e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Categoria</Label>
                <Select value={form.categoria} onValueChange={(v) => updateField('categoria', v === '_none' ? '' : v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Nenhuma</SelectItem>
                    {CATEGORIAS_FORNECEDOR.map((cat) => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {form.situacao_cadastral && (
                <div className="space-y-1.5">
                  <Label>Situacao Cadastral (Receita Federal)</Label>
                  <Input value={form.situacao_cadastral} disabled />
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Tipo de Servico Prestado</Label>
              <Input
                value={form.tipo_servico}
                onChange={(e) => updateField('tipo_servico', e.target.value)}
                placeholder="Ex: sonorizacao, cenografia, locacao de banheiros..."
              />
            </div>

            <div className="space-y-1.5">
              <Label>Subgrupo Padrao (Orcamento)</Label>
              <div className="relative">
                <Input
                  value={form.subgrupo_padrao}
                  onChange={(e) => updateField('subgrupo_padrao', e.target.value)}
                  placeholder="Ex: Cenografia, Sonorizacao..."
                  list="subgrupos-sugestoes"
                />
                <datalist id="subgrupos-sugestoes">
                  {subgrupoNomes?.map((nome) => (
                    <option key={nome} value={nome} />
                  ))}
                </datalist>
              </div>
              <p className="text-xs text-slate-400">
                Ao selecionar este fornecedor na planilha de orcamento, o subgrupo sera preenchido automaticamente
              </p>
            </div>

            <div className="space-y-1.5">
              <Label>Regime Tributario</Label>
              <Select value={form.regime_tributario || '_none'} onValueChange={(v) => updateField('regime_tributario', v === '_none' ? '' : v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o regime..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">Nao informado</SelectItem>
                  <SelectItem value="mei">MEI</SelectItem>
                  <SelectItem value="simples">Simples Nacional</SelectItem>
                  <SelectItem value="presumido">Lucro Presumido</SelectItem>
                  <SelectItem value="real">Lucro Real</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-slate-400">
                {form.regime_tributario === 'mei' || form.regime_tributario === 'simples'
                  ? '⚠️ Simples/MEI: impostos federais (IRRF, PIS, COFINS, CSLL) nao sao retidos'
                  : form.regime_tributario === 'presumido' || form.regime_tributario === 'real'
                  ? 'Retencao de impostos federais aplicavel'
                  : 'Preenchido automaticamente ao consultar CNPJ'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Inscricao Municipal</Label>
                <Input
                  value={form.inscricao_municipal}
                  onChange={(e) => updateField('inscricao_municipal', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Inscricao Estadual</Label>
                <Input
                  value={form.inscricao_estadual}
                  onChange={(e) => updateField('inscricao_estadual', e.target.value)}
                />
              </div>
            </div>

            {/* Fornecedor Interno */}
            <div className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
              <input
                type="checkbox"
                id="is_interno"
                checked={form.is_interno}
                onChange={(e) => setForm((prev) => ({ ...prev, is_interno: e.target.checked }))}
                className="mt-0.5 accent-slate-800"
              />
              <label htmlFor="is_interno" className="cursor-pointer">
                <p className="text-sm font-medium text-slate-700">Fornecedor Interno</p>
                <p className="text-xs text-slate-500">Marcar se este fornecedor representa a equipe interna da naSala</p>
              </label>
            </div>
          </CardContent>
        </Card>

        {/* Endereco */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Endereco</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Logradouro</Label>
                <Input
                  value={form.logradouro}
                  onChange={(e) => updateField('logradouro', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Numero</Label>
                <Input
                  value={form.numero}
                  onChange={(e) => updateField('numero', e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Complemento</Label>
                <Input
                  value={form.complemento}
                  onChange={(e) => updateField('complemento', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Bairro</Label>
                <Input
                  value={form.bairro}
                  onChange={(e) => updateField('bairro', e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Cidade</Label>
                <Input
                  value={form.cidade}
                  onChange={(e) => updateField('cidade', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>UF</Label>
                <Select value={form.uf} onValueChange={(v) => updateField('uf', v === '_none' ? '' : v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="UF" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">-</SelectItem>
                    {UF_LIST.map((uf) => (
                      <SelectItem key={uf} value={uf}>{uf}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>CEP</Label>
                <Input
                  value={form.cep}
                  onChange={(e) => updateField('cep', maskCEP(e.target.value))}
                  placeholder="00000-000"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Contato */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Contato</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Responsavel</Label>
                <Input
                  value={form.responsavel}
                  onChange={(e) => updateField('responsavel', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Telefone</Label>
                <Input
                  value={form.telefone}
                  onChange={(e) => updateField('telefone', maskPhone(e.target.value))}
                  placeholder="(00) 00000-0000"
                />
              </div>
              <div className="space-y-1.5">
                <Label>E-mail</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField('email', e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Dados Bancarios */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dados Bancarios</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Banco</Label>
                <Input
                  value={form.banco}
                  onChange={(e) => updateField('banco', e.target.value)}
                  placeholder="Ex: 033 - Santander"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Agencia</Label>
                <Input
                  value={form.agencia}
                  onChange={(e) => updateField('agencia', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Conta</Label>
                <Input
                  value={form.conta}
                  onChange={(e) => updateField('conta', e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Tipo de Conta</Label>
                <Select value={form.tipo_conta} onValueChange={(v) => updateField('tipo_conta', v === '_none' ? '' : v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">-</SelectItem>
                    <SelectItem value="corrente">Corrente</SelectItem>
                    <SelectItem value="poupanca">Poupanca</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Chave Pix</Label>
                <Input
                  value={form.pix}
                  onChange={(e) => updateField('pix', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Tipo de Chave Pix</Label>
                <Select value={form.tipo_pix} onValueChange={(v) => updateField('tipo_pix', v === '_none' ? '' : v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">-</SelectItem>
                    <SelectItem value="cpf">CPF</SelectItem>
                    <SelectItem value="cnpj">CNPJ</SelectItem>
                    <SelectItem value="email">E-mail</SelectItem>
                    <SelectItem value="telefone">Telefone</SelectItem>
                    <SelectItem value="aleatoria">Aleatoria</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Condicao de Pagamento</Label>
                <Select value={form.condicao_pagamento} onValueChange={(v) => updateField('condicao_pagamento', v === '_none' ? '' : v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">-</SelectItem>
                    <SelectItem value="pix">PIX</SelectItem>
                    <SelectItem value="ted">TED</SelectItem>
                    <SelectItem value="boleto">Boleto</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        <Separator />

        {/* Acoes */}
        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(isEditing ? `/fornecedores/${id}` : '/fornecedores')}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditing ? 'Salvar Alteracoes' : 'Cadastrar Fornecedor'}
          </Button>
        </div>
      </form>
    </div>
  )
}
