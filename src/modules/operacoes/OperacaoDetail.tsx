import { useState, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import {
  useOperacao,
  useOperacaoTarefas,
  useCreateTarefa,
  useUpdateTarefa,
  useDeleteTarefa,
  useTeamMembers,
  useUpdateOperacao,
  useDeleteOperacao,
} from './useOperacoes'
import { STATUS_OPERACAO_MAP, STATUS_TAREFA_MAP, STATUS_TAREFA_OPTIONS, STATUS_OPERACAO_OPTIONS, statusToGrupo } from './operacoesHelpers'
import OperacaoForm from './OperacaoForm'
import ChatOperacao from './ChatOperacao'
import type { StatusOperacao, StatusTarefaOperacao, OperacaoTarefa } from '@/types'
import {
  ArrowLeft,
  Plus,
  Trash2,
  Calendar,
  User,
  Building2,
  CheckCircle2,
  Circle,
  Pencil,
  FolderOpen,
  ExternalLink,
  FileText,
  Clock,
  Users,
  ChevronDown,
  ChevronRight,
} from 'lucide-react'

const GRUPOS_TAREFA = [
  { key: 'producao', label: 'Produção' },
  { key: 'atendimento', label: 'Atendimento' },
  { key: 'planejamento', label: 'Planejamento' },
  { key: 'criacao', label: 'Criação' },
  { key: 'arquitetura', label: 'Arquitetura' },
  { key: 'financeiro', label: 'Financeiro' },
]

const EQUIPE_LABELS: Record<string, string> = {
  squad: 'Squad',
  planejamento: 'Planejamento',
  criacao: 'Criação',
  arquitetura: 'Arquitetura',
  producao: 'Produção',
  atendimento: 'Atendimento',
}

export default function OperacaoDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const { data: operacao, isLoading } = useOperacao(id)
  const { data: tarefas = [] } = useOperacaoTarefas(id)
  const { data: teamMembers = [] } = useTeamMembers()

  const createTarefa = useCreateTarefa()
  const updateTarefa = useUpdateTarefa()
  const deleteTarefa = useDeleteTarefa()
  const updateOperacao = useUpdateOperacao()
  const deleteOperacao = useDeleteOperacao()

  const [editOpen, setEditOpen] = useState(false)
  const [novaTarefaNome, setNovaTarefaNome] = useState('')
  const [novaTarefaGrupo, setNovaTarefaGrupo] = useState('producao')
  const [editingTarefaId, setEditingTarefaId] = useState<string | null>(null)
  const [editingTarefaNome, setEditingTarefaNome] = useState('')
  const [editingBriefing, setEditingBriefing] = useState(false)
  const [briefingLocal, setBriefingLocal] = useState('')
  const [gruposAbertos, setGruposAbertos] = useState<Set<string>>(new Set(GRUPOS_TAREFA.map(g => g.key)))

  // Agrupar tarefas por grupo
  const tarefasPorGrupo = useMemo(() => {
    const map: Record<string, OperacaoTarefa[]> = {}
    for (const g of GRUPOS_TAREFA) map[g.key] = []
    for (const t of tarefas) {
      const grupo = t.grupo || 'producao'
      if (!map[grupo]) map[grupo] = []
      map[grupo].push(t)
    }
    return map
  }, [tarefas])

  if (isLoading) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!operacao) {
    return (
      <div className="p-6 text-center text-slate-500">
        Operacao nao encontrada.
        <Button variant="link" onClick={() => navigate('/operacoes')}>Voltar</Button>
      </div>
    )
  }

  const statusInfo = STATUS_OPERACAO_MAP[operacao.status]
  const tarefasFeitas = tarefas.filter(t => t.status === 'feito').length
  const totalTarefas = tarefas.length
  const progressPct = totalTarefas > 0 ? Math.round((tarefasFeitas / totalTarefas) * 100) : 0

  function handleAddTarefa() {
    if (!novaTarefaNome.trim() || !id) return
    createTarefa.mutate({
      operacao_id: id,
      nome: novaTarefaNome.trim(),
      status: 'a_fazer',
      grupo: novaTarefaGrupo,
    })
    setNovaTarefaNome('')
  }

  function handleUpdateTarefaStatus(tarefa: OperacaoTarefa, newStatus: StatusTarefaOperacao) {
    updateTarefa.mutate({ id: tarefa.id, operacao_id: tarefa.operacao_id, status: newStatus })
  }

  function handleUpdateTarefaResponsavel(tarefa: OperacaoTarefa, responsavelId: string) {
    updateTarefa.mutate({ id: tarefa.id, operacao_id: tarefa.operacao_id, responsavel_id: responsavelId || null })
  }

  function handleUpdateTarefaData(tarefa: OperacaoTarefa, data: string) {
    updateTarefa.mutate({ id: tarefa.id, operacao_id: tarefa.operacao_id, data_prazo: data || null })
  }

  function handleSaveTarefaNome(tarefa: OperacaoTarefa) {
    if (!editingTarefaNome.trim()) return
    updateTarefa.mutate({ id: tarefa.id, operacao_id: tarefa.operacao_id, nome: editingTarefaNome.trim() })
    setEditingTarefaId(null)
  }

  function handleDeleteTarefa(tarefa: OperacaoTarefa) {
    if (!confirm('Excluir esta tarefa?')) return
    deleteTarefa.mutate({ id: tarefa.id, operacao_id: tarefa.operacao_id })
  }

  function handleUpdateOperacaoStatus(newStatus: StatusOperacao) {
    const resNome = teamMembers.find(m => m.id === operacao!.responsavel_id)?.nome
    const novoGrupo = statusToGrupo(newStatus, resNome)
    updateOperacao.mutate({ id: operacao!.id, status: newStatus, grupo: novoGrupo })
  }

  function handleDeleteOperacao() {
    if (!confirm('Tem certeza que deseja excluir esta operação?')) return
    deleteOperacao.mutate(operacao!.id, { onSuccess: () => navigate('/operacoes') })
  }

  function handleSaveBriefing() {
    updateOperacao.mutate({ id: operacao!.id, briefing: briefingLocal })
    setEditingBriefing(false)
  }

  function toggleGrupo(key: string) {
    setGruposAbertos(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const responsavelNome = teamMembers.find(m => m.id === operacao.responsavel_id)?.nome || 'Nao atribuido'

  // Equipe formatada
  const equipeEntries = Object.entries(operacao.equipe || {}).filter(
    ([, v]) => Array.isArray(v) && v.length > 0
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/operacoes')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold text-slate-800">{operacao.nome}</h1>
            <div className="mt-1 flex items-center gap-2">
              <Badge className={`${statusInfo.bg} ${statusInfo.color} border-0`}>
                {statusInfo.label}
              </Badge>
              {operacao.grupo && (
                <span className="text-xs text-slate-500">Grupo: {operacao.grupo}</span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Select value={operacao.status} onValueChange={v => handleUpdateOperacaoStatus(v as StatusOperacao)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPERACAO_OPTIONS.map(o => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {operacao.projeto_id && (
            <Button variant="outline" size="sm" onClick={() => navigate(`/projetos/${operacao.projeto_id}/orcamento`)}>
              <FolderOpen className="mr-1 h-3 w-3" /> Ver Projeto
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="mr-1 h-3 w-3" /> Editar
          </Button>
          <Button
            variant="outline" size="sm"
            className="text-red-500 hover:bg-red-50 hover:text-red-700"
            onClick={handleDeleteOperacao}
            disabled={deleteOperacao.isPending}
          >
            <Trash2 className="mr-1 h-3 w-3" /> Excluir
          </Button>
        </div>
      </div>

      {/* Info Cards: Responsavel, Cliente, Escritorio */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <User className="h-5 w-5 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Responsavel</p>
              <p className="text-sm font-medium">{responsavelNome}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <Building2 className="h-5 w-5 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Cliente</p>
              <p className="text-sm font-medium">{operacao.cliente_nome || 'Nao definido'}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <Clock className="h-5 w-5 text-amber-500" />
            <div>
              <p className="text-xs text-slate-500">Proxima Entrega</p>
              <p className="text-sm font-medium">
                {operacao.data_deadline ? new Date(operacao.data_deadline + 'T12:00:00').toLocaleDateString('pt-BR') : '—'}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <Calendar className="h-5 w-5 text-blue-500" />
            <div>
              <p className="text-xs text-slate-500">Data do Evento</p>
              <p className="text-sm font-medium">
                {operacao.data_evento ? new Date(operacao.data_evento + 'T12:00:00').toLocaleDateString('pt-BR') : '—'}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Squad */}
      {equipeEntries.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4" /> Squad
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              {equipeEntries.map(([key, nomes]) => (
                <div key={key} className="text-sm">
                  <span className="text-slate-500">{EQUIPE_LABELS[key] || key}:</span>{' '}
                  <span className="font-medium">{(nomes as string[]).join(', ')}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Link Drive */}
      {operacao.link_drive && (
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <ExternalLink className="h-5 w-5 text-blue-500 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-slate-500">Link do Drive</p>
              <a
                href={operacao.link_drive}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium text-blue-600 hover:underline truncate block"
              >
                {operacao.link_drive}
              </a>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Briefing */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4" /> Briefing
            </CardTitle>
            {!editingBriefing && (
              <Button variant="ghost" size="sm" onClick={() => { setEditingBriefing(true); setBriefingLocal(operacao.briefing || '') }}>
                <Pencil className="h-3 w-3 mr-1" /> Editar
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {editingBriefing ? (
            <div className="space-y-2">
              <Textarea
                value={briefingLocal}
                onChange={e => setBriefingLocal(e.target.value)}
                placeholder="Escreva o briefing do projeto..."
                rows={6}
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => setEditingBriefing(false)}>Cancelar</Button>
                <Button size="sm" onClick={handleSaveBriefing}>Salvar</Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-600 whitespace-pre-wrap">
              {operacao.briefing || 'Nenhum briefing cadastrado.'}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Progresso */}
      {totalTarefas > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Progresso das Tarefas</span>
              <span className="font-medium">{tarefasFeitas}/{totalTarefas} ({progressPct}%)</span>
            </div>
            <div className="mt-2 h-2 w-full rounded-full bg-slate-100">
              <div className="h-2 rounded-full bg-green-500 transition-all" style={{ width: `${progressPct}%` }} />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tarefas por Grupo */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Tarefas ({totalTarefas})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {GRUPOS_TAREFA.map(({ key, label }) => {
            const grupoTarefas = tarefasPorGrupo[key] || []
            const grupoFeitas = grupoTarefas.filter(t => t.status === 'feito').length
            const isOpen = gruposAbertos.has(key)

            return (
              <div key={key} className="rounded-lg border">
                <button
                  type="button"
                  onClick={() => toggleGrupo(key)}
                  className="flex w-full items-center justify-between px-3 py-2 hover:bg-slate-50"
                >
                  <div className="flex items-center gap-2">
                    {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    <span className="text-sm font-medium">{label}</span>
                    <Badge variant="secondary" className="text-[10px]">
                      {grupoFeitas}/{grupoTarefas.length}
                    </Badge>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t px-3 py-2 space-y-1">
                    {grupoTarefas.map(tarefa => {
                      const tInfo = STATUS_TAREFA_MAP[tarefa.status]
                      const isEditingThis = editingTarefaId === tarefa.id
                      return (
                        <div key={tarefa.id} className="flex items-center gap-2 rounded-md p-2 hover:bg-slate-50">
                          <button onClick={() => handleUpdateTarefaStatus(tarefa, tarefa.status === 'feito' ? 'a_fazer' : 'feito')} className="shrink-0">
                            {tarefa.status === 'feito' ? <CheckCircle2 className="h-4 w-4 text-green-500" /> : <Circle className="h-4 w-4 text-slate-300" />}
                          </button>
                          <div className="min-w-0 flex-1">
                            {isEditingThis ? (
                              <Input
                                value={editingTarefaNome}
                                onChange={e => setEditingTarefaNome(e.target.value)}
                                onBlur={() => handleSaveTarefaNome(tarefa)}
                                onKeyDown={e => e.key === 'Enter' && handleSaveTarefaNome(tarefa)}
                                autoFocus
                                className="h-7 text-sm"
                              />
                            ) : (
                              <span
                                className={`cursor-pointer text-sm ${tarefa.status === 'feito' ? 'text-slate-400 line-through' : ''}`}
                                onDoubleClick={() => { setEditingTarefaId(tarefa.id); setEditingTarefaNome(tarefa.nome) }}
                              >
                                {tarefa.nome}
                              </span>
                            )}
                          </div>
                          <Select value={tarefa.status} onValueChange={v => handleUpdateTarefaStatus(tarefa, v as StatusTarefaOperacao)}>
                            <SelectTrigger className="h-7 w-32 text-xs">
                              <Badge className={`${tInfo.bg} ${tInfo.color} border-0 text-[10px]`}>{tInfo.label}</Badge>
                            </SelectTrigger>
                            <SelectContent>
                              {STATUS_TAREFA_OPTIONS.map(o => (
                                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Select value={tarefa.responsavel_id || 'none'} onValueChange={v => handleUpdateTarefaResponsavel(tarefa, v === 'none' ? '' : v)}>
                            <SelectTrigger className="h-7 w-24 text-xs">
                              <SelectValue placeholder="Pessoa" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">—</SelectItem>
                              {teamMembers.map(m => (
                                <SelectItem key={m.id} value={m.id}>{m.nome.split(' ')[0]}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Input
                            type="date"
                            value={tarefa.data_prazo || ''}
                            onChange={e => handleUpdateTarefaData(tarefa, e.target.value)}
                            className="h-7 w-32 text-xs"
                          />
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-slate-400 hover:text-red-500" onClick={() => handleDeleteTarefa(tarefa)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )
                    })}

                    {/* Add tarefa neste grupo */}
                    <div className="flex items-center gap-2 rounded-md border border-dashed p-2">
                      <Plus className="h-4 w-4 text-slate-300" />
                      <Input
                        value={novaTarefaGrupo === key ? novaTarefaNome : ''}
                        onChange={e => { setNovaTarefaGrupo(key); setNovaTarefaNome(e.target.value) }}
                        onFocus={() => setNovaTarefaGrupo(key)}
                        onKeyDown={e => { if (e.key === 'Enter' && novaTarefaGrupo === key) handleAddTarefa() }}
                        placeholder={`Adicionar em ${label}...`}
                        className="h-7 flex-1 border-0 bg-transparent text-sm shadow-none focus-visible:ring-0"
                      />
                      {novaTarefaGrupo === key && novaTarefaNome.trim() && (
                        <Button variant="ghost" size="sm" onClick={handleAddTarefa} disabled={createTarefa.isPending}>
                          Adicionar
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </CardContent>
      </Card>

      {/* Observacao */}
      {operacao.observacao && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Observacao</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-600 whitespace-pre-wrap">{operacao.observacao}</p>
          </CardContent>
        </Card>
      )}

      {/* Chat */}
      <ChatOperacao operacaoId={id!} />

      {/* Edit dialog */}
      <OperacaoForm open={editOpen} onOpenChange={setEditOpen} operacao={operacao} quadro={operacao?.quadro} />
    </div>
  )
}
