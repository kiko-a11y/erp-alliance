import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'
import HelpButton from '@/components/HelpButton'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  useCalendarioProjetos,
  useBUsAtivas,
} from './useCalendarioProjetos'
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
  Calendar,
  ExternalLink,
  Filter,
} from 'lucide-react'

// ---------- Constants ----------

const DIAS_SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab', 'Dom']
const MESES = [
  'Janeiro', 'Fevereiro', 'Marco', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

const STATUS_LABELS: Record<string, string> = {
  em_orcamento: 'Em Orcamento',
  orcamento_aprovado: 'Orc. Aprovado',
  em_producao: 'Em Producao',
  concluido: 'Concluido',
  cancelado: 'Cancelado',
}

const STATUS_COLORS: Record<string, string> = {
  em_orcamento: 'bg-amber-100 text-amber-800',
  orcamento_aprovado: 'bg-blue-100 text-blue-800',
  em_producao: 'bg-green-100 text-green-800',
  concluido: 'bg-slate-100 text-slate-600',
  cancelado: 'bg-red-100 text-red-800',
}

// Cores por BU (tipo_bu) para as bolinhas no calendário
const BU_COLORS: Record<string, string> = {
  nsco: 'bg-blue-500',
  eventos_cidade: 'bg-emerald-500',
  complex: 'bg-purple-500',
}

const BU_BG_COLORS: Record<string, string> = {
  nsco: 'bg-blue-50 border-blue-200',
  eventos_cidade: 'bg-emerald-50 border-emerald-200',
  complex: 'bg-purple-50 border-purple-200',
}

const BU_TEXT_COLORS: Record<string, string> = {
  nsco: 'text-blue-700',
  eventos_cidade: 'text-emerald-700',
  complex: 'text-purple-700',
}

// ---------- Component ----------

export default function CalendarioProjetosPage() {
  const navigate = useNavigate()
  const hoje = new Date()
  const [mes, setMes] = useState(hoje.getMonth() + 1)
  const [ano, setAno] = useState(hoje.getFullYear())
  const [buSelecionadas, setBuSelecionadas] = useState<string[]>([])
  const [diaSelecionado, setDiaSelecionado] = useState<string | null>(null)
  const [showFilters, setShowFilters] = useState(false)

  const { data: bus } = useBUsAtivas()
  const { data: calendario, isLoading } = useCalendarioProjetos(
    mes,
    ano,
    buSelecionadas.length > 0 ? buSelecionadas : undefined
  )

  // Gerar dias do mês
  const dias = useMemo(() => {
    const primeiroDia = new Date(ano, mes - 1, 1)
    const ultimoDia = new Date(ano, mes, 0).getDate()
    let startDay = primeiroDia.getDay()
    startDay = startDay === 0 ? 6 : startDay - 1

    const cells: Array<{ dia: number | null; data: string | null }> = []
    for (let i = 0; i < startDay; i++) {
      cells.push({ dia: null, data: null })
    }
    for (let d = 1; d <= ultimoDia; d++) {
      const data = `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      cells.push({ dia: d, data })
    }
    return cells
  }, [mes, ano])

  const navMes = (dir: -1 | 1) => {
    let m = mes + dir
    let a = ano
    if (m < 1) { m = 12; a-- }
    if (m > 12) { m = 1; a++ }
    setMes(m)
    setAno(a)
    setDiaSelecionado(null)
  }

  const hojeStr = hoje.toISOString().split('T')[0]

  const toggleBU = (buId: string) => {
    setBuSelecionadas((prev) =>
      prev.includes(buId) ? prev.filter((id) => id !== buId) : [...prev, buId]
    )
  }

  // Projetos do dia selecionado
  const projetosDia = diaSelecionado && calendario ? calendario[diaSelecionado] || [] : []

  // Total de projetos no mês
  const totalProjetosMes = useMemo(() => {
    if (!calendario) return 0
    const ids = new Set<string>()
    Object.values(calendario).forEach((lista) => {
      lista.forEach((p) => ids.add(p.id))
    })
    return ids.size
  }, [calendario])

  // Total de datas com eventos
  const totalDiasComEvento = useMemo(() => {
    if (!calendario) return 0
    return Object.keys(calendario).filter((k) => calendario[k].length > 0).length
  }, [calendario])

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Calendario de Projetos</h1>
          <p className="text-sm text-slate-500">
            {totalProjetosMes} projeto{totalProjetosMes !== 1 ? 's' : ''} em {totalDiasComEvento} dia{totalDiasComEvento !== 1 ? 's' : ''} neste mes
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpButton pageId="calendario" />
          <Button
            variant={showFilters ? 'default' : 'outline'}
            size="sm"
            className="gap-1.5"
            onClick={() => setShowFilters(!showFilters)}
          >
          <Filter className="h-3.5 w-3.5" />
          Filtrar BUs
          {buSelecionadas.length > 0 && (
            <Badge variant="secondary" className="ml-1 text-[10px] px-1.5">
              {buSelecionadas.length}
            </Badge>
          )}
          </Button>
        </div>
      </div>

      {/* Filtro de BUs */}
      {showFilters && bus && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-white p-3">
          <span className="text-xs font-medium text-slate-500 mr-1">Business Units:</span>
          {bus.map((bu) => {
            const isSelected = buSelecionadas.includes(bu.id)
            return (
              <button
                key={bu.id}
                onClick={() => toggleBU(bu.id)}
                className={cn(
                  'flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all',
                  isSelected
                    ? `${BU_BG_COLORS[bu.tipo_bu] || 'bg-slate-100 border-slate-300'} ${BU_TEXT_COLORS[bu.tipo_bu] || 'text-slate-700'}`
                    : 'border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50'
                )}
              >
                <div className={cn('h-2 w-2 rounded-full', BU_COLORS[bu.tipo_bu] || 'bg-slate-400')} />
                {bu.nome}
              </button>
            )
          })}
          {buSelecionadas.length > 0 && (
            <button
              onClick={() => setBuSelecionadas([])}
              className="text-xs text-slate-400 hover:text-slate-600 ml-2 underline"
            >
              Limpar filtros
            </button>
          )}
        </div>
      )}

      {/* Navegacao do mes */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={() => navMes(-1)}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="text-center">
          <h3 className="text-lg font-semibold text-slate-800">
            {MESES[mes - 1]} {ano}
          </h3>
          <button
            onClick={() => { setMes(hoje.getMonth() + 1); setAno(hoje.getFullYear()); setDiaSelecionado(null) }}
            className="text-[10px] text-blue-500 hover:underline"
          >
            Ir para hoje
          </button>
        </div>
        <Button variant="ghost" size="sm" onClick={() => navMes(1)}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        </div>
      ) : (
        <div className="flex gap-4">
          {/* Grid do calendario */}
          <div className="flex-1">
            <div className="grid grid-cols-7 rounded-t-xl border bg-slate-50">
              {DIAS_SEMANA.map((d) => (
                <div key={d} className="px-2 py-2 text-center text-xs font-semibold text-slate-500 border-b">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 border-l border-r border-b rounded-b-xl bg-white">
              {dias.map((cell, idx) => {
                if (!cell.dia || !cell.data) {
                  return <div key={idx} className="min-h-[90px] border-b border-r bg-slate-50/50" />
                }

                const projetos = calendario?.[cell.data] || []
                const isHoje = cell.data === hojeStr
                const isSelected = cell.data === diaSelecionado
                const temProjeto = projetos.length > 0
                const isFimDeSemana = idx % 7 >= 5

                return (
                  <button
                    key={idx}
                    onClick={() => setDiaSelecionado(isSelected ? null : cell.data)}
                    className={cn(
                      'min-h-[90px] border-b border-r p-1.5 text-left transition-colors hover:bg-blue-50/50',
                      isHoje && 'bg-blue-50/30',
                      isSelected && 'ring-2 ring-blue-500 ring-inset',
                      isFimDeSemana && !temProjeto && 'bg-slate-50/30',
                    )}
                  >
                    <div className="flex items-center gap-1">
                      <span
                        className={cn(
                          'text-xs font-medium',
                          isHoje
                            ? 'flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white'
                            : 'text-slate-600'
                        )}
                      >
                        {cell.dia}
                      </span>
                    </div>
                    {temProjeto && (
                      <div className="mt-1 space-y-0.5">
                        {/* Mostrar até 3 projetos inline */}
                        {projetos.slice(0, 3).map((proj) => (
                          <div
                            key={proj.id}
                            className={cn(
                              'flex items-center gap-1 rounded px-1 py-0.5',
                              BU_BG_COLORS[proj.tipo_bu]?.split(' ')[0] || 'bg-slate-100'
                            )}
                          >
                            <div className={cn('h-1.5 w-1.5 rounded-full shrink-0', BU_COLORS[proj.tipo_bu] || 'bg-slate-400')} />
                            <span className="text-[9px] font-medium text-slate-700 truncate leading-tight">
                              {proj.nome}
                            </span>
                          </div>
                        ))}
                        {projetos.length > 3 && (
                          <span className="text-[8px] text-slate-400 px-1">
                            +{projetos.length - 3} mais
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>

            {/* Legenda */}
            <div className="mt-2 flex flex-wrap gap-4 text-[10px] text-slate-500">
              {bus?.map((bu) => (
                <span key={bu.id} className="flex items-center gap-1">
                  <div className={cn('h-2 w-2 rounded-full', BU_COLORS[bu.tipo_bu] || 'bg-slate-400')} />
                  {bu.nome}
                </span>
              ))}
            </div>
          </div>

          {/* Painel lateral do dia */}
          {diaSelecionado && (
            <div className="w-80 shrink-0 rounded-xl border bg-white shadow-sm overflow-hidden">
              <div className="flex items-center justify-between border-b bg-slate-50 px-4 py-3">
                <div>
                  <p className="text-xs text-slate-500">Projetos em</p>
                  <p className="text-sm font-bold text-slate-800">
                    {new Date(diaSelecionado + 'T12:00:00').toLocaleDateString('pt-BR', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                    })}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setDiaSelecionado(null)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>

              {projetosDia.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Calendar className="mb-2 h-8 w-8 text-slate-300" />
                  <p className="text-sm text-slate-400">Nenhum projeto neste dia</p>
                </div>
              ) : (
                <div className="divide-y max-h-[500px] overflow-y-auto">
                  {projetosDia.map((proj) => (
                    <div key={proj.id} className="px-4 py-3 hover:bg-slate-50 transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 mb-1">
                            <div className={cn('h-2 w-2 rounded-full shrink-0', BU_COLORS[proj.tipo_bu] || 'bg-slate-400')} />
                            <span className="text-[10px] font-medium text-slate-400">{proj.bu_nome}</span>
                          </div>
                          <p className="text-sm font-semibold text-slate-800 truncate">
                            {proj.nome}
                          </p>
                          {proj.cliente && (
                            <p className="text-xs text-slate-500 truncate">{proj.cliente}</p>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 shrink-0"
                          onClick={() => navigate(`/projetos/${proj.id}`)}
                        >
                          <ExternalLink className="h-3 w-3" />
                        </Button>
                      </div>

                      <div className="flex items-center gap-2 mt-2">
                        <Badge
                          className={cn('text-[9px]', STATUS_COLORS[proj.status] || 'bg-slate-100 text-slate-600')}
                        >
                          {STATUS_LABELS[proj.status] || proj.status}
                        </Badge>
                        {proj.responsavel && (
                          <span className="text-[10px] text-slate-400">
                            {proj.responsavel}
                          </span>
                        )}
                      </div>

                      {/* Todas as datas do projeto */}
                      {proj.datas.length > 1 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {proj.datas.map((d) => {
                            const [, m, day] = d.split('-')
                            const isThisDay = d === diaSelecionado
                            return (
                              <span
                                key={d}
                                className={cn(
                                  'text-[9px] px-1.5 py-0.5 rounded',
                                  isThisDay
                                    ? 'bg-blue-100 text-blue-700 font-bold'
                                    : 'bg-slate-100 text-slate-500'
                                )}
                              >
                                {day}/{m}
                              </span>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {projetosDia.length > 0 && (
                <div className="border-t bg-slate-50 px-4 py-2 text-center">
                  <span className="text-xs text-slate-500">
                    {projetosDia.length} projeto{projetosDia.length > 1 ? 's' : ''} neste dia
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
