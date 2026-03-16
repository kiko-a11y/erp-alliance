import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, Trash2, Pencil, Loader2, FileSpreadsheet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { supabase } from '@/lib/supabase'
import type { GrupoTemplate, SubgrupoTemplate, ProjetoItemOrcamentoTemplate } from '@/types'
import {
  useItensOrcamentoTemplate,
  useCreateItemOrcamentoTemplate,
  useUpdateItemOrcamentoTemplate,
  useDeleteItemOrcamentoTemplate,
  GRUPO_COLORS,
} from './useOrcamento'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ---------- Hook: Grupo Templates ----------

function useGrupoTemplates(tipoBu: string | undefined) {
  return useQuery({
    queryKey: ['grupo-templates', tipoBu],
    queryFn: async () => {
      const { data, error } = await db
        .from('projeto_grupo_template')
        .select('id, tipo_bu, numero, nome, ordem, subgrupos:projeto_subgrupo_template(id, grupo_template_id, nome, requer_descricao, ordem)')
        .eq('tipo_bu', tipoBu!)
        .order('numero', { ascending: true })

      if (error) throw new Error(error.message)
      return (data ?? []) as GrupoTemplate[]
    },
    enabled: !!tipoBu,
    staleTime: 5 * 60 * 1000,
  })
}

// ---------- BU Types ----------

const TIPOS_BU = [
  { value: 'eventos_cidade', label: 'Eventos Cidade' },
  { value: 'nsco', label: 'NSCO' },
  { value: 'complex', label: 'Complex' },
]

// ---------- Component ----------

export default function OrcamentoTemplatePage() {
  const [tipoBu, setTipoBu] = useState<string>('eventos_cidade')

  const { data: grupoTemplates, isLoading: loadingGrupos } = useGrupoTemplates(tipoBu)
  const { data: templates, isLoading: loadingTemplates } = useItensOrcamentoTemplate(tipoBu)

  const createTemplate = useCreateItemOrcamentoTemplate()
  const updateTemplate = useUpdateItemOrcamentoTemplate()
  const deleteTemplate = useDeleteItemOrcamentoTemplate()

  // Dialog
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<ProjetoItemOrcamentoTemplate | null>(null)
  const [form, setForm] = useState({
    grupo_template_id: '',
    subgrupo_template_id: '',
    descricao: '',
    ordem: 0,
  })

  // Subgrupos disponiveis para o grupo selecionado
  const subgruposDoGrupo = useMemo(() => {
    if (!form.grupo_template_id || !grupoTemplates) return []
    const grupo = grupoTemplates.find((g) => g.id === form.grupo_template_id)
    return grupo?.subgrupos ?? []
  }, [form.grupo_template_id, grupoTemplates])

  // Agrupar templates por grupo
  const templatesByGrupo = useMemo(() => {
    const map = new Map<string, ProjetoItemOrcamentoTemplate[]>()
    for (const tpl of templates ?? []) {
      const list = map.get(tpl.grupo_template_id) ?? []
      list.push(tpl)
      map.set(tpl.grupo_template_id, list)
    }
    return map
  }, [templates])

  function openDialog(grupoTemplateId?: string, item?: ProjetoItemOrcamentoTemplate) {
    if (item) {
      setEditingItem(item)
      setForm({
        grupo_template_id: item.grupo_template_id,
        subgrupo_template_id: item.subgrupo_template_id,
        descricao: item.descricao || '',
        ordem: item.ordem,
      })
    } else {
      setEditingItem(null)
      setForm({
        grupo_template_id: grupoTemplateId || '',
        subgrupo_template_id: '',
        descricao: '',
        ordem: (templates?.length ?? 0) + 1,
      })
    }
    setDialogOpen(true)
  }

  function handleSave() {
    if (editingItem) {
      updateTemplate.mutate(
        {
          id: editingItem.id,
          tipo_bu: tipoBu,
          subgrupo_template_id: form.subgrupo_template_id,
          descricao: form.descricao,
          ordem: form.ordem,
        },
        { onSuccess: () => setDialogOpen(false) }
      )
    } else {
      createTemplate.mutate(
        {
          tipo_bu: tipoBu,
          grupo_template_id: form.grupo_template_id,
          subgrupo_template_id: form.subgrupo_template_id,
          descricao: form.descricao,
          ordem: form.ordem,
        },
        { onSuccess: () => setDialogOpen(false) }
      )
    }
  }

  function handleDelete(id: string) {
    deleteTemplate.mutate({ id, tipo_bu: tipoBu })
  }

  const isLoading = loadingGrupos || loadingTemplates

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FileSpreadsheet className="h-6 w-6 text-slate-500" />
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              Templates de Orcamento
            </h1>
            <p className="text-sm text-slate-500">
              Configure as linhas padrao da planilha de orcamento por tipo de BU
            </p>
          </div>
        </div>

        <Select value={tipoBu} onValueChange={setTipoBu}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Tipo de BU" />
          </SelectTrigger>
          <SelectContent>
            {TIPOS_BU.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
        </div>
      )}

      {/* Grupos com templates */}
      {!isLoading &&
        (grupoTemplates ?? []).map((grupo, idx) => {
          const color = GRUPO_COLORS[idx % GRUPO_COLORS.length]
          const grupoItems = templatesByGrupo.get(grupo.id) ?? []

          return (
            <Card key={grupo.id} className="overflow-hidden">
              <CardHeader
                className={`${color.bg} py-3 px-4`}
              >
                <CardTitle className="text-sm font-bold text-white flex items-center justify-between">
                  <span>
                    {grupo.numero} - {grupo.nome}
                  </span>
                  <span className="text-xs text-white/70 font-normal">
                    {grupoItems.length} {grupoItems.length === 1 ? 'template' : 'templates'}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {grupoItems.length === 0 ? (
                  <div className="px-4 py-6 text-center text-sm text-slate-400">
                    Nenhum template configurado para este grupo
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/50">
                        <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500">
                          Subgrupo
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500">
                          Descricao
                        </th>
                        <th className="px-4 py-2 text-center text-xs font-semibold text-slate-500 w-20">
                          Ordem
                        </th>
                        <th className="px-4 py-2 text-center text-xs font-semibold text-slate-500 w-24">
                          Acoes
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {grupoItems
                        .sort((a, b) => a.ordem - b.ordem)
                        .map((item) => (
                          <tr
                            key={item.id}
                            className="border-b border-slate-100 hover:bg-slate-50/50"
                          >
                            <td className="px-4 py-2 text-slate-700">
                              {item.subgrupo_template?.nome || '-'}
                            </td>
                            <td className="px-4 py-2 text-slate-600">
                              {item.descricao || '-'}
                            </td>
                            <td className="px-4 py-2 text-center text-slate-500 font-mono">
                              {item.ordem}
                            </td>
                            <td className="px-4 py-2">
                              <div className="flex items-center justify-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-slate-400 hover:text-blue-600"
                                  onClick={() => openDialog(grupo.id, item)}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-slate-400 hover:text-red-600"
                                  onClick={() => handleDelete(item.id)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                )}

                <div className="px-4 py-2 border-t border-slate-100">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs text-slate-500 hover:text-slate-700"
                    onClick={() => openDialog(grupo.id)}
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    Adicionar template
                  </Button>
                </div>
              </CardContent>
            </Card>
          )
        })}

      {/* Empty state */}
      {!isLoading && (!grupoTemplates || grupoTemplates.length === 0) && (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-12 text-center">
          <FileSpreadsheet className="h-12 w-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">
            Nenhum grupo de custo encontrado para o tipo de BU selecionado.
          </p>
        </div>
      )}

      {/* Dialog criar/editar template */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingItem ? 'Editar Template' : 'Novo Template'}
            </DialogTitle>
            <DialogDescription>
              {editingItem
                ? 'Atualize os dados do template de orcamento.'
                : 'Adicione uma nova linha padrao ao template de orcamento.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Grupo (readonly em edicao) */}
            <div className="space-y-1.5">
              <Label>Grupo</Label>
              <Select
                value={form.grupo_template_id}
                onValueChange={(v) =>
                  setForm((f) => ({
                    ...f,
                    grupo_template_id: v,
                    subgrupo_template_id: '',
                  }))
                }
                disabled={!!editingItem}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o grupo..." />
                </SelectTrigger>
                <SelectContent>
                  {(grupoTemplates ?? []).map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.numero} - {g.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Subgrupo */}
            <div className="space-y-1.5">
              <Label>Subgrupo *</Label>
              <Select
                value={form.subgrupo_template_id}
                onValueChange={(v) =>
                  setForm((f) => ({ ...f, subgrupo_template_id: v }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o subgrupo..." />
                </SelectTrigger>
                <SelectContent>
                  {subgruposDoGrupo.map((s: SubgrupoTemplate) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Descricao */}
            <div className="space-y-1.5">
              <Label>Descricao</Label>
              <Input
                value={form.descricao}
                onChange={(e) =>
                  setForm((f) => ({ ...f, descricao: e.target.value }))
                }
                placeholder="Descricao opcional..."
              />
            </div>

            {/* Ordem */}
            <div className="space-y-1.5">
              <Label>Ordem</Label>
              <Input
                type="number"
                value={form.ordem}
                onChange={(e) =>
                  setForm((f) => ({ ...f, ordem: parseInt(e.target.value) || 0 }))
                }
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleSave}
              disabled={
                !form.subgrupo_template_id ||
                !form.grupo_template_id ||
                createTemplate.isPending ||
                updateTemplate.isPending
              }
            >
              {(createTemplate.isPending || updateTemplate.isPending) && (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              )}
              {editingItem ? 'Salvar' : 'Criar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
