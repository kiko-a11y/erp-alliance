import { useState, useMemo } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  Plus, Search, ChevronRight, Trash2,
  UserCheck, AlertTriangle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { formatBRL } from '@/lib/formatters'
import { useTurma, useAlunosByTurma, useDeleteAluno } from './useAlunos'
import AlunoFormDialog from './AlunoFormDialog'

export default function TurmaDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: turma, isLoading: loadingTurma } = useTurma(id)
  const { data: alunos = [], isLoading: loadingAlunos } = useAlunosByTurma(id)
  const deleteAluno = useDeleteAluno()

  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('todos')
  const [alunoFormOpen, setAlunoFormOpen] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    return alunos.filter(a => {
      const matchSearch = a.nome.toLowerCase().includes(search.toLowerCase()) ||
        a.cpf?.includes(search) || a.email?.toLowerCase().includes(search.toLowerCase())
      const matchStatus = filterStatus === 'todos' || a.status === filterStatus
      return matchSearch && matchStatus
    })
  }, [alunos, search, filterStatus])

  const stats = useMemo(() => ({
    total: alunos.length,
    ativos: alunos.filter(a => a.status === 'ativo').length,
    totalPacote: alunos.reduce((s, a) => s + a.valor_final, 0),
    totalPago: alunos.reduce((s, a) => s + (a.total_pago ?? 0), 0),
    totalVencido: alunos.reduce((s, a) => s + (a.total_vencido ?? 0), 0),
  }), [alunos])

  const STATUS_ALUNO: Record<string, { label: string; color: string }> = {
    ativo: { label: 'Ativo', color: 'bg-green-100 text-green-700' },
    inativo: { label: 'Inativo', color: 'bg-slate-100 text-slate-600' },
    cancelado: { label: 'Cancelado', color: 'bg-red-100 text-red-700' },
    formado: { label: 'Formado', color: 'bg-blue-100 text-blue-700' },
  }

  if (loadingTurma) return <div className="p-6 text-slate-400">Carregando...</div>
  if (!turma) return <div className="p-6 text-slate-400">Turma não encontrada</div>

  return (
    <div className="p-6 space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <button onClick={() => navigate('/escolas')} className="hover:text-slate-700">Escolas</button>
        <ChevronRight className="h-3 w-3" />
        <button onClick={() => navigate(`/escolas/${turma.escola_id}`)} className="hover:text-slate-700">
          {turma.escola?.nome ?? 'Escola'}
        </button>
        <ChevronRight className="h-3 w-3" />
        <span className="text-slate-900 font-medium">{turma.nome}</span>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg border p-4">
          <p className="text-xs text-slate-500">Alunos</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{stats.total}</p>
          <p className="text-xs text-slate-400">{stats.ativos} ativos</p>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <p className="text-xs text-slate-500">Total Contratos</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{formatBRL(stats.totalPacote)}</p>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <p className="text-xs text-slate-500">Total Recebido</p>
          <p className="text-2xl font-bold text-green-600 mt-1">{formatBRL(stats.totalPago)}</p>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <p className="text-xs text-slate-500">Em Atraso</p>
          <p className={`text-2xl font-bold mt-1 ${stats.totalVencido > 0 ? 'text-red-600' : 'text-slate-400'}`}>
            {formatBRL(stats.totalVencido)}
          </p>
        </div>
      </div>

      {/* Header + filtros */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Buscar aluno..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 w-52"
            />
          </div>
          <div className="flex gap-1">
            {['todos', 'ativo', 'inativo', 'cancelado', 'formado'].map(s => (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  filterStatus === s
                    ? 'bg-orange-500 text-white'
                    : 'bg-white border text-slate-600 hover:bg-slate-50'
                }`}
              >
                {s === 'todos' ? 'Todos' : STATUS_ALUNO[s]?.label}
              </button>
            ))}
          </div>
        </div>
        <Button onClick={() => setAlunoFormOpen(true)} className="bg-orange-500 hover:bg-orange-600 text-white">
          <Plus className="h-4 w-4 mr-2" /> Novo Aluno
        </Button>
      </div>

      {/* Lista de alunos */}
      {loadingAlunos ? (
        <div className="text-center text-slate-400 py-8">Carregando alunos...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center text-slate-400 py-12">
          <UserCheck className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p>{alunos.length === 0 ? 'Nenhum aluno cadastrado' : 'Nenhum aluno encontrado'}</p>
        </div>
      ) : (
        <div className="bg-white rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-slate-500">Aluno</th>
                <th className="text-left px-4 py-3 font-medium text-slate-500 hidden md:table-cell">Contato</th>
                <th className="text-right px-4 py-3 font-medium text-slate-500">Pacote</th>
                <th className="text-right px-4 py-3 font-medium text-slate-500 hidden sm:table-cell">Pago</th>
                <th className="text-left px-4 py-3 font-medium text-slate-500">Status</th>
                <th className="px-4 py-3 w-20"></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map(aluno => {
                const cfg = STATUS_ALUNO[aluno.status]
                const temAtraso = (aluno.total_vencido ?? 0) > 0
                return (
                  <tr key={aluno.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3">
                      <Link to={`/alunos/${aluno.id}`} className="font-medium text-slate-900 hover:text-orange-600 transition-colors">
                        {aluno.nome}
                      </Link>
                      {temAtraso && (
                        <div className="flex items-center gap-1 text-xs text-red-500 mt-0.5">
                          <AlertTriangle className="h-3 w-3" />
                          {formatBRL(aluno.total_vencido ?? 0)} em atraso
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-500 hidden md:table-cell">
                      <div>{aluno.email ?? '—'}</div>
                      <div className="text-xs">{aluno.telefone ?? ''}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">
                      {formatBRL(aluno.valor_final)}
                    </td>
                    <td className="px-4 py-3 text-right text-green-600 hidden sm:table-cell">
                      {formatBRL(aluno.total_pago ?? 0)}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${cfg?.color}`}>
                        {cfg?.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          to={`/alunos/${aluno.id}`}
                          className="p-1.5 rounded text-slate-400 hover:text-orange-600 hover:bg-orange-50 transition-colors"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Link>
                        <button
                          onClick={() => setDeleteId(aluno.id)}
                          className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Form aluno */}
      <AlunoFormDialog
        open={alunoFormOpen}
        onClose={() => setAlunoFormOpen(false)}
        turmaId={id!}
      />

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover aluno?</AlertDialogTitle>
            <AlertDialogDescription>Todas as parcelas também serão removidas.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => { if (deleteId) deleteAluno.mutate(deleteId); setDeleteId(null) }}
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
