import { useState } from 'react'
import { Plus, Pencil, Check, X, Settings2, Loader2, KeyRound, Trash2, LayoutList } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useConfigUsers, useUpdateUser, useResetPassword, useDeleteUser, type ConfigUser } from '../useConfiguracoes'
import CreateUserDialog from './CreateUserDialog'
import UserBUDialog from './UserBUDialog'
import UserMenusDialog from './UserMenusDialog'
import type { UserRole } from '@/types'

const ROLE_LABELS: Record<string, string> = {
  operacional: 'Operacional',
  financeiro: 'Financeiro',
  gerente: 'Gerente',
  diretoria: 'Diretoria',
  convidado: 'Convidado',
}

const ROLE_COLORS: Record<string, string> = {
  operacional: 'secondary',
  financeiro: 'info',
  gerente: 'warning',
  diretoria: 'success',
  convidado: 'default',
}

export default function UsersSection() {
  const { data: users, isLoading } = useConfigUsers()
  const updateMut = useUpdateUser()
  const resetPwdMut = useResetPassword()
  const deleteMut = useDeleteUser()

  const [createOpen, setCreateOpen] = useState(false)
  const [buDialogUser, setBuDialogUser] = useState<ConfigUser | null>(null)
  const [menusDialogUser, setMenusDialogUser] = useState<ConfigUser | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editNome, setEditNome] = useState('')
  const [editRole, setEditRole] = useState<UserRole>('operacional')

  function startEdit(u: ConfigUser) {
    setEditingId(u.id)
    setEditNome(u.nome)
    setEditRole(u.role)
  }

  function cancelEdit() {
    setEditingId(null)
  }

  async function saveEdit() {
    if (!editingId || !editNome.trim()) return
    await updateMut.mutateAsync({ id: editingId, nome: editNome.trim(), role: editRole })
    cancelEdit()
  }

  async function toggleAtivo(u: ConfigUser) {
    await updateMut.mutateAsync({ id: u.id, ativo: !u.ativo })
  }

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-slate-300" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{users?.length ?? 0} usuarios cadastrados</p>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="mr-1 h-4 w-4" /> Novo Usuario
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-slate-50 text-left text-xs font-medium text-slate-500">
              <th className="px-4 py-3">Nome</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Perfil</th>
              <th className="px-4 py-3">BUs</th>
              <th className="px-4 py-3 text-center">Status</th>
              <th className="px-4 py-3 text-center">Acoes</th>
            </tr>
          </thead>
          <tbody>
            {users?.map((u) => {
              const isEditingThis = editingId === u.id

              if (isEditingThis) {
                return (
                  <tr key={u.id} className="border-b bg-blue-50/50">
                    <td className="px-4 py-2">
                      <input
                        className="w-full rounded border px-2 py-1 text-sm"
                        value={editNome}
                        onChange={(e) => setEditNome(e.target.value)}
                        autoFocus
                      />
                    </td>
                    <td className="px-4 py-2 text-slate-500">{u.email}</td>
                    <td className="px-4 py-2">
                      <select
                        className="rounded border px-2 py-1 text-sm"
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value as UserRole)}
                      >
                        <option value="operacional">Operacional</option>
                        <option value="financeiro">Financeiro</option>
                        <option value="gerente">Gerente</option>
                        <option value="diretoria">Diretoria</option>
                        <option value="convidado">Convidado</option>
                      </select>
                    </td>
                    <td />
                    <td />
                    <td className="px-4 py-2 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-emerald-600" onClick={saveEdit} disabled={updateMut.isPending}>
                          {updateMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400" onClick={cancelEdit}>
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              }

              return (
                <tr key={u.id} className="border-b hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 font-medium text-slate-700">{u.nome}</td>
                  <td className="px-4 py-3 text-slate-500">{u.email}</td>
                  <td className="px-4 py-3">
                    <Badge variant={(ROLE_COLORS[u.role] || 'secondary') as 'info' | 'warning' | 'success' | 'secondary'}>
                      {ROLE_LABELS[u.role] || u.role}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {u.business_units.length > 0 ? (
                        u.business_units.map((bu) => (
                          <span key={bu.id} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                            {bu.nome}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">Nenhuma</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Badge
                      variant={u.ativo ? 'success' : 'secondary'}
                      className="cursor-pointer"
                      onClick={() => toggleAtivo(u)}
                    >
                      {u.ativo ? 'Ativo' : 'Inativo'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-slate-400 hover:text-blue-600"
                        onClick={() => startEdit(u)}
                        disabled={!!editingId}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-slate-400 hover:text-purple-600"
                        title="Gerenciar BUs"
                        onClick={() => setBuDialogUser(u)}
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="relative h-7 w-7 text-slate-400 hover:text-emerald-600"
                        title="Gerenciar menus"
                        onClick={() => setMenusDialogUser(u)}
                      >
                        <LayoutList className="h-3.5 w-3.5" />
                        {(u.menus_ocultos?.length ?? 0) > 0 && (
                          <span className="absolute -top-0.5 -right-0.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-amber-500 px-0.5 text-[8px] font-bold text-white">
                            {u.menus_ocultos.length}
                          </span>
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-slate-400 hover:text-amber-600"
                        title="Resetar senha"
                        onClick={() => {
                          if (window.confirm(`Enviar email de redefinição de senha para ${u.email}?`)) {
                            resetPwdMut.mutate(u.email, {
                              onSuccess: () => alert(`Email de redefinição enviado para ${u.email}`),
                              onError: (err) => alert(`Erro: ${err.message}`),
                            })
                          }
                        }}
                        disabled={resetPwdMut.isPending}
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-slate-400 hover:text-red-600"
                        title="Excluir usuario"
                        onClick={() => {
                          if (window.confirm(`Tem certeza que deseja excluir "${u.nome}"? Esta ação não pode ser desfeita.`)) {
                            deleteMut.mutate(u.id)
                          }
                        }}
                        disabled={deleteMut.isPending}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <CreateUserDialog open={createOpen} onOpenChange={setCreateOpen} />
      <UserBUDialog
        open={!!buDialogUser}
        onOpenChange={(v) => { if (!v) setBuDialogUser(null) }}
        user={buDialogUser}
      />
      <UserMenusDialog
        open={!!menusDialogUser}
        onOpenChange={(v) => { if (!v) setMenusDialogUser(null) }}
        user={menusDialogUser}
      />
    </div>
  )
}
