import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  ArrowLeft, Plus, Users, CalendarDays, ChevronRight,
  Pencil, Trash2, GraduationCap, MapPin,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useEscola, useTurmasByEscola, useCreateTurma, useUpdateTurma, useDeleteTurma } from './useAlunos'
import type { Turma, StatusTurma } from '@/types'

const STATUS_CONFIG: Record<StatusTurma, { label: string; color: string }> = {
  ativa: { label: 'Ativa', color: 'bg-green-100 text-green-700' },
  concluida: { label: 'Concluída', color: 'bg-blue-100 text-blue-700' },
  cancelada: { label: 'Cancelada', color: 'bg-red-100 text-red-700' },
}

interface TurmaFormState {
  nome: string; curso: string; ano_formatura: string
  data_cerimonia: string; local_cerimonia: string
  status: StatusTurma; observacoes: string
}

const EMPTY_FORM: TurmaFormState = {
  nome: '', curso: '', ano_formatura: '', data_cerimonia: '',
  local_cerimonia: '', status: 'ativa', observacoes: '',
}

export default function EscolaDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: escola, isLoading: loadingEscola } = useEscola(id)
  const { data: turmas = [], isLoading: loadingTurmas } = useTurmasByEscola(id)
  const createTurma = useCreateTurma()
  const updateTurma = useUpdateTurma()
  const deleteTurma = useDeleteTurma()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingTurma, setEditingTurma] = useState<Turma | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [form, setForm] = useState<TurmaFormState>(EMPTY_FORM)

  function openCreate() {
    setEditingTurma(null)
    setForm(EMPTY_FORM)
    setDialogOpen(true)
  }

  function openEdit(t: Turma) {
    setEditingTurma(t)
    setForm({
      nome: t.nome, curso: t.curso ?? '', ano_formatura: t.ano_formatura?.toString() ?? '',
      data_cerimonia: t.data_cerimonia ?? '', local_cerimonia: t.local_cerimonia ?? '',
      status: t.status, observacoes: t.observacoes ?? '',
    })
    setDialogOpen(true)
  }

  async function handleSubmit() {
    if (!form.nome.trim() || !id) return
    const payload = {
      escola_id: id,
      nome: form.nome,
      curso: form.curso || undefined,
      ano_formatura: form.ano_formatura ? parseInt(form.ano_formatura) : undefined,
      data_cerimonia: form.data_cerimonia || undefined,
      local_cerimonia: form.local_cerimonia || undefined,
      status: form.status,
      observacoes: form.observacoes || undefined,
    }
    if (editingTurma) {
      await updateTurma.mutateAsync({ id: editingTurma.id, ...payload })
    } else {
      await createTurma.mutateAsync(payload)
    }
    setDialogOpen(false)
  }

  if (loadingEscola) return <div className="p-6 text-slate-400">Carregando...</div>
  if (!escola) return <div className="p-6 text-slate-400">Escola não encontrada</div>

  const ativas = turmas.filter(t => t.status === 'ativa').length

  return (
    <div className="p-6 space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <button onClick={() => navigate('/escolas')} className="hover:text-slate-700 flex items-center gap-1">
          <ArrowLeft className="h-4 w-4" /> Escolas
        </button>
        <ChevronRight className="h-3 w-3" />
        <span className="text-slate-900 font-medium">{escola.nome}</span>
      </div>

      {/* Header escola */}
      <div className="bg-white rounded-lg border p-5 flex items-start justify-between">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-orange-50 flex items-center justify-center">
            <GraduationCap className="h-6 w-6 text-orange-500" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{escola.nome}</h1>
            <div className="flex items-center gap-3 mt-1 text-sm text-slate-500">
              <span>{escola.tipo}</span>
              {escola.cidade && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {escola.cidade}{escola.estado ? `/${escola.estado}` : ''}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 mt-2">
              <Badge variant="secondary">{turmas.length} turma{turmas.length !== 1 ? 's' : ''}</Badge>
              <Badge variant="secondary" className="text-orange-600">{ativas} ativa{ativas !== 1 ? 's' : ''}</Badge>
            </div>
          </div>
        </div>
        <Button onClick={openCreate} className="bg-orange-500 hover:bg-orange-600 text-white">
          <Plus className="h-4 w-4 mr-2" /> Nova Turma
        </Button>
      </div>

      {/* Turmas */}
      {loadingTurmas ? (
        <div className="text-center text-slate-400 py-8">Carregando turmas...</div>
      ) : turmas.length === 0 ? (
        <div className="text-center text-slate-400 py-12">
          <Users className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p>Nenhuma turma cadastrada</p>
          <Button onClick={openCreate} variant="outline" className="mt-3">
            <Plus className="h-4 w-4 mr-2" /> Criar primeira turma
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {turmas.map(turma => {
            const cfg = STATUS_CONFIG[turma.status]
            return (
              <div key={turma.id} className="bg-white rounded-lg border shadow-sm hover:shadow-md transition-all">
                <Link to={`/turmas/${turma.id}`} className="block p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold text-slate-900">{turma.nome}</p>
                      {turma.curso && <p className="text-xs text-slate-500 mt-0.5">{turma.curso}</p>}
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-300 mt-0.5 shrink-0" />
                  </div>
                  <div className="mt-3 flex items-center gap-2 flex-wrap">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${cfg.color}`}>
                      {cfg.label}
                    </span>
                    <Badge variant="secondary" className="text-xs">
                      <Users className="h-3 w-3 mr-1" />
                      {turma.alunos_count ?? 0} aluno{(turma.alunos_count ?? 0) !== 1 ? 's' : ''}
                    </Badge>
                    {turma.ano_formatura && (
                      <Badge variant="secondary" className="text-xs">
                        <CalendarDays className="h-3 w-3 mr-1" />
                        {turma.ano_formatura}
                      </Badge>
                    )}
                  </div>
                </Link>
                <div className="border-t px-4 py-2 flex justify-end gap-1">
                  <button
                    onClick={() => openEdit(turma)}
                    className="p-1.5 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setDeleteId(turma.id)}
                    className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Dialog turma */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingTurma ? 'Editar Turma' : 'Nova Turma'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Nome da turma *</Label>
              <Input value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} placeholder="Ex: Medicina 2025 — Manhã" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Curso</Label>
                <Input value={form.curso} onChange={e => setForm(f => ({ ...f, curso: e.target.value }))} placeholder="Medicina" />
              </div>
              <div className="space-y-2">
                <Label>Ano de formatura</Label>
                <Input value={form.ano_formatura} onChange={e => setForm(f => ({ ...f, ano_formatura: e.target.value }))} placeholder="2025" type="number" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Data da cerimônia</Label>
                <Input value={form.data_cerimonia} onChange={e => setForm(f => ({ ...f, data_cerimonia: e.target.value }))} type="date" />
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v as StatusTurma }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(STATUS_CONFIG).map(([v, c]) => (
                      <SelectItem key={v} value={v}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Local da cerimônia</Label>
              <Input value={form.local_cerimonia} onChange={e => setForm(f => ({ ...f, local_cerimonia: e.target.value }))} placeholder="Teatro, salão..." />
            </div>
            <div className="space-y-2">
              <Label>Observações</Label>
              <Input value={form.observacoes} onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button
              onClick={handleSubmit}
              disabled={!form.nome.trim() || createTurma.isPending || updateTurma.isPending}
              className="bg-orange-500 hover:bg-orange-600 text-white"
            >
              {editingTurma ? 'Salvar' : 'Criar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover turma?</AlertDialogTitle>
            <AlertDialogDescription>Todos os alunos desta turma também serão removidos.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => { if (deleteId) deleteTurma.mutate(deleteId); setDeleteId(null) }}
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
