import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useFormularios, useCriarFormulario, useDeletarFormulario } from './useFormularios'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Plus,
  FileText,
  Eye,
  Trash2,
  Copy,
  CheckCircle,
} from 'lucide-react'
import type { StatusFormulario } from '@/types'
import HelpButton from '@/components/HelpButton'

const STATUS_LABEL: Record<StatusFormulario, string> = {
  rascunho: 'Rascunho',
  ativo: 'Ativo',
  encerrado: 'Encerrado',
}

const STATUS_VARIANT: Record<StatusFormulario, 'secondary' | 'default' | 'warning'> = {
  rascunho: 'secondary',
  ativo: 'default',
  encerrado: 'warning',
}

export default function FormulariosPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [filtro, setFiltro] = useState<StatusFormulario | 'todos'>('todos')
  const { data: formularios, isLoading } = useFormularios(filtro)
  const criarMut = useCriarFormulario()
  const deletarMut = useDeletarFormulario()
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const handleNovo = async () => {
    if (!user) return
    const form = await criarMut.mutateAsync({
      titulo: 'Novo Formulario',
      created_by: user.id,
    })
    navigate(`/formularios/${form.id}/editar`)
  }

  const handleCopiarLink = (slug: string) => {
    const url = `${window.location.origin}/forms/${slug}`
    navigator.clipboard.writeText(url)
    setCopiedId(slug)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const handleDeletar = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir este formulario?')) return
    await deletarMut.mutateAsync(id)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Formularios</h1>
          <p className="mt-1 text-sm text-slate-500">
            Crie pesquisas e formularios para enviar a clientes ou equipe interna
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpButton pageId="formularios" />
          <Button onClick={handleNovo} disabled={criarMut.isPending}>
            <Plus className="mr-2 h-4 w-4" />
            Novo Formulario
          </Button>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex gap-2">
        {(['todos', 'rascunho', 'ativo', 'encerrado'] as const).map((s) => (
          <Button
            key={s}
            variant={filtro === s ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFiltro(s)}
          >
            {s === 'todos' ? 'Todos' : STATUS_LABEL[s]}
          </Button>
        ))}
      </div>

      {/* Lista */}
      {isLoading ? (
        <div className="py-12 text-center text-sm text-slate-400">Carregando...</div>
      ) : !formularios || formularios.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 py-16">
          <FileText className="mb-3 h-12 w-12 text-slate-300" />
          <p className="text-sm font-medium text-slate-500">Nenhum formulario encontrado</p>
          <p className="mt-1 text-xs text-slate-400">Clique em "Novo Formulario" para comecar</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {formularios.map((form) => (
            <div
              key={form.id}
              className="group relative rounded-lg border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
            >
              {/* Status badge */}
              <Badge variant={STATUS_VARIANT[form.status]} className="mb-3">
                {STATUS_LABEL[form.status]}
              </Badge>

              {/* Titulo */}
              <h3 className="mb-1 text-lg font-semibold text-slate-800">{form.titulo}</h3>

              {form.descricao && (
                <p className="mb-3 line-clamp-2 text-sm text-slate-500">{form.descricao}</p>
              )}

              {/* Stats */}
              <div className="mb-4 flex items-center gap-4 text-xs text-slate-400">
                <span>{form._count_respostas ?? 0} respostas</span>
                <span>
                  {new Date(form.created_at).toLocaleDateString('pt-BR')}
                </span>
              </div>

              {/* Acoes */}
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(`/formularios/${form.id}/editar`)}
                >
                  <FileText className="mr-1.5 h-3.5 w-3.5" />
                  Editar
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(`/formularios/${form.id}/respostas`)}
                >
                  <Eye className="mr-1.5 h-3.5 w-3.5" />
                  Respostas
                </Button>

                {form.status === 'ativo' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopiarLink(form.slug)}
                  >
                    {copiedId === form.slug ? (
                      <>
                        <CheckCircle className="mr-1.5 h-3.5 w-3.5 text-green-500" />
                        Copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="mr-1.5 h-3.5 w-3.5" />
                        Link
                      </>
                    )}
                  </Button>
                )}

                <Button
                  variant="ghost"
                  size="sm"
                  className="text-red-500 hover:text-red-700"
                  onClick={() => handleDeletar(form.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
