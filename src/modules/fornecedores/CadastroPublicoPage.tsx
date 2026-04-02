import { useState, type FormEvent } from 'react'
import { Loader2, Search, CheckCircle2, AlertTriangle } from 'lucide-react'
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
import { validateCNPJ, validateCPF } from '@/lib/formatters'
import { supabase } from '@/lib/supabase'
import { CATEGORIAS_FORNECEDOR } from './useFornecedores'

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
type PageStage = 'form' | 'success'

interface FormData {
  tipo_pessoa: TipoPessoa
  cnpj: string
  cpf: string
  razao_social: string
  nome_fantasia: string
  tipo_servico: string
  categoria: string
  situacao_cadastral: string
  inscricao_municipal: string
  inscricao_estadual: string
  logradouro: string
  numero: string
  complemento: string
  bairro: string
  cidade: string
  uf: string
  cep: string
  telefone: string
  email: string
  responsavel: string
  banco: string
  agencia: string
  conta: string
  tipo_conta: string
  pix: string
  tipo_pix: string
  condicao_pagamento: string
}

const INITIAL_FORM: FormData = {
  tipo_pessoa: 'juridica',
  cnpj: '',
  cpf: '',
  razao_social: '',
  nome_fantasia: '',
  tipo_servico: '',
  categoria: '',
  situacao_cadastral: '',
  inscricao_municipal: '',
  inscricao_estadual: '',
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
}

const UF_LIST = [
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
  'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN',
  'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO',
]

// ---------- Component ----------

export default function CadastroPublicoPage() {
  const [stage, setStage] = useState<PageStage>('form')
  const [form, setForm] = useState<FormData>(INITIAL_FORM)
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [lookupLoading, setLookupLoading] = useState(false)
  const [cnpjLoaded, setCnpjLoaded] = useState(false)

  function updateField(field: keyof FormData, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  // CNPJ auto-lookup via BrasilAPI
  async function handleCnpjLookup() {
    const cnpjDigits = form.cnpj.replace(/\D/g, '')

    if (!validateCNPJ(cnpjDigits)) {
      setErrors((prev) => ({ ...prev, cnpj: 'CNPJ invalido' }))
      return
    }

    setLookupLoading(true)
    try {
      const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpjDigits}`)
      if (!res.ok) throw new Error('CNPJ nao encontrado')
      const data = await res.json()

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
      }))
      setCnpjLoaded(true)
      setErrors((prev) => ({ ...prev, cnpj: undefined }))
    } catch {
      setErrors((prev) => ({ ...prev, cnpj: 'CNPJ nao encontrado na Receita Federal' }))
    } finally {
      setLookupLoading(false)
    }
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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!validate()) return

    setSubmitting(true)
    setSubmitError(null)

    const payload = {
      cnpj: form.tipo_pessoa === 'juridica' ? form.cnpj.replace(/\D/g, '') : undefined,
      cpf: form.tipo_pessoa === 'fisica' ? form.cpf.replace(/\D/g, '') : undefined,
      razao_social: form.razao_social.trim(),
      nome_fantasia: form.nome_fantasia.trim() || undefined,
      tipo_servico: form.tipo_servico.trim() || undefined,
      categoria: form.categoria || undefined,
      situacao_cadastral: form.situacao_cadastral || undefined,
      inscricao_municipal: form.inscricao_municipal.trim() || undefined,
      inscricao_estadual: form.inscricao_estadual.trim() || undefined,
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
        tipo_conta: form.tipo_conta || undefined,
        pix: form.pix || undefined,
        tipo_pix: form.tipo_pix || undefined,
        condicao_pagamento: form.condicao_pagamento || undefined,
      },
    }

    try {
      // Verificar se já existe fornecedor com mesmo CNPJ/CPF
      const docField = payload.cnpj ? 'cnpj' : 'cpf'
      const docValue = payload.cnpj || payload.cpf
      if (docValue) {
        const { data: existing } = await supabase
          .from('fornecedores')
          .select('id')
          .eq(docField, docValue)
          .limit(1)
        if (existing && existing.length > 0) {
          setSubmitError('Este CNPJ/CPF já está cadastrado. Seu cadastro está em análise ou já foi aprovado.')
          setSubmitting(false)
          return
        }
      }

      const { error } = await supabase.from('fornecedores').insert({
        cnpj: payload.cnpj || null,
        cpf: payload.cpf || null,
        razao_social: payload.razao_social,
        nome_fantasia: payload.nome_fantasia || null,
        tipo_servico: payload.tipo_servico || null,
        categoria: payload.categoria || 'servicos',
        situacao_cadastral: payload.situacao_cadastral || null,
        inscricao_municipal: payload.inscricao_municipal || null,
        inscricao_estadual: payload.inscricao_estadual || null,
        endereco: payload.endereco,
        contato: payload.contato,
        dados_bancarios: payload.dados_bancarios,
        status_cadastro: 'pendente',
      })

      if (error) throw new Error(error.message)

      setStage('success')
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Erro desconhecido')
    } finally {
      setSubmitting(false)
    }
  }

  // Tela de sucesso
  if (stage === 'success') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
            <CheckCircle2 className="h-8 w-8 text-emerald-600" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800">Cadastro enviado!</h1>
          <p className="text-slate-600">
            Seus dados foram recebidos com sucesso. Nossa equipe ira analisar e aprovar seu cadastro em breve.
          </p>
          <Button variant="outline" onClick={() => { setStage('form'); setForm(INITIAL_FORM); setCnpjLoaded(false) }}>
            Enviar outro cadastro
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Header */}
        <div className="text-center space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">naSala</h1>
          <p className="text-sm text-slate-500">Cadastro de Fornecedor</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Preencha seus dados para se cadastrar como fornecedor
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-500 mb-4">
              Apos o envio, nosso time ira analisar e aprovar seu cadastro.
            </p>
          </CardContent>
        </Card>

        {submitError && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {submitError}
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
                      disabled={lookupLoading || form.cnpj.replace(/\D/g, '').length < 14}
                    >
                      {lookupLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : cnpjLoaded ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Search className="h-4 w-4" />
                      )}
                      Consultar
                    </Button>
                  </div>
                  {errors.cnpj && <p className="text-xs text-red-600">{errors.cnpj}</p>}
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
                  {errors.cpf && <p className="text-xs text-red-600">{errors.cpf}</p>}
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
                  {errors.razao_social && <p className="text-xs text-red-600">{errors.razao_social}</p>}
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

          {/* Submit */}
          <div className="flex items-center justify-end">
            <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Enviar Cadastro
            </Button>
          </div>
        </form>

        <p className="text-center text-xs text-slate-400 pb-8">
          &copy; {new Date().getFullYear()} naSala ERP. Todos os direitos reservados.
        </p>
      </div>
    </div>
  )
}
