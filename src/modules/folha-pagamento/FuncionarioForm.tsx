import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2, ArrowUpDown, DollarSign, History, Palmtree, FileX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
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
import { formatBRL } from '@/lib/formatters'
import {
  useFuncionario,
  useCreateFuncionario,
  useUpdateFuncionario,
  useReajusteSalario,
  useMudarCargo,
  type FuncionarioInsert,
} from './useFuncionarios'
import FeriasDialog from './components/FeriasDialog'
import RescisaoDialog from './components/RescisaoDialog'

// ---------- Constantes padronizadas ----------

export const AREAS_FUNCIONARIO = [
  'Adm / Financeiro',
  'Arquitetura',
  'Atendimento',
  'Comercial',
  'Criacao',
  'Gestao',
  'Manutencao',
  'Marketing',
  'Operacao',
  'Planejamento',
  'Producao',
  'Servicos Gerais',
] as const

export const CARGOS_FUNCIONARIO = [
  'Gestao',
  'Gerente',
  'Coordenador',
  'Senior',
  'Pleno',
  'Junior',
  'Estagiario',
  'Especialista',
] as const

export const NIVEIS_FUNCIONARIO = ['-', '1', '2', '3'] as const

export const REGIMES_TRIBUTARIOS = [
  { value: 'simples', label: 'Simples Nacional' },
  { value: 'presumido', label: 'Lucro Presumido' },
  { value: 'real', label: 'Lucro Real' },
] as const

// ---------- Helpers ----------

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
type RegimeTributario = 'simples' | 'presumido' | 'real'

type BenefitField =
  | 'salario_bruto'
  | 'vale_transporte'
  | 'vale_refeicao'
  | 'vale_alimentacao'
  | 'plano_saude'
  | 'plano_odontologico'
  | 'seguro_vida'
  | 'auxilio_home_office'
  | 'gympass'
  | 'outros_beneficios'

interface FormData {
  nome: string
  cpf: string
  cargo: string
  area: string
  nivel: string
  bu_id: string
  tipo_contrato: TipoContrato
  regime_tributario: RegimeTributario
  tem_decimo_terceiro: boolean
  data_admissao: string
  data_demissao: string
  salario_bruto_display: string
  salario_bruto_centavos: number
  vale_transporte_display: string
  vale_transporte_centavos: number
  vale_refeicao_display: string
  vale_refeicao_centavos: number
  vale_alimentacao_display: string
  vale_alimentacao_centavos: number
  plano_saude_display: string
  plano_saude_centavos: number
  plano_odontologico_display: string
  plano_odontologico_centavos: number
  seguro_vida_display: string
  seguro_vida_centavos: number
  auxilio_home_office_display: string
  auxilio_home_office_centavos: number
  gympass_display: string
  gympass_centavos: number
  outros_beneficios_display: string
  outros_beneficios_centavos: number
  rat_percentual: string
  rateio_bus: Record<string, number>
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
  area: '',
  nivel: '-',
  bu_id: '',
  tipo_contrato: 'clt',
  regime_tributario: 'simples',
  tem_decimo_terceiro: true,
  data_admissao: '',
  data_demissao: '',
  salario_bruto_display: '',
  salario_bruto_centavos: 0,
  vale_transporte_display: '',
  vale_transporte_centavos: 0,
  vale_refeicao_display: '',
  vale_refeicao_centavos: 0,
  vale_alimentacao_display: '',
  vale_alimentacao_centavos: 0,
  plano_saude_display: '',
  plano_saude_centavos: 0,
  plano_odontologico_display: '',
  plano_odontologico_centavos: 0,
  seguro_vida_display: '',
  seguro_vida_centavos: 0,
  auxilio_home_office_display: '',
  auxilio_home_office_centavos: 0,
  gympass_display: '',
  gympass_centavos: 0,
  outros_beneficios_display: '',
  outros_beneficios_centavos: 0,
  rat_percentual: '2,00',
  rateio_bus: {},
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
  const reajusteMutation = useReajusteSalario()
  const mudarCargoMutation = useMudarCargo()

  // Estados dos dialogs de férias e rescisão
  const [showFerias, setShowFerias] = useState(false)
  const [showRescisao, setShowRescisao] = useState(false)

  // Estados dos dialogs de ação rápida
  const [showReajuste, setShowReajuste] = useState(false)
  const [showMudarCargo, setShowMudarCargo] = useState(false)
  const [novoSalarioDisplay, setNovoSalarioDisplay] = useState('')
  const [novoCargo, setNovoCargo] = useState('')
  const [novoNivel, setNovoNivel] = useState('-')

  // BU selecionada é a "naSala"?
  const selectedBu = bus.find((b) => b.id === form.bu_id)
  const isNaSala = selectedBu?.nome?.toLowerCase() === 'nasala'

  // Outras BUs para rateio (exclui a própria naSala)
  const outrasBus = useMemo(() => bus.filter((b) => b.id !== form.bu_id), [bus, form.bu_id])

  useEffect(() => {
    if (funcionario) {
      setForm({
        nome: funcionario.nome || '',
        cpf: funcionario.cpf ? maskCPF(funcionario.cpf) : '',
        cargo: funcionario.cargo || '',
        area: funcionario.area || funcionario.departamento || '',
        nivel: funcionario.nivel || '-',
        bu_id: funcionario.bu_id || '',
        tipo_contrato: funcionario.tipo_contrato || 'clt',
        regime_tributario: funcionario.regime_tributario || 'simples',
        tem_decimo_terceiro: funcionario.tem_decimo_terceiro ?? true,
        data_admissao: funcionario.data_admissao || '',
        data_demissao: funcionario.data_demissao || '',
        salario_bruto_display: formatCentavosInput(funcionario.salario_bruto || 0),
        salario_bruto_centavos: funcionario.salario_bruto || 0,
        vale_transporte_display: formatCentavosInput(funcionario.vale_transporte || 0),
        vale_transporte_centavos: funcionario.vale_transporte || 0,
        vale_refeicao_display: formatCentavosInput(funcionario.vale_refeicao || 0),
        vale_refeicao_centavos: funcionario.vale_refeicao || 0,
        vale_alimentacao_display: formatCentavosInput(funcionario.vale_alimentacao || 0),
        vale_alimentacao_centavos: funcionario.vale_alimentacao || 0,
        plano_saude_display: formatCentavosInput(funcionario.plano_saude || 0),
        plano_saude_centavos: funcionario.plano_saude || 0,
        plano_odontologico_display: formatCentavosInput(funcionario.plano_odontologico || 0),
        plano_odontologico_centavos: funcionario.plano_odontologico || 0,
        seguro_vida_display: formatCentavosInput(funcionario.seguro_vida || 0),
        seguro_vida_centavos: funcionario.seguro_vida || 0,
        auxilio_home_office_display: formatCentavosInput(funcionario.auxilio_home_office || 0),
        auxilio_home_office_centavos: funcionario.auxilio_home_office || 0,
        gympass_display: formatCentavosInput(funcionario.gympass || 0),
        gympass_centavos: funcionario.gympass || 0,
        outros_beneficios_display: formatCentavosInput(funcionario.outros_beneficios || 0),
        outros_beneficios_centavos: funcionario.outros_beneficios || 0,
        rat_percentual: (funcionario.rat_percentual ?? 2.0).toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
        rateio_bus: funcionario.rateio_bus || {},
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

  function updateField(field: keyof FormData, value: string | boolean) {
    setForm((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  function handleCurrencyChange(
    field: BenefitField,
    value: string
  ) {
    const centavos = parseBRLInput(value)
    setForm((prev) => ({
      ...prev,
      [`${field}_display`]: value,
      [`${field}_centavos`]: centavos,
    }))
  }

  function handleCurrencyBlur(field: BenefitField) {
    setForm((prev) => ({
      ...prev,
      [`${field}_display`]: formatCentavosInput(
        (prev as unknown as Record<string, number>)[`${field}_centavos`] || 0
      ),
    }))
  }

  function handleRateioChange(buId: string, value: string) {
    const num = Math.min(100, Math.max(0, parseInt(value) || 0))
    setForm((prev) => ({
      ...prev,
      rateio_bus: { ...prev.rateio_bus, [buId]: num },
    }))
  }

  const totalRateio = Object.values(form.rateio_bus).reduce((sum, v) => sum + (v || 0), 0)

  // ---------- Ações rápidas ----------

  function handleReajuste() {
    if (!id) return
    const novoSalario = parseBRLInput(novoSalarioDisplay)
    if (novoSalario <= 0) return
    reajusteMutation.mutate(
      { id, novoSalario, salarioAnterior: form.salario_bruto_centavos },
      {
        onSuccess: () => {
          setShowReajuste(false)
          setForm((prev) => ({
            ...prev,
            salario_bruto_centavos: novoSalario,
            salario_bruto_display: formatCentavosInput(novoSalario),
          }))
        },
      }
    )
  }

  function handleMudarCargo() {
    if (!id || !novoCargo) return
    mudarCargoMutation.mutate(
      { id, novoCargo, cargoAnterior: form.cargo || '-', novoNivel },
      {
        onSuccess: () => {
          setShowMudarCargo(false)
          setForm((prev) => ({ ...prev, cargo: novoCargo, nivel: novoNivel }))
        },
      }
    )
  }

  function validate(): boolean {
    const newErrors: Partial<Record<string, string>> = {}

    if (!form.nome.trim()) newErrors.nome = 'Nome e obrigatorio'
    if (!form.bu_id) newErrors.bu_id = 'Business Unit e obrigatoria'
    if (!form.data_admissao) newErrors.data_admissao = 'Data de admissao e obrigatoria'
    if (form.salario_bruto_centavos <= 0) newErrors.salario_bruto = 'Salario bruto e obrigatorio'

    if (isNaSala && totalRateio > 0 && totalRateio !== 100) {
      newErrors.rateio = 'O total do rateio deve ser 100%'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validate()) return

    const ratParsed = parseFloat(form.rat_percentual.replace(',', '.') || '2')

    const payload: FuncionarioInsert = {
      nome: form.nome.trim(),
      cpf: form.cpf.replace(/\D/g, '') || null,
      cargo: form.cargo || null,
      area: form.area || null,
      departamento: form.area || null,
      nivel: form.nivel || '-',
      bu_id: form.bu_id,
      tipo_contrato: form.tipo_contrato,
      regime_tributario: form.regime_tributario,
      tem_decimo_terceiro: form.tem_decimo_terceiro,
      data_admissao: form.data_admissao,
      data_demissao: form.data_demissao || null,
      salario_bruto: form.salario_bruto_centavos,
      vale_transporte: form.vale_transporte_centavos,
      vale_refeicao: form.vale_refeicao_centavos,
      vale_alimentacao: form.vale_alimentacao_centavos,
      plano_saude: form.plano_saude_centavos,
      plano_odontologico: form.plano_odontologico_centavos,
      seguro_vida: form.seguro_vida_centavos,
      auxilio_home_office: form.auxilio_home_office_centavos,
      gympass: form.gympass_centavos,
      outros_beneficios: form.outros_beneficios_centavos,
      rat_percentual: isNaN(ratParsed) ? 2.0 : ratParsed,
      rateio_bus: isNaSala ? form.rateio_bus : null,
      dados_bancarios: {
        banco: form.banco || null,
        agencia: form.agencia || null,
        conta: form.conta || null,
        tipo_conta: (form.tipo_conta as TipoConta) || null,
        pix: form.pix || null,
        tipo_pix: (form.tipo_pix as TipoPix) || null,
      },
      observacoes: form.observacoes.trim() || null,
      created_by: user?.id || '',
    }

    if (isEditing) {
      updateMutation.mutate(
        { id, ...payload },
        {
          onSuccess: () => navigate('/funcionarios'),
          onError: (err) => alert(`Erro ao atualizar: ${err.message}`),
        }
      )
    } else {
      createMutation.mutate(payload, {
        onSuccess: () => navigate('/funcionarios'),
        onError: (err) => alert(`Erro ao cadastrar: ${err.message}`),
      })
    }
  }

  const saving = createMutation.isPending || updateMutation.isPending
  const mutationError = createMutation.error || updateMutation.error

  if (isEditing && (loadingFuncionario || !funcionario || bus.length === 0)) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  const historico = funcionario?.historico ?? []

  // Key para forçar re-render de Selects quando dados carregam
  const formKey = isEditing ? funcionario?.id || 'loading' : 'new'

  return (
    <div key={formKey} className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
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

        {isEditing && funcionario?.ativo && (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setNovoSalarioDisplay(formatCentavosInput(form.salario_bruto_centavos))
                setShowReajuste(true)
              }}
            >
              <DollarSign className="h-4 w-4 mr-1" />
              Reajuste
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setNovoCargo(form.cargo || '')
                setNovoNivel(form.nivel || '-')
                setShowMudarCargo(true)
              }}
            >
              <ArrowUpDown className="h-4 w-4 mr-1" />
              Mudar Cargo
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowFerias(true)}
            >
              <Palmtree className="h-4 w-4 mr-1" />
              Dar Ferias
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-red-600 border-red-200 hover:bg-red-50"
              onClick={() => setShowRescisao(true)}
            >
              <FileX className="h-4 w-4 mr-1" />
              Desligar
            </Button>
          </div>
        )}
      </div>

      {/* Dialog: Ferias */}
      {showFerias && funcionario && (
        <FeriasDialog
          funcionario={funcionario}
          open={showFerias}
          onClose={() => setShowFerias(false)}
        />
      )}

      {/* Dialog: Rescisao */}
      {showRescisao && funcionario && (
        <RescisaoDialog
          funcionario={funcionario}
          open={showRescisao}
          onClose={(desligou) => {
            setShowRescisao(false)
            if (desligou) navigate('/funcionarios')
          }}
        />
      )}

      {/* Dialog: Reajuste Salarial */}
      {showReajuste && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 space-y-3">
          <p className="text-sm font-medium text-blue-800">
            Reajuste salarial - {form.nome}
          </p>
          <p className="text-xs text-blue-600">
            Salário atual: {formatBRL(form.salario_bruto_centavos)}
          </p>
          <div className="flex items-center gap-3">
            <Label className="text-sm whitespace-nowrap">Novo salário:</Label>
            <div className="relative w-48">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">R$</span>
              <Input
                value={novoSalarioDisplay}
                onChange={(e) => setNovoSalarioDisplay(e.target.value)}
                className="pl-10"
                placeholder="0,00"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setShowReajuste(false)}>
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleReajuste}
              disabled={reajusteMutation.isPending || parseBRLInput(novoSalarioDisplay) <= 0}
            >
              {reajusteMutation.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Confirmar Reajuste
            </Button>
          </div>
        </div>
      )}

      {/* Dialog: Mudar Cargo */}
      {showMudarCargo && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-3">
          <p className="text-sm font-medium text-amber-800">
            Mudança de cargo - {form.nome}
          </p>
          <p className="text-xs text-amber-600">
            Cargo atual: {form.cargo || '-'} {form.nivel && form.nivel !== '-' ? `· N${form.nivel}` : ''}
          </p>
          <div className="flex items-center gap-3">
            <div className="space-y-1">
              <Label className="text-sm">Novo cargo</Label>
              <Select value={novoCargo} onValueChange={setNovoCargo}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {CARGOS_FUNCIONARIO.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-sm">Nível</Label>
              <Select value={novoNivel} onValueChange={setNovoNivel}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {NIVEIS_FUNCIONARIO.map((n) => (
                    <SelectItem key={n} value={n}>{n === '-' ? 'Sem nível' : `N${n}`}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setShowMudarCargo(false)}>
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleMudarCargo}
              disabled={mudarCargoMutation.isPending || !novoCargo}
            >
              {mudarCargoMutation.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Confirmar Mudança
            </Button>
          </div>
        </div>
      )}

      {mutationError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {mutationError.message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Dados Pessoais */}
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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Area</Label>
                <Select value={form.area} onValueChange={(v) => updateField('area', v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione a area" />
                  </SelectTrigger>
                  <SelectContent>
                    {AREAS_FUNCIONARIO.map((a) => (
                      <SelectItem key={a} value={a}>{a}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Cargo</Label>
                <Select value={form.cargo} onValueChange={(v) => updateField('cargo', v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o cargo" />
                  </SelectTrigger>
                  <SelectContent>
                    {CARGOS_FUNCIONARIO.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Nivel</Label>
                <Select value={form.nivel} onValueChange={(v) => updateField('nivel', v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Nivel" />
                  </SelectTrigger>
                  <SelectContent>
                    {NIVEIS_FUNCIONARIO.map((n) => (
                      <SelectItem key={n} value={n}>{n === '-' ? 'Sem nivel' : `Nivel ${n}`}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Vinculo */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Vinculo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                <Label>Regime Tributario</Label>
                <Select
                  value={form.regime_tributario}
                  onValueChange={(v) => updateField('regime_tributario', v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {REGIMES_TRIBUTARIOS.map((r) => (
                      <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              <div className="space-y-1.5">
                <Label>13o Salario</Label>
                <label className="flex items-center gap-2 cursor-pointer mt-1">
                  <input
                    type="checkbox"
                    checked={form.tem_decimo_terceiro}
                    onChange={(e) => updateField('tem_decimo_terceiro', e.target.checked)}
                    className="h-4 w-4 accent-slate-800 rounded"
                  />
                  <span className="text-sm">Tem direito a 13o salario</span>
                </label>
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
                    onChange={(e) => handleCurrencyChange('salario_bruto', e.target.value)}
                    onBlur={() => handleCurrencyBlur('salario_bruto')}
                    className="pl-10"
                    placeholder="0,00"
                    error={!!errors.salario_bruto}
                  />
                </div>
                {errors.salario_bruto && <p className="text-xs text-red-600">{errors.salario_bruto}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Vale Transporte (mensal)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">R$</span>
                  <Input
                    value={form.vale_transporte_display}
                    onChange={(e) => handleCurrencyChange('vale_transporte', e.target.value)}
                    onBlur={() => handleCurrencyBlur('vale_transporte')}
                    className="pl-10"
                    placeholder="0,00"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Vale Refeicao (mensal)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">R$</span>
                  <Input
                    value={form.vale_refeicao_display}
                    onChange={(e) => handleCurrencyChange('vale_refeicao', e.target.value)}
                    onBlur={() => handleCurrencyBlur('vale_refeicao')}
                    className="pl-10"
                    placeholder="0,00"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Beneficios */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Beneficios</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Vale Alimentacao (mensal)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">R$</span>
                  <Input
                    value={form.vale_alimentacao_display}
                    onChange={(e) => handleCurrencyChange('vale_alimentacao', e.target.value)}
                    onBlur={() => handleCurrencyBlur('vale_alimentacao')}
                    className="pl-10"
                    placeholder="0,00"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Plano de Saude (mensal)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">R$</span>
                  <Input
                    value={form.plano_saude_display}
                    onChange={(e) => handleCurrencyChange('plano_saude', e.target.value)}
                    onBlur={() => handleCurrencyBlur('plano_saude')}
                    className="pl-10"
                    placeholder="0,00"
                  />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Plano Odontologico (mensal)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">R$</span>
                  <Input
                    value={form.plano_odontologico_display}
                    onChange={(e) => handleCurrencyChange('plano_odontologico', e.target.value)}
                    onBlur={() => handleCurrencyBlur('plano_odontologico')}
                    className="pl-10"
                    placeholder="0,00"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Seguro de Vida (mensal)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">R$</span>
                  <Input
                    value={form.seguro_vida_display}
                    onChange={(e) => handleCurrencyChange('seguro_vida', e.target.value)}
                    onBlur={() => handleCurrencyBlur('seguro_vida')}
                    className="pl-10"
                    placeholder="0,00"
                  />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Auxilio Home Office (mensal)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">R$</span>
                  <Input
                    value={form.auxilio_home_office_display}
                    onChange={(e) => handleCurrencyChange('auxilio_home_office', e.target.value)}
                    onBlur={() => handleCurrencyBlur('auxilio_home_office')}
                    className="pl-10"
                    placeholder="0,00"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Gympass / Wellhub (mensal)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">R$</span>
                  <Input
                    value={form.gympass_display}
                    onChange={(e) => handleCurrencyChange('gympass', e.target.value)}
                    onBlur={() => handleCurrencyBlur('gympass')}
                    className="pl-10"
                    placeholder="0,00"
                  />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Outros Beneficios (mensal)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">R$</span>
                  <Input
                    value={form.outros_beneficios_display}
                    onChange={(e) => handleCurrencyChange('outros_beneficios', e.target.value)}
                    onBlur={() => handleCurrencyBlur('outros_beneficios')}
                    className="pl-10"
                    placeholder="0,00"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>RAT % (Risco Ambiental do Trabalho)</Label>
                <div className="relative">
                  <Input
                    value={form.rat_percentual}
                    onChange={(e) => updateField('rat_percentual', e.target.value)}
                    className="pr-8"
                    placeholder="2,00"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">%</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Rateio por BU (só aparece quando BU = naSala) */}
        {isNaSala && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Rateio por Business Unit</CardTitle>
              <p className="text-sm text-slate-500">
                Funcionarios alocados na naSala prestam servico para outras BUs.
                Defina o percentual de rateio da folha (salario + impostos + beneficios) para cada BU.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {outrasBus.map((bu) => (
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
            </CardContent>
          </Card>
        )}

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

        {/* Observacoes */}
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

        {/* Histórico */}
        {isEditing && historico.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <History className="h-4 w-4" />
                Histórico
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {[...historico].reverse().map((evt, i) => (
                  <div key={i} className="flex items-center gap-3 text-sm border-b border-slate-100 pb-2 last:border-0">
                    <Badge variant="outline" className="text-xs shrink-0">
                      {new Date(evt.data + 'T12:00:00').toLocaleDateString('pt-BR')}
                    </Badge>
                    {evt.tipo === 'reajuste_salario' && (
                      <span>
                        Reajuste salarial: {formatBRL(evt.de as number)} → {formatBRL(evt.para as number)}
                      </span>
                    )}
                    {evt.tipo === 'mudanca_cargo' && (
                      <span>
                        Mudança de cargo: {evt.de as string} → {evt.para as string}
                      </span>
                    )}
                    {evt.tipo === 'desligamento' && (
                      <span className="text-red-600">Desligamento</span>
                    )}
                    {evt.tipo === 'admissao' && (
                      <span className="text-green-600">Admissão</span>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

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
