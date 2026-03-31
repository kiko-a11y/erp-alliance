import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, GraduationCap, ChevronRight, Pencil, Trash2, ToggleLeft, ToggleRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useEscolas, useCreateEscola, useUpdateEscola, useDeleteEscola } from './useAlunos'
import type { Escola, TipoEscola } from '@/types'

const TIPO_LABEL: Record<TipoEscola, string> = {
  escola: 'Escola',
  faculdade: 'Faculdade',
  universidade: 'Universidade',
  outro: 'Outro',
}

const ESTADOS = [
  'AC','AL','AM','AP','BA','CE','DF','ES','GO','MA','MG','MS','MT',
  'PA','PB','PE','PI','PR','RJ','RN','RO','RR','RS','SC','SE','SP','TO',
]

interface EscolaFormState {
  nome: string; tipo: TipoEscola; cidade: string; estado: string
  telefone: string; email: string; observacoes: string
}

const EMPTY_FORM: EscolaFormState = {
  nome: '', tipo: 'faculdade', cidade: '', estado: '', telefone: '', email: '', observacoes: '',
}

export default function EscolasPage() {
  const navigate = useNavigate()
  const { data: escolas = [], isLoading } = useEscolas()
  const createEscola = useCreateEscola()
  const updateEscola = useUpdateEscola()
  const deleteEscola = useDeleteEscola()

  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingEscola, setEditingEscola] = useState<Escola | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [form, setForm] = useState<EscolaFormState>(EMPTY_FORM)

  const filtered = escolas.filter(e =>
    e.nome.toLowerCase().includes(search.toLowerCase()) ||
    e.cidade?.toLowerCase().includes(search.toLowerCase())
  )

  function openCreate() {
    setEditingEscola(null)
    setForm(EMPTY_FORM)
    setDialogOpen(true)
  }

  function openEdit(e: Escola) {
    setEditingEscola(e)
    setForm({
      nome: e.nome, tipo: e.tipo, cidade: e.cidade ?? '',
      estado: e.estado ?? '', telefone: e.telefone ?? '',
      email: e.email ?? '', observacoes: e.observacoes ?? '',
    })
    setDialogOpen(true)
  }

  async function handleSubmit() {
    if (!form.nome.trim()) return
    if (editingEscola) {
      await updateEscola.mutateAsync({ id: editingEscola.id, ...form })
    } else {
      await createEscola.mutateAsync(form)
    }
    setDialogOpen(false)
  }

  async function handleToggleAtivo(e: Escola) {
    await updateEscola.mutateAsync({ id: e.id, ativo: !e.ativo })
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Escolas e Faculdades</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {escolas.length} instituição{escolas.length !== 1 ? 'ões' : ''} cadastrada{escolas.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Button onClick={openCreate} className="bg-orange-500 hover:bg-orange-600 text-white">
          <Plus className="h-4 w-4 mr-2" /> Nova Escola
        </Button>
      </div>

      {/* Busca */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          placeholder="Buscar por nome ou cidade..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Lista */}
      {isLoading ? (
        <div className="text-center text-slate-400 py-12">Carregando...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center text-slate-400 py-12">
          <GraduationCap className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p>Nenhuma escola cadastrada</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map(escola => (
            <div
              key={escola.id}
              className={`bg-white rounded-lg border shadow-sm transition-all ${escola.ativo ? 'hover:shadow-md' : 'opacity-60'}`}
            >
              <div
                className="p-4 cursor-pointer"
                onClick={() => navigate(`/escolas/${escola.id}`)}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-orange-50 flex items-center justify-center">
                      <GraduationCap className="h-5 w-5 text-orange-500" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 leading-tight">{escola.nome}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {TIPO_LABEL[escola.tipo]}
                        {escola.cidade ? ` · ${escola.cidade}${escola.estado ? `/${escola.estado}` : ''}` : ''}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-300 mt-1 shrink-0" />
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs">
                    {escola.turmas_count ?? 0} turma{(escola.turmas_count ?? 0) !== 1 ? 's' : ''}
                  </Badge>
                  {!escola.ativo && <Badge variant="secondary" className="text-xs text-slate-400">Inativa</Badge>}
                </div>
              </div>

              <div className="border-t px-4 py-2 flex items-center justify-end gap-1">
                <button
                  onClick={() => handleToggleAtivo(escola)}
                  className="p-1.5 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                  title={escola.ativo ? 'Desativar' : 'Ativar'}
                >
                  {escola.ativo
                    ? <ToggleRight className="h-4 w-4 text-orange-500" />
                    : <ToggleLeft className="h-4 w-4" />}
                </button>
                <button
                  onClick={() => openEdit(escola)}
                  className="p-1.5 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setDeleteId(escola.id)}
                  className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Dialog criar/editar */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingEscola ? 'Editar Escola' : 'Nova Escola / Faculdade'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Nome *</Label>
              <Input value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} placeholder="Ex: UFMG, PUC Minas, CEFET" />
            </div>
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select value={form.tipo} onValueChange={v => setForm(f => ({ ...f, tipo: v as TipoEscola }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(TIPO_LABEL).map(([v, l]) => (
                    <SelectItem key={v} value={v}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Cidade</Label>
                <Input value={form.cidade} onChange={e => setForm(f => ({ ...f, cidade: e.target.value }))} placeholder="Belo Horizonte" />
              </div>
              <div className="space-y-2">
                <Label>Estado</Label>
                <Select value={form.estado} onValueChange={v => setForm(f => ({ ...f, estado: v }))}>
                  <SelectTrigger><SelectValue placeholder="UF" /></SelectTrigger>
                  <SelectContent>
                    {ESTADOS.map(uf => <SelectItem key={uf} value={uf}>{uf}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Telefone</Label>
                <Input value={form.telefone} onChange={e => setForm(f => ({ ...f, telefone: e.target.value }))} placeholder="(31) 99999-9999" />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="contato@escola.br" type="email" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Observações</Label>
              <Input value={form.observacoes} onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))} placeholder="Opcional" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button
              onClick={handleSubmit}
              disabled={!form.nome.trim() || createEscola.isPending || updateEscola.isPending}
              className="bg-orange-500 hover:bg-orange-600 text-white"
            >
              {editingEscola ? 'Salvar' : 'Criar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmar exclusão */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover escola?</AlertDialogTitle>
            <AlertDialogDescription>
              Isso também remove todas as turmas e alunos vinculados. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => { if (deleteId) deleteEscola.mutate(deleteId); setDeleteId(null) }}
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
