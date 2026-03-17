import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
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
  MapPin,
  CheckCircle2,
  Circle,
  Pencil,
  FolderOpen,
} from 'lucide-react'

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
  const [editingTarefaId, setEditingTarefaId] = useState<string | null>(null)
  const [editingTarefaNome, setEditingTarefaNome] = useState('')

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
    })
    setNovaTarefaNome('')
  }

  function handleUpdateTarefaStatus(tarefa: OperacaoTarefa, newStatus: StatusTarefaOperacao) {
    updateTarefa.mutate({
      id: tarefa.id,
      operacao_id: tarefa.operacao_id,
      status: newStatus,
    })
  }

  function handleUpdateTarefaResponsavel(tarefa: OperacaoTarefa, responsavelId: string) {
    updateTarefa.mutate({
      id: tarefa.id,
      operacao_id: tarefa.operacao_id,
      responsavel_id: responsavelId || null,
    })
  }

  function handleUpdateTarefaData(tarefa: OperacaoTarefa, data: string) {
    updateTarefa.mutate({
      id: tarefa.id,
      operacao_id: tarefa.operacao_id,
      data_prazo: data || null,
    })
  }

  function handleSaveTarefaNome(tarefa: OperacaoTarefa) {
    if (!editingTarefaNome.trim()) return
    updateTarefa.mutate({
      id: tarefa.id,
      operacao_id: tarefa.operacao_id,
      nome: editingTarefaNome.trim(),
    })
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
    if (!confirm('Tem certeza que deseja excluir esta operação? Esta ação não pode ser desfeita.')) return
    deleteOperacao.mutate(operacao!.id, {
      onSuccess: () => navigate('/operacoes'),
    })
  }

  const responsavelNome = teamMembers.find(m => m.id === operacao.responsavel_id)?.nome || 'Nao atribuido'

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
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/projetos/${operacao.projeto_id}/orcamento`)}
            >
              <FolderOpen className="mr-1 h-3 w-3" /> Ver Projeto
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="mr-1 h-3 w-3" /> Editar
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="text-red-500 hover:bg-red-50 hover:text-red-700"
            onClick={handleDeleteOperacao}
            disabled={deleteOperacao.isPending}
          >
            <Trash2 className="mr-1 h-3 w-3" /> Excluir
          </Button>
        </div>
      </div>

      {/* Info Cards */}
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
            <MapPin className="h-5 w-5 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Escritorio / BU</p>
              <p className="text-sm font-medium">
                {operacao.escritorio || '-'} {operacao.business_units ? `(${operacao.business_units.nome})` : ''}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <Calendar className="h-5 w-5 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Deadline / Evento</p>
              <p className="text-sm font-medium">
                {operacao.data_deadline ? new Date(operacao.data_deadline + 'T12:00:00').toLocaleDateString('pt-BR') : '-'}
                {operacao.data_evento ? ` / ${new Date(operacao.data_evento + 'T12:00:00').toLocaleDateString('pt-BR')}` : ''}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Progresso */}
      {totalTarefas > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Progresso das Tarefas</span>
              <span className="font-medium">{tarefasFeitas}/{totalTarefas} ({progressPct}%)</span>
            </div>
            <div className="mt-2 h-2 w-full rounded-full bg-slate-100">
              <div
                className="h-2 rounded-full bg-green-500 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tarefas */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Tarefas ({totalTarefas})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          {tarefas.map(tarefa => {
            const tInfo = STATUS_TAREFA_MAP[tarefa.status]
            const isEditing = editingTarefaId === tarefa.id
            return (
              <div
                key={tarefa.id}
                className="flex items-center gap-2 rounded-lg border p-3 hover:bg-slate-50"
              >
                {/* Status icon */}
                <button
                  onClick={() => handleUpdateTarefaStatus(
                    tarefa,
                    tarefa.status === 'feito' ? 'a_fazer' : 'feito'
                  )}
                  className="shrink-0"
                >
                  {tarefa.status === 'feito' ? (
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                  ) : (
                    <Circle className="h-5 w-5 text-slate-300" />
                  )}
                </button>

                {/* Nome */}
                <div className="min-w-0 flex-1">
                  {isEditing ? (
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
                      className={`cursor-pointer text-sm ${tarefa.status === 'feito' ? 'text-slate-400 line-through' : 'text-slate-700'}`}
                      onDoubleClick={() => {
                        setEditingTarefaId(tarefa.id)
                        setEditingTarefaNome(tarefa.nome)
                      }}
                    >
                      {tarefa.nome}
                    </span>
                  )}
                </div>

                {/* Status badge */}
                <Select
                  value={tarefa.status}
                  onValueChange={v => handleUpdateTarefaStatus(tarefa, v as StatusTarefaOperacao)}
                >
                  <SelectTrigger className="h-7 w-36 text-xs">
                    <Badge className={`${tInfo.bg} ${tInfo.color} border-0 text-xs`}>
                      {tInfo.label}
                    </Badge>
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_TAREFA_OPTIONS.map(o => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* Responsavel */}
                <Select
                  value={tarefa.responsavel_id || 'none'}
                  onValueChange={v => handleUpdateTarefaResponsavel(tarefa, v === 'none' ? '' : v)}
                >
                  <SelectTrigger className="h-7 w-28 text-xs">
                    <SelectValue placeholder="Pessoa" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Ninguem</SelectItem>
                    {teamMembers.map(m => (
                      <SelectItem key={m.id} value={m.id}>{m.nome.split(' ')[0]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* Data */}
                <Input
                  type="date"
                  value={tarefa.data_prazo || ''}
                  onChange={e => handleUpdateTarefaData(tarefa, e.target.value)}
                  className="h-7 w-32 text-xs"
                />

                {/* Delete */}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0 text-slate-400 hover:text-red-500"
                  onClick={() => handleDeleteTarefa(tarefa)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            )
          })}

          {/* Add new tarefa */}
          <div className="flex items-center gap-2 rounded-lg border border-dashed p-3">
            <Plus className="h-5 w-5 text-slate-300" />
            <Input
              value={novaTarefaNome}
              onChange={e => setNovaTarefaNome(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAddTarefa()}
              placeholder="Adicionar tarefa..."
              className="h-7 flex-1 border-0 bg-transparent text-sm shadow-none focus-visible:ring-0"
            />
            <Button
              variant="ghost"
              size="sm"
              onClick={handleAddTarefa}
              disabled={!novaTarefaNome.trim() || createTarefa.isPending}
            >
              Adicionar
            </Button>
          </div>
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
