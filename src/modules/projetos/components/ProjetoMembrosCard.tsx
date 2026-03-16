import { useState } from 'react'
import { Plus, X, Users2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ROLE_MEMBRO_LABELS } from '@/types'
import type { RoleMembro, ProjetoMembro } from '@/types'
import {
  useProjetoMembros,
  useAddProjetoMembro,
  useRemoveProjetoMembro,
  useUsers,
} from '../useProjetos'

const ROLES: RoleMembro[] = [
  'responsavel_geral',
  'planejamento',
  'criacao',
  'arquitetura',
  'producao',
  'squad',
]

interface Props {
  projetoId: string
}

export default function ProjetoMembrosCard({ projetoId }: Props) {
  const { data: membros, isLoading } = useProjetoMembros(projetoId)
  const { data: users } = useUsers()
  const addMembro = useAddProjetoMembro()
  const removeMembro = useRemoveProjetoMembro()

  const [adding, setAdding] = useState(false)
  const [newUserId, setNewUserId] = useState('')
  const [newRole, setNewRole] = useState<RoleMembro>('squad')

  function handleAdd() {
    if (!newUserId || !newRole) return
    addMembro.mutate(
      { projeto_id: projetoId, user_id: newUserId, role: newRole },
      {
        onSuccess: () => {
          setNewUserId('')
          setNewRole('squad')
          setAdding(false)
        },
      }
    )
  }

  function handleRemove(membro: ProjetoMembro) {
    removeMembro.mutate({ id: membro.id, projeto_id: projetoId })
  }

  // Agrupar membros por role
  const byRole = new Map<RoleMembro, { membro: ProjetoMembro; userName: string }[]>()
  for (const role of ROLES) byRole.set(role, [])
  for (const m of membros || []) {
    const role = m.role as RoleMembro
    const list = byRole.get(role) || []
    const userName = users?.find((u) => u.id === m.user_id)?.nome || 'Sem nome'
    list.push({ membro: m, userName })
    byRole.set(role, list)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-base">
          <span className="flex items-center gap-2">
            <Users2 className="h-4 w-4" />
            Equipe do Projeto
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setAdding(!adding)}
            className="h-7 text-xs"
          >
            <Plus className="mr-1 h-3 w-3" />
            Adicionar
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Form de adicionar */}
        {adding && (
          <div className="flex items-end gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
            <div className="flex-1 space-y-1">
              <label className="text-xs font-medium text-slate-600">Pessoa</label>
              <Select value={newUserId} onValueChange={setNewUserId}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {(users || []).map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-44 space-y-1">
              <label className="text-xs font-medium text-slate-600">Funcao</label>
              <Select value={newRole} onValueChange={(v) => setNewRole(v as RoleMembro)}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {ROLE_MEMBRO_LABELS[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              size="sm"
              className="h-8"
              onClick={handleAdd}
              disabled={!newUserId || addMembro.isPending}
            >
              Salvar
            </Button>
          </div>
        )}

        {/* Lista agrupada por role */}
        {isLoading ? (
          <p className="text-sm text-slate-400">Carregando...</p>
        ) : !membros || membros.length === 0 ? (
          <p className="text-sm text-slate-400">Nenhum membro vinculado.</p>
        ) : (
          <div className="space-y-2">
            {ROLES.map((role) => {
              const items = byRole.get(role) || []
              if (items.length === 0) return null
              return (
                <div key={role}>
                  <p className="text-xs font-semibold text-slate-500 mb-1">
                    {ROLE_MEMBRO_LABELS[role]}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {items.map(({ membro, userName }) => (
                      <span
                        key={membro.id}
                        className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs text-indigo-700"
                      >
                        {userName}
                        <button
                          onClick={() => handleRemove(membro)}
                          className="ml-0.5 rounded-full p-0.5 hover:bg-indigo-200"
                          title="Remover"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
