import { useState } from 'react'
import {
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  Loader2,
  FolderTree,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { GRUPO_COLORS } from '@/modules/projetos/useOrcamento'
import { useBusinessUnitsSelect } from '@/modules/contas-a-pagar/useContasPagar'
import {
  useGrupoTemplates,
  useCreateGrupoTemplate,
  useUpdateGrupoTemplate,
  useDeleteGrupoTemplate,
  useCreateSubgrupoTemplate,
  useUpdateSubgrupoTemplate,
  useDeleteSubgrupoTemplate,
  useProjetoGruposCentro,
  useCreateProjetoGrupo,
  useUpdateProjetoGrupoCentro,
  useDeleteProjetoGrupo,
  useCreateProjetoSubgrupo,
  useUpdateProjetoSubgrupo,
  useDeleteProjetoSubgrupo,
  useProjetosPorBU,
} from '../useCentrosCusto'
import type { GrupoTemplate, SubgrupoTemplate, ProjetoGrupo, ProjetoSubgrupo } from '@/types'

// ---------- Config ----------

type Modo = 'templates' | 'projeto'

const TIPOS_BU = [
  { value: 'eventos_cidade', label: 'Eventos Cidade' },
  { value: 'nsco', label: 'NSCO' },
]

// ---------- Main Component ----------

export default function CentrosDeCustoSection() {
  const [modo, setModo] = useState<Modo>('templates')

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FolderTree className="h-5 w-5 text-slate-500" />
          <div>
            <h2 className="text-lg font-bold text-slate-800">Centros de Custo</h2>
            <p className="text-sm text-slate-500">
              Gerencie grupos e subgrupos de custo dos projetos
            </p>
          </div>
        </div>
      </div>

      {/* Toggle modo */}
      <div className="flex gap-1 rounded-lg border bg-slate-50 p-1 max-w-md">
        <button
          className={cn(
            'flex-1 rounded-md px-4 py-2 text-sm font-medium transition-colors',
            modo === 'templates'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-500 hover:text-slate-700'
          )}
          onClick={() => setModo('templates')}
        >
          Templates (por BU)
        </button>
        <button
          className={cn(
            'flex-1 rounded-md px-4 py-2 text-sm font-medium transition-colors',
            modo === 'projeto'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-500 hover:text-slate-700'
          )}
          onClick={() => setModo('projeto')}
        >
          Por Projeto
        </button>
      </div>

      {modo === 'templates' && <TemplatesMode />}
      {modo === 'projeto' && <ProjetoMode />}
    </div>
  )
}

// ============================================================
// Modo Templates
// ============================================================

function TemplatesMode() {
  const [tipoBu, setTipoBu] = useState<string>('eventos_cidade')
  const { data: grupos, isLoading } = useGrupoTemplates(tipoBu)

  const createGrupo = useCreateGrupoTemplate()
  const [showNewGrupo, setShowNewGrupo] = useState(false)
  const [newGrupoNome, setNewGrupoNome] = useState('')
  const [newGrupoNumero, setNewGrupoNumero] = useState(0)
  const [erro, setErro] = useState('')

  function handleAddGrupo() {
    if (!newGrupoNome.trim()) return
    const maxNumero = grupos && grupos.length > 0 ? Math.max(...grupos.map((g) => g.numero)) : 0
    const numero = newGrupoNumero || maxNumero + 1
    const ordem = (grupos?.length ?? 0) + 1

    createGrupo.mutate(
      { tipo_bu: tipoBu, numero, nome: newGrupoNome.trim(), ordem },
      {
        onSuccess: () => {
          setNewGrupoNome('')
          setNewGrupoNumero(0)
          setShowNewGrupo(false)
          setErro('')
        },
        onError: (err) => setErro(err.message),
      }
    )
  }

  return (
    <div className="space-y-4">
      {/* Selector */}
      <div className="flex items-center gap-4">
        <Label className="text-sm font-medium text-slate-600">Tipo de BU:</Label>
        <Select value={tipoBu} onValueChange={setTipoBu}>
          <SelectTrigger className="w-[200px]">
            <SelectValue />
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

      {isLoading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
        </div>
      )}

      {/* Grupos */}
      {!isLoading &&
        (grupos ?? []).map((grupo, idx) => (
          <GrupoTemplateCard
            key={grupo.id}
            grupo={grupo}
            colorIndex={idx}
            tipoBu={tipoBu}
          />
        ))}

      {/* Empty */}
      {!isLoading && (!grupos || grupos.length === 0) && (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-12 text-center">
          <FolderTree className="h-12 w-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">
            Nenhum grupo de custo para este tipo de BU.
          </p>
        </div>
      )}

      {/* Adicionar grupo */}
      {showNewGrupo ? (
        <Card className="border-blue-200 bg-blue-50/30">
          <CardContent className="p-4">
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <Label className="text-xs">Nome do Grupo *</Label>
                <Input
                  value={newGrupoNome}
                  onChange={(e) => setNewGrupoNome(e.target.value)}
                  placeholder="Ex: Marketing"
                  autoFocus
                  onKeyDown={(e) => e.key === 'Enter' && handleAddGrupo()}
                />
              </div>
              <div className="w-20">
                <Label className="text-xs">Numero</Label>
                <Input
                  type="number"
                  value={newGrupoNumero || ''}
                  onChange={(e) => setNewGrupoNumero(parseInt(e.target.value) || 0)}
                  placeholder="Auto"
                />
              </div>
              <Button size="sm" onClick={handleAddGrupo} disabled={createGrupo.isPending}>
                {createGrupo.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setShowNewGrupo(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            {erro && <p className="mt-2 text-xs text-red-600">{erro}</p>}
          </CardContent>
        </Card>
      ) : (
        <Button
          variant="outline"
          className="w-full border-dashed"
          onClick={() => {
            const maxNum = grupos && grupos.length > 0 ? Math.max(...grupos.map((g) => g.numero)) : 0
            setNewGrupoNumero(maxNum + 1)
            setShowNewGrupo(true)
          }}
        >
          <Plus className="h-4 w-4 mr-2" />
          Novo Grupo
        </Button>
      )}
    </div>
  )
}

// ---------- Grupo Template Card ----------

function GrupoTemplateCard({
  grupo,
  colorIndex,
  tipoBu,
}: {
  grupo: GrupoTemplate
  colorIndex: number
  tipoBu: string
}) {
  const color = GRUPO_COLORS[colorIndex % GRUPO_COLORS.length]
  const [collapsed, setCollapsed] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editNome, setEditNome] = useState(grupo.nome)
  const [showNewSub, setShowNewSub] = useState(false)
  const [newSubNome, setNewSubNome] = useState('')

  const updateGrupo = useUpdateGrupoTemplate()
  const deleteGrupo = useDeleteGrupoTemplate()
  const createSub = useCreateSubgrupoTemplate()
  const updateSub = useUpdateSubgrupoTemplate()
  const deleteSub = useDeleteSubgrupoTemplate()

  function handleSaveGrupo() {
    if (!editNome.trim()) return
    updateGrupo.mutate(
      { id: grupo.id, tipoBu, nome: editNome.trim() },
      { onSuccess: () => setEditing(false) }
    )
  }

  function handleDeleteGrupo() {
    if (!confirm(`Excluir grupo "${grupo.nome}" e todos os seus subgrupos?`)) return
    deleteGrupo.mutate({ id: grupo.id, tipoBu })
  }

  function handleAddSub() {
    if (!newSubNome.trim()) return
    const ordem = (grupo.subgrupos?.length ?? 0) + 1
    createSub.mutate(
      { grupo_template_id: grupo.id, nome: newSubNome.trim(), ordem, tipoBu },
      {
        onSuccess: () => {
          setNewSubNome('')
          setShowNewSub(false)
        },
      }
    )
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader
        className={`${color.bg} py-3 px-4 cursor-pointer`}
        onClick={() => setCollapsed(!collapsed)}
      >
        <CardTitle className="text-sm font-bold text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            {collapsed ? (
              <ChevronRight className="h-4 w-4 text-white/70" />
            ) : (
              <ChevronDown className="h-4 w-4 text-white/70" />
            )}
            {editing ? (
              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                <Input
                  value={editNome}
                  onChange={(e) => setEditNome(e.target.value)}
                  className="h-7 text-xs bg-white/20 text-white border-white/30 max-w-[200px]"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveGrupo()
                    if (e.key === 'Escape') setEditing(false)
                  }}
                />
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6 text-white hover:bg-white/20"
                  onClick={handleSaveGrupo}
                >
                  <Check className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6 text-white hover:bg-white/20"
                  onClick={() => { setEditing(false); setEditNome(grupo.nome) }}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : (
              <span>{grupo.numero} - {grupo.nome}</span>
            )}
          </div>
          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <span className="text-xs text-white/70 font-normal mr-2">
              {grupo.subgrupos?.length ?? 0} subgrupo(s)
            </span>
            {!editing && (
              <>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6 text-white/70 hover:text-white hover:bg-white/20"
                  onClick={() => setEditing(true)}
                >
                  <Pencil className="h-3 w-3" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6 text-white/70 hover:text-red-200 hover:bg-white/20"
                  onClick={handleDeleteGrupo}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </>
            )}
          </div>
        </CardTitle>
      </CardHeader>

      {!collapsed && (
        <CardContent className="p-0">
          {/* Subgrupos */}
          {(grupo.subgrupos ?? []).map((sub) => (
            <SubgrupoTemplateRow
              key={sub.id}
              sub={sub}
              tipoBu={tipoBu}
              updateSub={updateSub}
              deleteSub={deleteSub}
            />
          ))}

          {/* Nenhum subgrupo */}
          {(!grupo.subgrupos || grupo.subgrupos.length === 0) && (
            <div className="px-4 py-4 text-center text-xs text-slate-400">
              Nenhum subgrupo
            </div>
          )}

          {/* Adicionar subgrupo */}
          <div className="px-4 py-2 border-t border-slate-100">
            {showNewSub ? (
              <div className="flex items-center gap-2">
                <Input
                  value={newSubNome}
                  onChange={(e) => setNewSubNome(e.target.value)}
                  placeholder="Nome do subgrupo..."
                  className="h-7 text-xs flex-1"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddSub()
                    if (e.key === 'Escape') setShowNewSub(false)
                  }}
                />
                <Button size="icon" variant="ghost" className="h-6 w-6" onClick={handleAddSub} disabled={createSub.isPending}>
                  {createSub.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3 text-emerald-600" />}
                </Button>
                <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => setShowNewSub(false)}>
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-slate-500 hover:text-slate-700"
                onClick={() => setShowNewSub(true)}
              >
                <Plus className="h-3 w-3 mr-1" />
                Adicionar subgrupo
              </Button>
            )}
          </div>
        </CardContent>
      )}
    </Card>
  )
}

// ---------- Subgrupo Template Row ----------

function SubgrupoTemplateRow({
  sub,
  tipoBu,
  updateSub,
  deleteSub,
}: {
  sub: SubgrupoTemplate
  tipoBu: string
  updateSub: ReturnType<typeof useUpdateSubgrupoTemplate>
  deleteSub: ReturnType<typeof useDeleteSubgrupoTemplate>
}) {
  const [editing, setEditing] = useState(false)
  const [editNome, setEditNome] = useState(sub.nome)

  function handleSave() {
    if (!editNome.trim()) return
    updateSub.mutate(
      { id: sub.id, tipoBu, nome: editNome.trim() },
      { onSuccess: () => setEditing(false) }
    )
  }

  function handleToggleDescricao() {
    updateSub.mutate({ id: sub.id, tipoBu, requer_descricao: !sub.requer_descricao })
  }

  function handleDelete() {
    if (!confirm(`Excluir subgrupo "${sub.nome}"?`)) return
    deleteSub.mutate({ id: sub.id, tipoBu })
  }

  return (
    <div className="flex items-center gap-3 px-4 py-2 border-b border-slate-100 last:border-b-0 hover:bg-slate-50/50 group">
      <div className="flex-1">
        {editing ? (
          <div className="flex items-center gap-2">
            <Input
              value={editNome}
              onChange={(e) => setEditNome(e.target.value)}
              className="h-7 text-xs"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSave()
                if (e.key === 'Escape') { setEditing(false); setEditNome(sub.nome) }
              }}
            />
            <Button size="icon" variant="ghost" className="h-6 w-6" onClick={handleSave}>
              <Check className="h-3 w-3 text-emerald-600" />
            </Button>
            <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => { setEditing(false); setEditNome(sub.nome) }}>
              <X className="h-3 w-3" />
            </Button>
          </div>
        ) : (
          <span className="text-sm text-slate-700">{sub.nome}</span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <label className="flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer">
          <Checkbox
            checked={sub.requer_descricao}
            onCheckedChange={handleToggleDescricao}
            className="h-3.5 w-3.5"
          />
          Descricao
        </label>

        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
          {!editing && (
            <Button
              size="icon"
              variant="ghost"
              className="h-6 w-6 text-slate-400 hover:text-blue-600"
              onClick={() => setEditing(true)}
            >
              <Pencil className="h-3 w-3" />
            </Button>
          )}
          <Button
            size="icon"
            variant="ghost"
            className="h-6 w-6 text-slate-400 hover:text-red-600"
            onClick={handleDelete}
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// Modo Por Projeto
// ============================================================

function ProjetoMode() {
  const { data: bus } = useBusinessUnitsSelect()
  const [buId, setBuId] = useState<string>('')
  const [projetoId, setProjetoId] = useState<string>('')

  const { data: projetos } = useProjetosPorBU(buId || undefined)
  const { data: grupos, isLoading } = useProjetoGruposCentro(projetoId || undefined)

  const createGrupo = useCreateProjetoGrupo()
  const [showNewGrupo, setShowNewGrupo] = useState(false)
  const [newGrupoNome, setNewGrupoNome] = useState('')
  const [newGrupoNumero, setNewGrupoNumero] = useState(0)
  const [erro, setErro] = useState('')

  function handleAddGrupo() {
    if (!newGrupoNome.trim() || !projetoId) return
    const maxNumero = grupos && grupos.length > 0 ? Math.max(...grupos.map((g) => g.numero)) : 0
    const numero = newGrupoNumero || maxNumero + 1
    const ordem = (grupos?.length ?? 0) + 1

    createGrupo.mutate(
      { projeto_id: projetoId, numero, nome: newGrupoNome.trim(), ordem },
      {
        onSuccess: () => {
          setNewGrupoNome('')
          setNewGrupoNumero(0)
          setShowNewGrupo(false)
          setErro('')
        },
        onError: (err) => setErro(err.message),
      }
    )
  }

  // Reset projeto when BU changes
  function handleBuChange(v: string) {
    setBuId(v)
    setProjetoId('')
  }

  return (
    <div className="space-y-4">
      {/* Seletores */}
      <div className="flex items-center gap-4">
        <div>
          <Label className="text-xs font-medium text-slate-600">BU</Label>
          <Select value={buId} onValueChange={handleBuChange}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Selecione a BU..." />
            </SelectTrigger>
            <SelectContent>
              {bus?.map((b: { id: string; nome: string }) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="text-xs font-medium text-slate-600">Projeto</Label>
          <Select value={projetoId} onValueChange={setProjetoId} disabled={!buId}>
            <SelectTrigger className="w-[280px]">
              <SelectValue placeholder={buId ? 'Selecione o projeto...' : 'Selecione a BU primeiro'} />
            </SelectTrigger>
            <SelectContent>
              {projetos?.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Aviso */}
      {projetoId && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
          <p className="text-xs text-amber-700">
            Alteracoes aqui afetam apenas este projeto. Para alterar o padrao de novos projetos, use o modo &quot;Templates&quot;.
          </p>
        </div>
      )}

      {/* Loading */}
      {projetoId && isLoading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
        </div>
      )}

      {/* Empty - sem projeto selecionado */}
      {!projetoId && (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-12 text-center">
          <FolderTree className="h-12 w-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">
            Selecione uma BU e um projeto para visualizar os centros de custo.
          </p>
        </div>
      )}

      {/* Grupos do projeto */}
      {projetoId &&
        !isLoading &&
        (grupos ?? []).map((grupo, idx) => (
          <ProjetoGrupoCard
            key={grupo.id}
            grupo={grupo}
            colorIndex={idx}
            projetoId={projetoId}
          />
        ))}

      {/* Nenhum grupo */}
      {projetoId && !isLoading && grupos && grupos.length === 0 && (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
          <p className="text-sm text-slate-500">
            Nenhum grupo de custo neste projeto.
          </p>
        </div>
      )}

      {/* Adicionar grupo */}
      {projetoId && !isLoading && (
        <>
          {showNewGrupo ? (
            <Card className="border-blue-200 bg-blue-50/30">
              <CardContent className="p-4">
                <div className="flex items-end gap-3">
                  <div className="flex-1">
                    <Label className="text-xs">Nome do Grupo *</Label>
                    <Input
                      value={newGrupoNome}
                      onChange={(e) => setNewGrupoNome(e.target.value)}
                      placeholder="Ex: Marketing"
                      autoFocus
                      onKeyDown={(e) => e.key === 'Enter' && handleAddGrupo()}
                    />
                  </div>
                  <div className="w-20">
                    <Label className="text-xs">Numero</Label>
                    <Input
                      type="number"
                      value={newGrupoNumero || ''}
                      onChange={(e) => setNewGrupoNumero(parseInt(e.target.value) || 0)}
                      placeholder="Auto"
                    />
                  </div>
                  <Button size="sm" onClick={handleAddGrupo} disabled={createGrupo.isPending}>
                    {createGrupo.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setShowNewGrupo(false)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                {erro && <p className="mt-2 text-xs text-red-600">{erro}</p>}
              </CardContent>
            </Card>
          ) : (
            <Button
              variant="outline"
              className="w-full border-dashed"
              onClick={() => {
                const maxNum = grupos && grupos.length > 0 ? Math.max(...grupos.map((g) => g.numero)) : 0
                setNewGrupoNumero(maxNum + 1)
                setShowNewGrupo(true)
              }}
            >
              <Plus className="h-4 w-4 mr-2" />
              Novo Grupo
            </Button>
          )}
        </>
      )}
    </div>
  )
}

// ---------- Projeto Grupo Card ----------

function ProjetoGrupoCard({
  grupo,
  colorIndex,
  projetoId,
}: {
  grupo: ProjetoGrupo
  colorIndex: number
  projetoId: string
}) {
  const color = GRUPO_COLORS[colorIndex % GRUPO_COLORS.length]
  const [collapsed, setCollapsed] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editNome, setEditNome] = useState(grupo.nome)
  const [showNewSub, setShowNewSub] = useState(false)
  const [newSubNome, setNewSubNome] = useState('')

  const updateGrupo = useUpdateProjetoGrupoCentro()
  const deleteGrupo = useDeleteProjetoGrupo()
  const createSub = useCreateProjetoSubgrupo()
  const updateSub = useUpdateProjetoSubgrupo()
  const deleteSub = useDeleteProjetoSubgrupo()

  function handleSaveGrupo() {
    if (!editNome.trim()) return
    updateGrupo.mutate(
      { id: grupo.id, projetoId, nome: editNome.trim() },
      { onSuccess: () => setEditing(false) }
    )
  }

  function handleDeleteGrupo() {
    if (!confirm(`Excluir grupo "${grupo.nome}" e todos os seus subgrupos?`)) return
    deleteGrupo.mutate({ id: grupo.id, projetoId }, {
      onError: (err) => alert(err.message),
    })
  }

  function handleAddSub() {
    if (!newSubNome.trim()) return
    const ordem = (grupo.subgrupos?.length ?? 0) + 1
    createSub.mutate(
      { grupo_id: grupo.id, projetoId, nome: newSubNome.trim(), ordem },
      {
        onSuccess: () => {
          setNewSubNome('')
          setShowNewSub(false)
        },
      }
    )
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader
        className={`${color.bg} py-3 px-4 cursor-pointer`}
        onClick={() => setCollapsed(!collapsed)}
      >
        <CardTitle className="text-sm font-bold text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            {collapsed ? (
              <ChevronRight className="h-4 w-4 text-white/70" />
            ) : (
              <ChevronDown className="h-4 w-4 text-white/70" />
            )}
            {editing ? (
              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                <Input
                  value={editNome}
                  onChange={(e) => setEditNome(e.target.value)}
                  className="h-7 text-xs bg-white/20 text-white border-white/30 max-w-[200px]"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveGrupo()
                    if (e.key === 'Escape') setEditing(false)
                  }}
                />
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6 text-white hover:bg-white/20"
                  onClick={handleSaveGrupo}
                >
                  <Check className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6 text-white hover:bg-white/20"
                  onClick={() => { setEditing(false); setEditNome(grupo.nome) }}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : (
              <span>{grupo.numero} - {grupo.nome}</span>
            )}
          </div>
          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <span className="text-xs text-white/70 font-normal mr-2">
              {grupo.subgrupos?.length ?? 0} subgrupo(s)
            </span>
            {!editing && (
              <>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6 text-white/70 hover:text-white hover:bg-white/20"
                  onClick={() => setEditing(true)}
                >
                  <Pencil className="h-3 w-3" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6 text-white/70 hover:text-red-200 hover:bg-white/20"
                  onClick={handleDeleteGrupo}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </>
            )}
          </div>
        </CardTitle>
      </CardHeader>

      {!collapsed && (
        <CardContent className="p-0">
          {(grupo.subgrupos ?? []).map((sub) => (
            <ProjetoSubgrupoRow
              key={sub.id}
              sub={sub}
              projetoId={projetoId}
              updateSub={updateSub}
              deleteSub={deleteSub}
            />
          ))}

          {(!grupo.subgrupos || grupo.subgrupos.length === 0) && (
            <div className="px-4 py-4 text-center text-xs text-slate-400">
              Nenhum subgrupo
            </div>
          )}

          <div className="px-4 py-2 border-t border-slate-100">
            {showNewSub ? (
              <div className="flex items-center gap-2">
                <Input
                  value={newSubNome}
                  onChange={(e) => setNewSubNome(e.target.value)}
                  placeholder="Nome do subgrupo..."
                  className="h-7 text-xs flex-1"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddSub()
                    if (e.key === 'Escape') setShowNewSub(false)
                  }}
                />
                <Button size="icon" variant="ghost" className="h-6 w-6" onClick={handleAddSub} disabled={createSub.isPending}>
                  {createSub.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3 text-emerald-600" />}
                </Button>
                <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => setShowNewSub(false)}>
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-slate-500 hover:text-slate-700"
                onClick={() => setShowNewSub(true)}
              >
                <Plus className="h-3 w-3 mr-1" />
                Adicionar subgrupo
              </Button>
            )}
          </div>
        </CardContent>
      )}
    </Card>
  )
}

// ---------- Projeto Subgrupo Row ----------

function ProjetoSubgrupoRow({
  sub,
  projetoId,
  updateSub,
  deleteSub,
}: {
  sub: ProjetoSubgrupo
  projetoId: string
  updateSub: ReturnType<typeof useUpdateProjetoSubgrupo>
  deleteSub: ReturnType<typeof useDeleteProjetoSubgrupo>
}) {
  const [editing, setEditing] = useState(false)
  const [editNome, setEditNome] = useState(sub.nome)

  function handleSave() {
    if (!editNome.trim()) return
    updateSub.mutate(
      { id: sub.id, projetoId, nome: editNome.trim() },
      { onSuccess: () => setEditing(false) }
    )
  }

  function handleToggleDescricao() {
    updateSub.mutate({ id: sub.id, projetoId, requer_descricao: !sub.requer_descricao })
  }

  function handleDelete() {
    if (!confirm(`Excluir subgrupo "${sub.nome}"?`)) return
    deleteSub.mutate({ id: sub.id, projetoId }, {
      onError: (err) => alert(err.message),
    })
  }

  return (
    <div className="flex items-center gap-3 px-4 py-2 border-b border-slate-100 last:border-b-0 hover:bg-slate-50/50 group">
      <div className="flex-1">
        {editing ? (
          <div className="flex items-center gap-2">
            <Input
              value={editNome}
              onChange={(e) => setEditNome(e.target.value)}
              className="h-7 text-xs"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSave()
                if (e.key === 'Escape') { setEditing(false); setEditNome(sub.nome) }
              }}
            />
            <Button size="icon" variant="ghost" className="h-6 w-6" onClick={handleSave}>
              <Check className="h-3 w-3 text-emerald-600" />
            </Button>
            <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => { setEditing(false); setEditNome(sub.nome) }}>
              <X className="h-3 w-3" />
            </Button>
          </div>
        ) : (
          <span className="text-sm text-slate-700">{sub.nome}</span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <label className="flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer">
          <Checkbox
            checked={sub.requer_descricao}
            onCheckedChange={handleToggleDescricao}
            className="h-3.5 w-3.5"
          />
          Descricao
        </label>

        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
          {!editing && (
            <Button
              size="icon"
              variant="ghost"
              className="h-6 w-6 text-slate-400 hover:text-blue-600"
              onClick={() => setEditing(true)}
            >
              <Pencil className="h-3 w-3" />
            </Button>
          )}
          <Button
            size="icon"
            variant="ghost"
            className="h-6 w-6 text-slate-400 hover:text-red-600"
            onClick={handleDelete}
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      </div>
    </div>
  )
}
