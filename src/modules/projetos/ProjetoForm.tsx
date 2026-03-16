import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Plus, X, CalendarDays, Users2, Trash2, Receipt } from 'lucide-react'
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
import { formatBRL, parseBRL } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import type { StatusProjeto, QuadroOperacao } from '@/types'
import { createOperacaoDirect } from '@/modules/operacoes/useOperacoes'
import { statusToGrupo } from '@/modules/operacoes/operacoesHelpers'
import {
  useProjeto,
  useCreateProjeto,
  useUpdateProjeto,
  useBusinessUnits,
  useUsers,
  useClientesSelect,
  useProjetoDatas,
  useProjetoSocios,
} from './useProjetos'

// ---------- Mask helper ----------

function maskBRL(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  const centavos = parseInt(digits, 10)
  return formatBRL(centavos)
}

// ---------- Helpers ----------

function formatDateBR(dateStr: string): string {
  const [y, m, d] = dateStr.split('-')
  return `${d}/${m}/${y}`
}

function deriveCompetencia(datas: string[], dataEvento: string): string {
  // Usa a primeira data disponivel para derivar YYYY-MM
  const ref = datas.length > 0 ? [...datas].sort()[0] : dataEvento
  if (!ref) return ''
  return ref.slice(0, 7) // YYYY-MM
}

function formatCompetencia(comp: string): string {
  if (!comp) return ''
  const [y, m] = comp.split('-')
  const meses = ['', 'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
  return `${meses[parseInt(m)]}/${y}`
}

// ---------- Types ----------

const STATUS_LABELS: Record<StatusProjeto, string> = {
  em_orcamento: 'Em Orcamento',
  aprovado: 'Aprovado',
  em_execucao: 'Em Execucao',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
}

interface SocioLocal {
  nome: string
  tipo: 'interno' | 'externo'
  percentual: string // ex: "60.00"
}

interface FormData {
  nome: string
  bu_id: string
  cliente_id: string
  responsavel_id: string
  data_evento: string // data unica do evento (YYYY-MM-DD)
  multiplas_datas: boolean
  competencia: string // YYYY-MM
  orcamento_previsto: string
  status: StatusProjeto
  // nSco
  fee_percentual: string
  imposto_percentual: string
  imposto_real_percentual: string
}

const INITIAL_FORM: FormData = {
  nome: '',
  bu_id: '',
  cliente_id: '',
  responsavel_id: '',
  data_evento: '',
  multiplas_datas: false,
  competencia: '',
  orcamento_previsto: '',
  status: 'aprovado',
  fee_percentual: '15',
  imposto_percentual: '23.61',
  imposto_real_percentual: '12',
}

// ---------- Component ----------

export default function ProjetoForm() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEditing = !!id
  const { user } = useAuth()

  const [form, setForm] = useState<FormData>(INITIAL_FORM)
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({})
  const [datas, setDatas] = useState<string[]>([])
  const [novaData, setNovaData] = useState('')
  const [temSocios, setTemSocios] = useState(false)
  const [socios, setSocios] = useState<SocioLocal[]>([])

  const { data: projeto, isLoading: loadingProjeto } = useProjeto(id)
  const { data: projetoDatas } = useProjetoDatas(id)
  const { data: projetoSocios } = useProjetoSocios(id)
  const createMutation = useCreateProjeto()
  const updateMutation = useUpdateProjeto()

  const { data: bus } = useBusinessUnits()
  const { data: users } = useUsers()
  const { data: clientes } = useClientesSelect()

  // Preenche form ao editar
  useEffect(() => {
    if (projeto) {
      setForm({
        nome: projeto.nome || '',
        bu_id: projeto.bu_id || '',
        cliente_id: projeto.cliente_id || '',
        responsavel_id: projeto.responsavel_id || '',
        data_evento: projeto.data_inicio || '',
        multiplas_datas: projeto.multiplas_datas || false,
        competencia: projeto.competencia || '',
        orcamento_previsto: projeto.orcamento_previsto
          ? formatBRL(projeto.orcamento_previsto)
          : '',
        status: projeto.status,
        fee_percentual: projeto.fee_percentual != null ? String(projeto.fee_percentual) : '',
        imposto_percentual: projeto.imposto_percentual != null ? String(projeto.imposto_percentual) : '',
        imposto_real_percentual: projeto.imposto_real_percentual != null ? String(projeto.imposto_real_percentual) : '12',
      })
      setTemSocios(projeto.tem_socios_externos || false)
    }
  }, [projeto])

  // Carregar datas existentes ao editar
  useEffect(() => {
    if (projetoDatas) {
      setDatas(projetoDatas.map((d) => d.data))
    }
  }, [projetoDatas])

  // Carregar sócios existentes ao editar
  useEffect(() => {
    if (projetoSocios && projetoSocios.length > 0) {
      setSocios(
        projetoSocios.map((s) => ({
          nome: s.nome,
          tipo: s.tipo,
          percentual: (s.percentual / 100).toFixed(2),
        }))
      )
    }
  }, [projetoSocios])

  function updateField(field: keyof FormData, value: string | boolean) {
    setForm((prev) => {
      const next = { ...prev, [field]: value }
      // Ao trocar BU, preencher imposto padrão 23,61% se for nsco e campo vazio
      if (field === 'bu_id' && typeof value === 'string') {
        const bu = bus?.find((b) => b.id === value)
        if (bu?.tipo_bu === 'nsco') {
          if (!prev.imposto_percentual || prev.imposto_percentual === '0') {
            next.imposto_percentual = '23.61'
          }
          if (!prev.fee_percentual || prev.fee_percentual === '0') {
            next.fee_percentual = '15'
          }
          if (!prev.imposto_real_percentual || prev.imposto_real_percentual === '0') {
            next.imposto_real_percentual = '12'
          }
        }
      }
      return next
    })
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  // Auto-derivar competencia quando datas mudam
  function updateCompetenciaFromDatas(newDatas: string[]) {
    const comp = deriveCompetencia(newDatas, form.data_evento)
    if (comp) {
      setForm((prev) => ({ ...prev, competencia: comp }))
    }
  }

  function handleAddData() {
    if (!novaData) return
    if (datas.includes(novaData)) {
      setErrors((prev) => ({ ...prev, novaData: 'Data ja adicionada' }))
      return
    }
    const newDatas = [...datas, novaData].sort()
    setDatas(newDatas)
    setNovaData('')
    setErrors((prev) => ({ ...prev, novaData: undefined, datas: undefined }))
    updateCompetenciaFromDatas(newDatas)
  }

  function handleRemoveData(dateToRemove: string) {
    const newDatas = datas.filter((d) => d !== dateToRemove)
    setDatas(newDatas)
    updateCompetenciaFromDatas(newDatas)
  }

  // ── Sócios helpers ──

  const buNome = bus?.find((b) => b.id === form.bu_id)?.nome || 'naSala'

  /** Ao marcar/desmarcar checkbox de sócios */
  function handleToggleSocios(checked: boolean) {
    setTemSocios(checked)
    if (checked && socios.length === 0) {
      // Inicializar com o sócio interno (BU)
      setSocios([{ nome: buNome, tipo: 'interno', percentual: '100.00' }])
    }
    if (!checked) {
      setSocios([])
    }
  }

  /** Atualiza nome da BU no sócio interno quando BU muda */
  useEffect(() => {
    if (temSocios && socios.length > 0 && socios[0].tipo === 'interno') {
      setSocios((prev) => {
        const copy = [...prev]
        copy[0] = { ...copy[0], nome: buNome }
        return copy
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buNome])

  function handleAddSocio() {
    setSocios((prev) => [...prev, { nome: '', tipo: 'externo', percentual: '0.00' }])
  }

  function handleRemoveSocio(index: number) {
    setSocios((prev) => prev.filter((_, i) => i !== index))
  }

  function handleSocioChange(index: number, field: 'nome' | 'percentual', value: string) {
    setSocios((prev) => {
      const copy = [...prev]
      copy[index] = { ...copy[index], [field]: value }
      return copy
    })
  }

  const somaPercentual = socios.reduce((s, sc) => s + (parseFloat(sc.percentual) || 0), 0)
  const sociosValidos = Math.abs(somaPercentual - 100) < 0.01

  function validate(): boolean {
    const newErrors: Partial<Record<string, string>> = {}

    if (!form.nome.trim()) {
      newErrors.nome = 'Nome do projeto e obrigatorio'
    }

    if (!form.bu_id) {
      newErrors.bu_id = 'Business Unit e obrigatoria'
    }

    if (form.multiplas_datas && datas.length < 2) {
      newErrors.datas = 'Adicione pelo menos 2 datas para projetos com multiplas datas'
    }

    if (temSocios) {
      if (socios.length < 2) {
        newErrors.socios = 'Adicione pelo menos um socio externo'
      } else if (!sociosValidos) {
        newErrors.socios = 'A soma dos percentuais deve ser 100%'
      } else {
        const semNome = socios.some((s) => s.tipo === 'externo' && !s.nome.trim())
        if (semNome) {
          newErrors.socios = 'Preencha o nome de todos os socios'
        }
      }
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  function getTipoBu(): string {
    if (!bus || !form.bu_id) return 'nsco'
    const bu = bus.find((b) => b.id === form.bu_id)
    return bu?.tipo_bu || 'nsco'
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!validate()) return

    const orcamentoCentavos = form.orcamento_previsto
      ? parseBRL(form.orcamento_previsto)
      : 0

    // Derivar data_inicio e data_fim
    let dataInicio: string | undefined
    let dataFim: string | undefined

    if (form.multiplas_datas && datas.length > 0) {
      const sorted = [...datas].sort()
      dataInicio = sorted[0]
      dataFim = sorted[sorted.length - 1]
    } else if (form.data_evento) {
      // Data unica: inicio e fim sao a mesma data
      dataInicio = form.data_evento
      dataFim = form.data_evento
    }

    // Competencia: derivar se vazio
    const competencia = form.competencia || deriveCompetencia(datas, form.data_evento) || undefined

    // Preparar sócios para envio (converter percentual string → basis points)
    const sociosPayload = temSocios
      ? socios.map((s) => ({
          nome: s.nome.trim(),
          tipo: s.tipo as 'interno' | 'externo',
          percentual: Math.round(parseFloat(s.percentual) * 100),
        }))
      : []

    // nSco: fee e imposto
    const isNsco = getTipoBu() === 'nsco'
    const feePercentual = isNsco && form.fee_percentual ? parseFloat(form.fee_percentual) : null
    const impostoPercentual = isNsco && form.imposto_percentual ? parseFloat(form.imposto_percentual) : null
    const impostoRealPercentual = isNsco && form.imposto_real_percentual ? parseFloat(form.imposto_real_percentual) : null

    if (isEditing) {
      updateMutation.mutate(
        {
          id,
          nome: form.nome.trim(),
          bu_id: form.bu_id,
          cliente_id: form.cliente_id || undefined,
          responsavel_id: form.responsavel_id || undefined,
          data_inicio: dataInicio,
          data_fim: dataFim,
          multiplas_datas: form.multiplas_datas,
          competencia,
          orcamento_previsto: orcamentoCentavos,
          tem_socios_externos: temSocios,
          fee_percentual: feePercentual,
          imposto_percentual: impostoPercentual,
          imposto_real_percentual: impostoRealPercentual,
          datas: form.multiplas_datas ? datas : [],
          socios: sociosPayload,
        },
        { onSuccess: () => navigate(`/projetos/${id}`) }
      )
    } else {
      createMutation.mutate(
        {
          nome: form.nome.trim(),
          bu_id: form.bu_id,
          cliente_id: form.cliente_id || undefined,
          responsavel_id: form.responsavel_id || undefined,
          data_inicio: dataInicio,
          data_fim: dataFim,
          multiplas_datas: form.multiplas_datas,
          competencia,
          orcamento_previsto: orcamentoCentavos,
          tem_socios_externos: temSocios,
          fee_percentual: feePercentual,
          imposto_percentual: impostoPercentual,
          imposto_real_percentual: impostoRealPercentual,
          created_by: user!.id,
          tipo_bu_valor: getTipoBu(),
          datas: form.multiplas_datas ? datas : [],
          socios: sociosPayload,
        },
        {
          onSuccess: async (data) => {
            // Auto-criar operação no fluxo correspondente
            const bu = bus?.find((b) => b.id === form.bu_id)
            if (bu?.fluxo) {
              try {
                const clienteNome = clientes?.find((c) => c.id === form.cliente_id)?.razao_social || ''
                const respNome = form.responsavel_id
                  ? users?.find((u) => u.id === form.responsavel_id)?.nome
                  : undefined
                await createOperacaoDirect({
                  nome: `${clienteNome ? clienteNome + ' | ' : ''}${form.nome.trim()}`,
                  projeto_id: data.id,
                  projeto_nome: form.nome.trim(),
                  cliente_id: form.cliente_id || null,
                  cliente_nome: clienteNome || undefined,
                  bu_id: form.bu_id,
                  responsavel_id: form.responsavel_id || null,
                  status: 'validacao',
                  grupo: statusToGrupo('validacao', respNome),
                  quadro: bu.fluxo as QuadroOperacao,
                  data_evento: dataFim || dataInicio || null,
                })
              } catch {
                // Erro ao criar operação não bloqueia criação do projeto
              }
            }
            navigate(`/projetos/${data.id}`)
          },
        }
      )
    }
  }

  const saving = createMutation.isPending || updateMutation.isPending
  const mutationError = createMutation.error || updateMutation.error

  if (isEditing && loadingProjeto) {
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
        <Button variant="ghost" size="icon" onClick={() => navigate('/projetos')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            {isEditing ? 'Editar Projeto' : 'Novo Projeto'}
          </h1>
          <p className="text-sm text-slate-500">
            {isEditing
              ? 'Atualize os dados do projeto'
              : 'Preencha os dados para criar o projeto'}
          </p>
        </div>
      </div>

      {mutationError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {mutationError.message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Dados do Projeto */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dados do Projeto</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nome do Projeto *</Label>
              <Input
                value={form.nome}
                onChange={(e) => updateField('nome', e.target.value)}
                placeholder="Ex: Festival de Verao 2025"
                error={!!errors.nome}
              />
              {errors.nome && (
                <p className="text-xs text-red-600">{errors.nome}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Business Unit *</Label>
                <Select
                  value={form.bu_id}
                  onValueChange={(v) => updateField('bu_id', v)}
                >
                  <SelectTrigger className={errors.bu_id ? 'border-red-500' : ''}>
                    <SelectValue placeholder="Selecione a BU" />
                  </SelectTrigger>
                  <SelectContent>
                    {bus?.map((bu) => (
                      <SelectItem key={bu.id} value={bu.id}>
                        {bu.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.bu_id && (
                  <p className="text-xs text-red-600">{errors.bu_id}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Cliente</Label>
                <Select
                  value={form.cliente_id || '_interno'}
                  onValueChange={(v) => updateField('cliente_id', v === '_interno' ? '' : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o cliente" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_interno">Cliente Interno (grupo naSala)</SelectItem>
                    {clientes?.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.razao_social}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Responsavel</Label>
              <Select
                value={form.responsavel_id || '_none'}
                onValueChange={(v) =>
                  updateField('responsavel_id', v === '_none' ? '' : v)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o responsavel" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">Nenhum</SelectItem>
                  {users?.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Periodo, Datas e Orcamento */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarDays className="h-4 w-4" />
              Periodo, Datas e Orcamento
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Checkbox multiplas datas */}
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.multiplas_datas}
                onChange={(e) => updateField('multiplas_datas', e.target.checked)}
                className="accent-slate-800 h-4 w-4"
              />
              <span className="text-sm font-medium text-slate-700">
                Projeto com multiplas datas de evento
              </span>
            </label>

            {form.multiplas_datas ? (
              /* UI de multiplas datas */
              <div className="space-y-3">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <Input
                      type="date"
                      value={novaData}
                      onChange={(e) => {
                        setNovaData(e.target.value)
                        setErrors((prev) => ({ ...prev, novaData: undefined }))
                      }}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleAddData}
                    disabled={!novaData}
                  >
                    <Plus className="h-4 w-4" />
                    Adicionar
                  </Button>
                </div>
                {errors.novaData && (
                  <p className="text-xs text-red-600">{errors.novaData}</p>
                )}
                {errors.datas && (
                  <p className="text-xs text-red-600">{errors.datas}</p>
                )}

                {datas.length > 0 && (
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="mb-2 text-xs font-medium text-slate-500">
                      {datas.length} data{datas.length !== 1 ? 's' : ''} de evento
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {[...datas].sort().map((d) => (
                        <span
                          key={d}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-sm text-slate-700"
                        >
                          {formatDateBR(d)}
                          <button
                            type="button"
                            onClick={() => handleRemoveData(d)}
                            className="text-slate-400 hover:text-red-500"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* UI simples — data unica */
              <div className="space-y-1.5">
                <Label>Data do Evento</Label>
                <Input
                  type="date"
                  value={form.data_evento}
                  onChange={(e) => {
                    updateField('data_evento', e.target.value)
                    // Auto-derivar competencia
                    if (e.target.value) {
                      setForm((prev) => ({
                        ...prev,
                        data_evento: e.target.value,
                        competencia: e.target.value.slice(0, 7),
                      }))
                    }
                  }}
                />
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Orcamento Previsto</Label>
                <Input
                  value={form.orcamento_previsto}
                  onChange={(e) =>
                    updateField('orcamento_previsto', maskBRL(e.target.value))
                  }
                  placeholder="R$ 0,00"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Competencia</Label>
                <Input
                  type="month"
                  value={form.competencia}
                  onChange={(e) => updateField('competencia', e.target.value)}
                />
                {form.competencia && (
                  <p className="text-xs text-slate-500">
                    {formatCompetencia(form.competencia)}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Honorários e Impostos (apenas nSco) */}
        {getTipoBu() === 'nsco' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Receipt className="h-4 w-4" />
                Honorarios e Impostos
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs text-slate-500">
                Defina os percentuais de fee e imposto para este projeto. Eles serao aplicados automaticamente na planilha de orcamento conforme a forma de faturamento de cada item.
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Fee / Honorarios (%)</Label>
                  <div className="relative">
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={form.fee_percentual}
                      onChange={(e) => updateField('fee_percentual', e.target.value)}
                      placeholder="Ex: 15.00"
                      className="pr-8"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">%</span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Encargos e Impostos (%)</Label>
                  <div className="relative">
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={form.imposto_percentual}
                      onChange={(e) => updateField('imposto_percentual', e.target.value)}
                      placeholder="Ex: 16.33"
                      className="pr-8"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">%</span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Imposto Real Pago (%)</Label>
                  <div className="relative">
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={form.imposto_real_percentual}
                      onChange={(e) => updateField('imposto_real_percentual', e.target.value)}
                      placeholder="Ex: 12.00"
                      className="pr-8"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">%</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Imposto efetivo sobre as NFs emitidas pela nSala
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Sócios Externos */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users2 className="h-4 w-4" />
              Socios Externos
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={temSocios}
                onChange={(e) => handleToggleSocios(e.target.checked)}
                className="accent-slate-800 h-4 w-4"
              />
              <span className="text-sm font-medium text-slate-700">
                Este projeto tem socios externos
              </span>
            </label>

            {temSocios && (
              <div className="space-y-3">
                {/* Lista de sócios */}
                <div className="rounded-lg border border-slate-200">
                  <div className="grid grid-cols-[1fr_100px_40px] gap-2 border-b bg-slate-50 px-3 py-2 text-xs font-medium text-slate-500">
                    <span>Nome</span>
                    <span className="text-center">%</span>
                    <span />
                  </div>
                  {socios.map((socio, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-[1fr_100px_40px] gap-2 border-b last:border-b-0 px-3 py-2 items-center"
                    >
                      {socio.tipo === 'interno' ? (
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-slate-700">
                            {socio.nome}
                          </span>
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-600">
                            BU
                          </span>
                        </div>
                      ) : (
                        <Input
                          value={socio.nome}
                          onChange={(e) => handleSocioChange(idx, 'nome', e.target.value)}
                          placeholder="Nome do socio"
                          className="h-8 text-sm"
                        />
                      )}
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        value={socio.percentual}
                        onChange={(e) => handleSocioChange(idx, 'percentual', e.target.value)}
                        className="h-8 text-sm text-center"
                      />
                      {socio.tipo === 'externo' ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-slate-400 hover:text-red-500"
                          onClick={() => handleRemoveSocio(idx)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      ) : (
                        <span />
                      )}
                    </div>
                  ))}
                </div>

                {/* Soma e botão adicionar */}
                <div className="flex items-center justify-between">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddSocio}
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Adicionar Socio
                  </Button>
                  <span
                    className={`text-sm font-medium ${
                      sociosValidos ? 'text-emerald-600' : 'text-red-500'
                    }`}
                  >
                    Total: {somaPercentual.toFixed(2)}%
                    {sociosValidos ? ' ✓' : ' (deve ser 100%)'}
                  </span>
                </div>

                {errors.socios && (
                  <p className="text-xs text-red-600">{errors.socios}</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Status (apenas edicao) */}
        {isEditing && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Status</CardTitle>
            </CardHeader>
            <CardContent>
              <Select
                value={form.status}
                onValueChange={(v) => updateField('status', v)}
              >
                <SelectTrigger className="w-[200px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(STATUS_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        )}

        <Separator />

        {/* Acoes */}
        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              navigate(isEditing ? `/projetos/${id}` : '/projetos')
            }
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditing ? 'Salvar Alteracoes' : 'Criar Projeto'}
          </Button>
        </div>
      </form>
    </div>
  )
}
