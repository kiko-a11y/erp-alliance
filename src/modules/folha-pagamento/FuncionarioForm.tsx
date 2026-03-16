import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import {
  useFuncionario,
  useCreateFuncionario,
  useUpdateFuncionario,
  type FuncionarioInsert,
} from './useFuncionarios'

function maskCPF(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11)
  return digits
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1-$2')
}

function formatCentavosInput(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
}

function parseBRLInput(str: string): number {
  const cleaned = str.replace(/[^\d,]/g, '').replace(',', '.')
  return Math.round(parseFloat(cleaned || '0') * 100)
}

type TipoContrato = 'clt' | 'pj' | 'estagiario'
type TipoConta = 'corrente' | 'poupanca'
type TipoPix = 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria'

interface FormData {
  nome: string
  cpf: string
  cargo: string
  departamento: string
  bu_id: string
  tipo_contrato: TipoContrato
  data_admissao: string
  data_demissao: string
  salario_bruto_display: string
  salario_bruto_centavos: number
  banco: string
  agencia: string
  conta: string
  tipo_conta: TipoConta | ''
  pix: string
  tipo_pix: TipoPix | ''
  observacoes: string
}

const INITIAL_FORM: FormData = {
  nome: '',
  cpf: '',
  cargo: '',
  departamento: '',
  bu_id: '',
  tipo_contrato: 'clt',
  data_admissao: '',
  data_demissao: '',
  salario_bruto_display: '',
  salario_bruto_centavos: 0,
  banco: '',
  agencia: '',
  conta: '',
  tipo_conta: '',
  pix: '',
  tipo_pix: '',
  observacoes: '',
}

export default function FuncionarioForm() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEditing = !!id
  const { user } = useAuth()

  const [form, setForm] = useState<FormData>(INITIAL_FORM)
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({})

  const [bus, setBus] = useState<Array<{ id: string; nome: string }>>([])

  useEffect(() => {
    supabase
      .from('business_units')
      .select('id, nome')
      .eq('ativo', true)
      .order('nome')
      .then(({ data }: { data: Array<{ id: string; nome: string }> | null }) => {
        if (data) setBus(data)
      })
  }, [])

  const { data: funcionario, isLoading: loadingFuncionario } = useFuncionario(id)
  const createMutation = useCreateFuncionario()
  const updateMutation = useUpdateFuncionario()

  useEffect(() => {
    if (funcionario) {
      setForm({
        nome: funcionario.nome || '',
        cpf: funcionario.cpf ? maskCPF(funcionario.cpf) : '',
        cargo: funcionario.cargo || '',
        departamento: funcionario.departamento || '',
        bu_id: funcionario.bu_id || '',
        tipo_contrato: funcionario.tipo_contrato || 'clt',
        data_admissao: funcionario.data_admissao || '',
        data_demissao: funcionario.data_demissao || '',
        salario_bruto_display: formatCentavosInput(funcionario.salario_bruto || 0),
        salario_bruto_centavos: funcionario.salario_bruto || 0,
        banco: funcionario.dados_bancarios?.banco || '',
        agencia: funcionario.dados_bancarios?.agencia || '',
        conta: funcionario.dados_bancarios?.conta || '',
        tipo_conta: (funcionario.dados_bancarios?.tipo_conta as TipoConta) || '',
        pix: funcionario.dados_bancarios?.pix || '',
        tipo_pix: (funcionario.dados_bancarios?.tipo_pix as TipoPix) || '',
        observacoes: funcionario.observacoes || '',
      })
    }
  }, [funcionario])

  function updateField(field: keyof FormData, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  function handleSalarioChange(value: string) {
    const centavos = parseBRLInput(value)
    setForm((prev) => ({
      ...prev,
      salario_bruto_display: value,
      salario_bruto_centavos: centavos,
    }))
  }

  function handleSalarioBlur() {
    setForm((prev) => ({
      ...prev,
      salario_bruto_display: formatCentavosInput(prev.salario_bruto_centavos),
    }))
  }

  function validate(): boolean {
    const newErrors: Partial<Record<string, string>> = {}

    if (!form.nome.trim()) newErrors.nome = 'Nome e obrigatorio'
    if (!form.bu_id) newErrors.bu_id = 'Business Unit e obrigatoria'
    if (!form.data_admissao) newErrors.data_admissao = 'Data de admissao e obrigatoria'
    if (form.salario_bruto_centavos <= 0) newErrors.salario_bruto = 'Salario bruto e obrigatorio'

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validate()) return

    const payload: FuncionarioInsert = {
      nome: form.nome.trim(),
      cpf: form.cpf.replace(/\D/g, '') || undefined,
      cargo: form.cargo.trim() || undefined,
      departamento: form.departamento.trim() || undefined,
      bu_id: form.bu_id,
      tipo_contrato: form.tipo_contrato,
      data_admissao: form.data_admissao,
      data_demissao: form.data_demissao || undefined,
      salario_bruto: form.salario_bruto_centavos,
      dados_bancarios: {
        banco: form.banco || undefined,
        agencia: form.agencia || undefined,
        conta: form.conta || undefined,
        tipo_conta: (form.tipo_conta as TipoConta) || undefined,
        pix: form.pix || undefined,
        tipo_pix: (form.tipo_pix as TipoPix) || undefined,
      },
      observacoes: form.observacoes.trim() || undefined,
      created_by: user?.id || '',
    }

    if (isEditing) {
      updateMutation.mutate(
        { id, ...payload },
        { onSuccess: () => navigate('/funcionarios') }
      )
    } else {
      createMutation.mutate(payload, {
        onSuccess: () => navigate('/funcionarios'),
      })
    }
  }

  const saving = createMutation.isPending || updateMutation.isPending
  const mutationError = createMutation.error || updateMutation.error

  if (isEditing && loadingFuncionario) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/funcionarios')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            {isEditing ? 'Editar Funcionario' : 'Novo Funcionario'}
          </h1>
          <p className="text-sm text-slate-500">
            {isEditing ? 'Atualize os dados do funcionario' : 'Preencha os dados para cadastrar'}
          </p>
        </div>
      </div>

      {mutationError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {mutationError.message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dados Pessoais</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Nome *</Label>
                <Input
                  value={form.nome}
                  onChange={(e) => updateField('nome', e.target.value)}
                  error={!!errors.nome}
                />
                {errors.nome && <p className="text-xs text-red-600">{errors.nome}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>CPF</Label>
                <Input
                  value={form.cpf}
                  onChange={(e) => updateField('cpf', maskCPF(e.target.value))}
                  placeholder="000.000.000-00"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Cargo</Label>
                <Input
                  value={form.cargo}
                  onChange={(e) => updateField('cargo', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Departamento</Label>
                <Input
                  value={form.departamento}
                  onChange={(e) => updateField('departamento', e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Vinculo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Business Unit *</Label>
              <Select value={form.bu_id} onValueChange={(v) => updateField('bu_id', v)}>
                <SelectTrigger className={errors.bu_id ? 'border-red-500' : ''}>
                  <SelectValue placeholder="Selecione a BU" />
                </SelectTrigger>
                <SelectContent>
                  {bus.map((bu) => (
                    <SelectItem key={bu.id} value={bu.id}>
                      {bu.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.bu_id && <p className="text-xs text-red-600">{errors.bu_id}</p>}
            </div>

            <div className="space-y-1.5">
              <Label>Tipo de Contrato</Label>
              <div className="flex gap-6">
                {([
                  ['clt', 'CLT'],
                  ['pj', 'PJ'],
                  ['estagiario', 'Estagiario'],
                ] as const).map(([value, label]) => (
                  <label key={value} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="tipo_contrato"
                      checked={form.tipo_contrato === value}
                      onChange={() => updateField('tipo_contrato', value)}
                      className="accent-slate-800"
                    />
                    <span className="text-sm">{label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Data de Admissao *</Label>
                <Input
                  type="date"
                  value={form.data_admissao}
                  onChange={(e) => updateField('data_admissao', e.target.value)}
                  error={!!errors.data_admissao}
                />
                {errors.data_admissao && <p className="text-xs text-red-600">{errors.data_admissao}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Data de Demissao</Label>
                <Input
                  type="date"
                  value={form.data_demissao}
                  onChange={(e) => updateField('data_demissao', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Salario Bruto *</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">R$</span>
                  <Input
                    value={form.salario_bruto_display}
                    onChange={(e) => handleSalarioChange(e.target.value)}
                    onBlur={handleSalarioBlur}
                    className="pl-10"
                    placeholder="0,00"
                    error={!!errors.salario_bruto}
                  />
                </div>
                {errors.salario_bruto && <p className="text-xs text-red-600">{errors.salario_bruto}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tipo de Conta</Label>
                <Select value={form.tipo_conta} onValueChange={(v) => updateField('tipo_conta', v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="corrente">Corrente</SelectItem>
                    <SelectItem value="poupanca">Poupanca</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Tipo de Pix</Label>
                <Select value={form.tipo_pix} onValueChange={(v) => updateField('tipo_pix', v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cpf">CPF</SelectItem>
                    <SelectItem value="cnpj">CNPJ</SelectItem>
                    <SelectItem value="email">E-mail</SelectItem>
                    <SelectItem value="telefone">Telefone</SelectItem>
                    <SelectItem value="aleatoria">Chave Aleatoria</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Chave Pix</Label>
              <Input
                value={form.pix}
                onChange={(e) => updateField('pix', e.target.value)}
              />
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
              rows={4}
              placeholder="Observacoes sobre o funcionario..."
            />
          </CardContent>
        </Card>

        <Separator />

        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/funcionarios')}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditing ? 'Salvar Alteracoes' : 'Cadastrar Funcionario'}
          </Button>
        </div>
      </form>
    </div>
  )
}
