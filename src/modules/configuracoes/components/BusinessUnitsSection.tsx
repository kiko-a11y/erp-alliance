import { useState } from 'react'
import { Plus, Pencil, Check, X, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatCNPJ, validateCNPJ } from '@/lib/formatters'
import { useBusinessUnits, useCreateBusinessUnit, useUpdateBusinessUnit } from '../useConfiguracoes'
import type { TipoBU } from '@/types'

const TIPO_BU_LABELS: Record<string, string> = {
  nsco: 'nSco',
  eventos_cidade: 'Eventos/Cidade',
  complex: 'Complex',
}

interface EditRow {
  id?: string
  nome: string
  tipo_bu: TipoBU
  cnpj: string
  cidade: string
  ativo: boolean
}

const EMPTY_ROW: EditRow = { nome: '', tipo_bu: 'nsco', cnpj: '', cidade: '', ativo: true }

export default function BusinessUnitsSection() {
  const { data: bus, isLoading } = useBusinessUnits()
  const createMut = useCreateBusinessUnit()
  const updateMut = useUpdateBusinessUnit()

  const [editing, setEditing] = useState<EditRow | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [erro, setErro] = useState('')

  function startNew() {
    setEditing({ ...EMPTY_ROW })
    setIsNew(true)
  }

  function startEdit(bu: EditRow & { id: string }) {
    setEditing({ ...bu })
    setIsNew(false)
  }

  function cancel() {
    setEditing(null)
    setIsNew(false)
    setErro('')
  }

  async function save() {
    if (!editing || !editing.nome.trim()) return
    setErro('')

    // Validar CNPJ se preenchido
    const cnpjDigits = editing.cnpj.replace(/\D/g, '')
    if (cnpjDigits && !validateCNPJ(cnpjDigits)) {
      setErro('CNPJ invalido. Verifique os digitos.')
      return
    }

    if (isNew) {
      await createMut.mutateAsync({
        nome: editing.nome.trim(),
        tipo_bu: editing.tipo_bu,
        cnpj: editing.cnpj.replace(/\D/g, '') || undefined,
        cidade: editing.cidade.trim() || undefined,
        ativo: editing.ativo,
      })
    } else if (editing.id) {
      await updateMut.mutateAsync({
        id: editing.id,
        nome: editing.nome.trim(),
        tipo_bu: editing.tipo_bu,
        cnpj: editing.cnpj.replace(/\D/g, ''),
        cidade: editing.cidade.trim(),
        ativo: editing.ativo,
      })
    }
    cancel()
  }

  async function toggleAtivo(id: string, current: boolean) {
    await updateMut.mutateAsync({ id, ativo: !current })
  }

  const isSaving = createMut.isPending || updateMut.isPending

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
        <p className="text-sm text-slate-500">{bus?.length ?? 0} unidades cadastradas</p>
        <Button size="sm" onClick={startNew} disabled={!!editing}>
          <Plus className="mr-1 h-4 w-4" /> Nova BU
        </Button>
      </div>

      {erro && <p className="text-sm text-red-600">{erro}</p>}

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-slate-50 text-left text-xs font-medium text-slate-500">
              <th className="px-4 py-3">Nome</th>
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3">CNPJ</th>
              <th className="px-4 py-3">Cidade</th>
              <th className="px-4 py-3 text-center">Status</th>
              <th className="px-4 py-3 text-center">Acoes</th>
            </tr>
          </thead>
          <tbody>
            {isNew && editing && (
              <tr className="border-b bg-blue-50/50">
                <td className="px-4 py-2">
                  <input
                    className="w-full rounded border px-2 py-1 text-sm"
                    value={editing.nome}
                    onChange={(e) => setEditing({ ...editing, nome: e.target.value })}
                    placeholder="Nome da BU"
                    autoFocus
                  />
                </td>
                <td className="px-4 py-2">
                  <select
                    className="rounded border px-2 py-1 text-sm"
                    value={editing.tipo_bu}
                    onChange={(e) => setEditing({ ...editing, tipo_bu: e.target.value as TipoBU })}
                  >
                    <option value="nsco">nSco</option>
                    <option value="eventos_cidade">Eventos/Cidade</option>
                    <option value="complex">Complex</option>
                  </select>
                </td>
                <td className="px-4 py-2">
                  <input
                    className="w-full rounded border px-2 py-1 text-sm"
                    value={editing.cnpj}
                    onChange={(e) => setEditing({ ...editing, cnpj: e.target.value })}
                    placeholder="CNPJ"
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    className="w-full rounded border px-2 py-1 text-sm"
                    value={editing.cidade}
                    onChange={(e) => setEditing({ ...editing, cidade: e.target.value })}
                    placeholder="Cidade"
                  />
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
            )}

            {bus?.map((bu) => {
              const isEditingThis = !isNew && editing?.id === bu.id

              if (isEditingThis && editing) {
                return (
                  <tr key={bu.id} className="border-b bg-blue-50/50">
                    <td className="px-4 py-2">
                      <input
                        className="w-full rounded border px-2 py-1 text-sm"
                        value={editing.nome}
                        onChange={(e) => setEditing({ ...editing, nome: e.target.value })}
                      />
                    </td>
                    <td className="px-4 py-2">
                      <select
                        className="rounded border px-2 py-1 text-sm"
                        value={editing.tipo_bu}
                        onChange={(e) => setEditing({ ...editing, tipo_bu: e.target.value as TipoBU })}
                      >
                        <option value="nsco">nSco</option>
                        <option value="eventos_cidade">Eventos/Cidade</option>
                        <option value="complex">Complex</option>
                      </select>
                    </td>
                    <td className="px-4 py-2">
                      <input
                        className="w-full rounded border px-2 py-1 text-sm"
                        value={editing.cnpj}
                        onChange={(e) => setEditing({ ...editing, cnpj: e.target.value })}
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        className="w-full rounded border px-2 py-1 text-sm"
                        value={editing.cidade}
                        onChange={(e) => setEditing({ ...editing, cidade: e.target.value })}
                      />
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
                <tr key={bu.id} className="border-b hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 font-medium text-slate-700">{bu.nome}</td>
                  <td className="px-4 py-3 text-slate-600">{TIPO_BU_LABELS[bu.tipo_bu] || bu.tipo_bu}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{bu.cnpj ? formatCNPJ(bu.cnpj) : '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{bu.cidade || '—'}</td>
                  <td className="px-4 py-3 text-center">
                    <Badge
                      variant={bu.ativo ? 'success' : 'secondary'}
                      className="cursor-pointer"
                      onClick={() => toggleAtivo(bu.id, bu.ativo)}
                    >
                      {bu.ativo ? 'Ativo' : 'Inativo'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-slate-400 hover:text-blue-600"
                      onClick={() => startEdit(bu)}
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
      </div>
    </div>
  )
}
