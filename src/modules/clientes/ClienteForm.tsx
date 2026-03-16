import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Search, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { validateCNPJ, validateCPF, formatCNPJ, formatCPF } from '@/lib/formatters'
import { useCnpjLookup } from '@/modules/fornecedores/useFornecedores'
import {
  useCliente,
  useCreateCliente,
  useUpdateCliente,
  type ClienteInsert,
} from './useClientes'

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
  // Contato
  responsavel: string
  telefone: string
  email: string
}

const INITIAL_FORM: FormData = {
  tipo_pessoa: 'juridica',
  cnpj: '',
  cpf: '',
  razao_social: '',
  nome_fantasia: '',
  responsavel: '',
  telefone: '',
  email: '',
}

// ---------- Component ----------

export default function ClienteForm() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEditing = !!id

  const [form, setForm] = useState<FormData>(INITIAL_FORM)
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({})
  const [cnpjLoaded, setCnpjLoaded] = useState(false)

  const { data: cliente, isLoading: loadingCliente } = useCliente(id)
  const createMutation = useCreateCliente()
  const updateMutation = useUpdateCliente()
  const cnpjLookup = useCnpjLookup()

  // Preenche form ao editar
  useEffect(() => {
    if (cliente) {
      setForm({
        tipo_pessoa: cliente.cpf && !cliente.cnpj ? 'fisica' : 'juridica',
        cnpj: cliente.cnpj ? formatCNPJ(cliente.cnpj) : '',
        cpf: cliente.cpf ? formatCPF(cliente.cpf) : '',
        razao_social: cliente.razao_social || '',
        nome_fantasia: cliente.nome_fantasia || '',
        responsavel: cliente.contato?.responsavel || '',
        telefone: cliente.contato?.telefone || '',
        email: cliente.contato?.email || '',
      })
    }
  }, [cliente])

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
        setForm((prev) => ({
          ...prev,
          razao_social: data.razao_social || '',
          nome_fantasia: data.nome_fantasia || '',
          telefone: data.ddd_telefone_1 ? maskPhone(data.ddd_telefone_1) : '',
          email: data.email || '',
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
      if (cnpjDigits && !validateCNPJ(cnpjDigits)) {
        newErrors.cnpj = 'CNPJ invalido'
      }
    } else {
      const cpfDigits = form.cpf.replace(/\D/g, '')
      if (cpfDigits && !validateCPF(cpfDigits)) {
        newErrors.cpf = 'CPF invalido'
      }
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!validate()) return

    const payload: ClienteInsert = {
      cnpj: form.tipo_pessoa === 'juridica' ? form.cnpj.replace(/\D/g, '') || undefined : undefined,
      cpf: form.tipo_pessoa === 'fisica' ? form.cpf.replace(/\D/g, '') || undefined : undefined,
      razao_social: form.razao_social.trim(),
      nome_fantasia: form.nome_fantasia.trim() || undefined,
      contato: {
        responsavel: form.responsavel || undefined,
        telefone: form.telefone || undefined,
        email: form.email || undefined,
      },
    }

    if (isEditing) {
      updateMutation.mutate(
        { id, ...payload },
        { onSuccess: () => navigate(`/clientes/${id}`) }
      )
    } else {
      createMutation.mutate(payload, {
        onSuccess: (data) => navigate(`/clientes/${data.id}`),
      })
    }
  }

  const saving = createMutation.isPending || updateMutation.isPending
  const mutationError = createMutation.error || updateMutation.error

  if (isEditing && loadingCliente) {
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
        <Button variant="ghost" size="icon" onClick={() => navigate('/clientes')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            {isEditing ? 'Editar Cliente' : 'Novo Cliente'}
          </h1>
          <p className="text-sm text-slate-500">
            {isEditing ? 'Atualize os dados do cliente' : 'Preencha os dados para cadastrar'}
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
                <Label>CNPJ</Label>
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
                <Label>CPF</Label>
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

        <Separator />

        {/* Acoes */}
        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(isEditing ? `/clientes/${id}` : '/clientes')}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditing ? 'Salvar Alteracoes' : 'Cadastrar Cliente'}
          </Button>
        </div>
      </form>
    </div>
  )
}
