import { useState } from 'react'
import { Plus, Pencil, Check, X, ChevronDown, ChevronRight, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { usePlanoContasAdmin, useCreatePlanoContas, useUpdatePlanoContas } from '../useConfiguracoes'
import type { PlanoContasAdmin } from '@/types'

interface EditRow {
  id?: string
  codigo: string
  nome: string
  tipo: 'despesa' | 'receita'
  grupo: string
  ordem: number
  ativo: boolean
}

const EMPTY_ROW: EditRow = { codigo: '', nome: '', tipo: 'despesa', grupo: '', ordem: 0, ativo: true }

function groupByGrupo(contas: PlanoContasAdmin[]) {
  const map = new Map<string, PlanoContasAdmin[]>()
  for (const c of contas) {
    const g = c.grupo || 'Sem grupo'
    const arr = map.get(g) || []
    arr.push(c)
    map.set(g, arr)
  }
  return [...map.entries()]
}

export default function PlanoContasSection() {
  const { data: contas, isLoading } = usePlanoContasAdmin()
  const createMut = useCreatePlanoContas()
  const updateMut = useUpdatePlanoContas()

  const [editing, setEditing] = useState<EditRow | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [editingGrupo, setEditingGrupo] = useState<string | null>(null)
  const [novoNomeGrupo, setNovoNomeGrupo] = useState('')

  function toggleGrupo(g: string) {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(g)) next.delete(g)
      else next.add(g)
      return next
    })
  }

  function startNew(grupo?: string) {
    const maxOrdem = contas?.reduce((m, c) => Math.max(m, c.ordem), 0) ?? 0
    setEditing({ ...EMPTY_ROW, grupo: grupo || '', ordem: maxOrdem + 1 })
    setIsNew(true)
  }

  function startEdit(c: PlanoContasAdmin) {
    setEditing({ id: c.id, codigo: c.codigo, nome: c.nome, tipo: c.tipo, grupo: c.grupo || '', ordem: c.ordem, ativo: c.ativo })
    setIsNew(false)
  }

  function cancel() {
    setEditing(null)
    setIsNew(false)
  }

  async function save() {
    if (!editing || !editing.codigo.trim() || !editing.nome.trim()) return
    if (isNew) {
      await createMut.mutateAsync({
        codigo: editing.codigo.trim(),
        nome: editing.nome.trim(),
        tipo: editing.tipo,
        grupo: editing.grupo.trim() || undefined,
        ordem: editing.ordem,
        ativo: editing.ativo,
      })
    } else if (editing.id) {
      await updateMut.mutateAsync({
        id: editing.id,
        codigo: editing.codigo.trim(),
        nome: editing.nome.trim(),
        tipo: editing.tipo,
        grupo: editing.grupo.trim() || undefined,
        ordem: editing.ordem,
        ativo: editing.ativo,
      })
    }
    cancel()
  }

  async function toggleAtivo(id: string, current: boolean) {
    await updateMut.mutateAsync({ id, ativo: !current })
  }

  async function renameGrupo(oldName: string, newName: string) {
    if (!newName.trim() || newName.trim() === oldName) {
      setEditingGrupo(null)
      return
    }
    const items = contas?.filter(c => (c.grupo || 'Sem grupo') === oldName) || []
    for (const item of items) {
      await updateMut.mutateAsync({ id: item.id, grupo: newName.trim() })
    }
    setEditingGrupo(null)
  }

  const isSaving = createMut.isPending || updateMut.isPending

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-slate-300" />
      </div>
    )
  }

  const grupos = groupByGrupo(contas || [])

  function renderEditRow() {
    if (!editing) return null
    return (
      <tr className="border-b bg-blue-50/50">
        <td className="px-4 py-2">
          <input className="w-20 rounded border px-2 py-1 text-sm font-mono" value={editing.codigo} onChange={(e) => setEditing({ ...editing, codigo: e.target.value })} placeholder="ADM-001" autoFocus />
        </td>
        <td className="px-4 py-2">
          <input className="w-full rounded border px-2 py-1 text-sm" value={editing.nome} onChange={(e) => setEditing({ ...editing, nome: e.target.value })} placeholder="Nome da conta" />
        </td>
        <td className="px-4 py-2">
          <select className="rounded border px-2 py-1 text-sm" value={editing.tipo} onChange={(e) => setEditing({ ...editing, tipo: e.target.value as 'despesa' | 'receita' })}>
            <option value="despesa">Despesa</option>
            <option value="receita">Receita</option>
          </select>
        </td>
        <td className="px-4 py-2">
          <input className="w-full rounded border px-2 py-1 text-sm" value={editing.grupo} onChange={(e) => setEditing({ ...editing, grupo: e.target.value })} placeholder="Grupo" />
        </td>
        <td className="px-4 py-2">
          <input type="number" className="w-16 rounded border px-2 py-1 text-sm text-center" value={editing.ordem} onChange={(e) => setEditing({ ...editing, ordem: Number(e.target.value) })} />
        </td>
        <td />
        <td className="px-4 py-2 text-center">
          <div className="flex items-center justify-center gap-1">
            <Button variant="ghost" size="icon" className="h-7 w-7 text-emerald-600" onClick={save} disabled={isSaving}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400" onClick={cancel}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </td>
      </tr>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{contas?.length ?? 0} contas cadastradas</p>
        <Button size="sm" onClick={() => startNew()} disabled={!!editing}>
          <Plus className="mr-1 h-4 w-4" /> Nova Conta
        </Button>
      </div>

      {isNew && editing && (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-slate-50 text-left text-xs font-medium text-slate-500">
                <th className="px-4 py-2">Codigo</th>
                <th className="px-4 py-2">Nome</th>
                <th className="px-4 py-2">Tipo</th>
                <th className="px-4 py-2">Grupo</th>
                <th className="px-4 py-2 text-center">Ordem</th>
                <th className="px-4 py-2 text-center">Status</th>
                <th className="px-4 py-2 text-center">Acoes</th>
              </tr>
            </thead>
            <tbody>{renderEditRow()}</tbody>
          </table>
        </div>
      )}

      {grupos.map(([grupo, items]) => {
        const isCollapsed = collapsed.has(grupo)
        return (
          <div key={grupo} className="rounded-lg border">
            <div className="flex items-center justify-between px-4 py-3">
              {editingGrupo === grupo ? (
                <div className="flex items-center gap-2 flex-1">
                  <input
                    className="rounded border px-2 py-1 text-sm font-semibold text-slate-700 flex-1"
                    value={novoNomeGrupo}
                    onChange={(e) => setNovoNomeGrupo(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') renameGrupo(grupo, novoNomeGrupo)
                      if (e.key === 'Escape') setEditingGrupo(null)
                    }}
                    autoFocus
                  />
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-emerald-600" onClick={() => renameGrupo(grupo, novoNomeGrupo)} disabled={isSaving}>
                    {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400" onClick={() => setEditingGrupo(null)}>
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    className="flex items-center gap-2 text-left hover:opacity-80 transition-opacity"
                    onClick={() => toggleGrupo(grupo)}
                  >
                    {isCollapsed ? <ChevronRight className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
                    <span className="text-sm font-semibold text-slate-700">{grupo}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">{items.length}</span>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-slate-400 hover:text-slate-600"
                    onClick={(e) => { e.stopPropagation(); setEditingGrupo(grupo); setNovoNomeGrupo(grupo) }}
                  >
                    <Pencil className="h-3 w-3" />
                  </Button>
                </div>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-blue-600 hover:text-blue-700"
                onClick={(e) => { e.stopPropagation(); startNew(grupo) }}
                disabled={!!editing}
              >
                <Plus className="h-3 w-3 mr-1" />
                Adicionar Conta
              </Button>
            </div>

            {!isCollapsed && (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-t bg-slate-50 text-left text-xs font-medium text-slate-500">
                    <th className="px-4 py-2">Codigo</th>
                    <th className="px-4 py-2">Nome</th>
                    <th className="px-4 py-2">Tipo</th>
                    <th className="px-4 py-2">Grupo</th>
                    <th className="px-4 py-2 text-center">Ordem</th>
                    <th className="px-4 py-2 text-center">Status</th>
                    <th className="px-4 py-2 text-center">Acoes</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((c) => {
                    const isEditingThis = !isNew && editing?.id === c.id

                    if (isEditingThis && editing) {
                      return renderEditRow()
                    }

                    return (
                      <tr key={c.id} className="border-t hover:bg-slate-50 transition-colors">
                        <td className="px-4 py-2 font-mono text-xs text-slate-500">{c.codigo}</td>
                        <td className="px-4 py-2 text-slate-700">{c.nome}</td>
                        <td className="px-4 py-2">
                          <Badge variant={c.tipo === 'receita' ? 'success' : 'warning'}>
                            {c.tipo === 'receita' ? 'Receita' : 'Despesa'}
                          </Badge>
                        </td>
                        <td className="px-4 py-2 text-slate-500">{c.grupo || '—'}</td>
                        <td className="px-4 py-2 text-center text-slate-500">{c.ordem}</td>
                        <td className="px-4 py-2 text-center">
                          <Badge
                            variant={c.ativo ? 'success' : 'secondary'}
                            className="cursor-pointer"
                            onClick={() => toggleAtivo(c.id, c.ativo)}
                          >
                            {c.ativo ? 'Ativo' : 'Inativo'}
                          </Badge>
                        </td>
                        <td className="px-4 py-2 text-center">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-slate-400 hover:text-blue-600"
                            onClick={() => startEdit(c)}
                            disabled={!!editing}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        )
      })}
    </div>
  )
}
