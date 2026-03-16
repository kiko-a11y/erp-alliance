import { useState, useMemo, useRef } from 'react'
import { useParams, useNavigate, Navigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import {
  ArrowLeft,
  ExternalLink,
  Search,
  Loader2,
  ChevronDown,
  ChevronRight,
  Plus,
  Check,
  X,
  RefreshCw,
} from 'lucide-react'
import {
  useMondayToken,
  useMondayBoard,
  useMondayUsers,
  useUpdateMondayColumn,
  useUpdateMondayItemName,
  useCreateMondayItem,
  useLoadMoreItems,
} from './useMonday'
import {
  parseStatusSettings,
  parseStatusValue,
  parsePersonValue,
  parseDateValue,
  parseTimelineValue,
  type MondayItem,
  type MondayColumn,
  type MondayColumnValue,
  type MondayUser,
} from './mondayApi'

// ============================================================
// Helpers
// ============================================================

function formatDateBR(dateStr: string | null): string {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-')
  return `${d}/${m}/${y}`
}

/** Colunas que não renderizamos (internas do Monday) */
const HIDDEN_COLUMN_TYPES = new Set(['subtasks', 'button', 'file', 'board_relation', 'mirror', 'doc'])

/** Limita colunas visíveis para não ficar muito largo */
const MAX_VISIBLE_COLUMNS = 8

// ============================================================
// Componentes de célula
// ============================================================

function StatusCell({
  cv,
  column,
  onUpdate,
}: {
  cv: MondayColumnValue
  column: MondayColumn
  onUpdate: (value: string, displayText?: string) => void
}) {
  const [open, setOpen] = useState(false)
  const statusVal = parseStatusValue(cv.value)
  const options = useMemo(() => parseStatusSettings(column.settings_str), [column.settings_str])

  // Encontra a opção atual
  const current = options.find((o) => o.index === statusVal?.index)
  const label = cv.text || current?.label || ''
  const color = current?.color || '#c4c4c4'

  return (
    <div className="relative">
      <button
        onClick={(e) => { e.stopPropagation(); setOpen(!open) }}
        className="inline-flex items-center rounded px-2.5 py-1 text-xs font-medium text-white truncate max-w-[160px]"
        style={{ backgroundColor: color }}
        title={label}
      >
        {label || '-'}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute z-40 top-full left-0 mt-1 bg-white rounded-lg shadow-lg border border-slate-200 py-1 min-w-[160px] max-h-60 overflow-auto">
            {options.map((opt) => (
              <button
                key={opt.index}
                className="flex items-center gap-2 w-full px-3 py-1.5 text-xs hover:bg-slate-50 text-left"
                onClick={(e) => {
                  e.stopPropagation()
                  onUpdate(JSON.stringify({ index: opt.index }), opt.label)
                  setOpen(false)
                }}
              >
                <span
                  className="h-3 w-3 rounded-sm shrink-0"
                  style={{ backgroundColor: opt.color }}
                />
                <span className="truncate">{opt.label}</span>
                {opt.index === statusVal?.index && (
                  <Check className="h-3 w-3 ml-auto text-indigo-600 shrink-0" />
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function PersonCell({
  cv,
  usersMap,
}: {
  cv: MondayColumnValue
  usersMap: Map<string, MondayUser>
}) {
  const personIds = parsePersonValue(cv.value)

  if (!personIds.length) return <span className="text-slate-400 text-xs">-</span>

  return (
    <div className="flex items-center gap-1 flex-wrap">
      {personIds.map((pid) => {
        const user = usersMap.get(pid)
        if (!user) return null
        return (
          <div key={pid} className="flex items-center gap-1" title={user.name}>
            {user.photo_thumb ? (
              <img
                src={user.photo_thumb}
                alt={user.name}
                className="h-5 w-5 rounded-full object-cover"
              />
            ) : (
              <div className="h-5 w-5 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center text-[9px] font-bold">
                {user.name.charAt(0)}
              </div>
            )}
            <span className="text-xs text-slate-600 truncate max-w-[80px]">{user.name.split(' ')[0]}</span>
          </div>
        )
      })}
    </div>
  )
}

function DateCell({ cv, onUpdate }: { cv: MondayColumnValue; onUpdate: (value: string) => void }) {
  const [editing, setEditing] = useState(false)
  const cancelled = useRef(false)
  const dateStr = parseDateValue(cv.value)

  if (editing) {
    return (
      <input
        type="date"
        autoFocus
        defaultValue={dateStr || ''}
        className="text-xs border border-indigo-300 rounded px-1.5 py-0.5 w-[130px] outline-none focus:ring-1 focus:ring-indigo-400"
        onBlur={(e) => {
          if (!cancelled.current) {
            const val = e.target.value
            if (val && val !== dateStr) {
              onUpdate(JSON.stringify({ date: val }))
            }
          }
          cancelled.current = false
          setEditing(false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
          if (e.key === 'Escape') {
            cancelled.current = true
            ;(e.target as HTMLInputElement).blur()
          }
        }}
      />
    )
  }

  return (
    <button
      className="text-xs text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 rounded px-1.5 py-0.5 -mx-1.5 transition-colors"
      onClick={() => setEditing(true)}
      title="Clique para editar"
    >
      {dateStr ? formatDateBR(dateStr) : <span className="text-slate-400">-</span>}
    </button>
  )
}

function TimelineCell({ cv }: { cv: MondayColumnValue }) {
  const tl = parseTimelineValue(cv.value)
  if (!tl) return <span className="text-slate-400 text-xs">-</span>
  return (
    <span className="text-xs text-slate-700">
      {formatDateBR(tl.from)} - {formatDateBR(tl.to)}
    </span>
  )
}

function EditableTextCell({ cv, onUpdate }: { cv: MondayColumnValue; onUpdate: (value: string) => void }) {
  const [editing, setEditing] = useState(false)
  const cancelled = useRef(false)
  const text = cv.text || ''

  if (editing) {
    return (
      <input
        type="text"
        autoFocus
        defaultValue={text}
        className="text-xs border border-indigo-300 rounded px-1.5 py-0.5 w-full max-w-[160px] outline-none focus:ring-1 focus:ring-indigo-400"
        onBlur={(e) => {
          if (!cancelled.current) {
            const val = e.target.value.trim()
            if (val !== text) {
              onUpdate(val)
            }
          }
          cancelled.current = false
          setEditing(false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
          if (e.key === 'Escape') {
            cancelled.current = true
            ;(e.target as HTMLInputElement).blur()
          }
        }}
      />
    )
  }

  return (
    <button
      className="text-xs text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 rounded px-1.5 py-0.5 -mx-1.5 truncate block max-w-[160px] text-left transition-colors"
      onClick={() => setEditing(true)}
      title={text || 'Clique para editar'}
    >
      {text || <span className="text-slate-400">-</span>}
    </button>
  )
}

function GenericCell({ cv }: { cv: MondayColumnValue }) {
  const text = cv.text || ''
  if (!text || text === '-') return <span className="text-slate-400 text-xs">-</span>
  return <span className="text-xs text-slate-700 truncate block max-w-[160px]" title={text}>{text}</span>
}

function CellRenderer({
  cv,
  column,
  usersMap,
  onUpdate,
}: {
  cv: MondayColumnValue
  column: MondayColumn
  usersMap: Map<string, MondayUser>
  onUpdate: (columnId: string, value: string, displayText?: string) => void
}) {
  switch (column.type) {
    case 'color': // status columns have type "color" in API
    case 'status':
      return <StatusCell cv={cv} column={column} onUpdate={(v, dt) => onUpdate(cv.id, v, dt)} />
    case 'multiple_person':
    case 'person':
      return <PersonCell cv={cv} usersMap={usersMap} />
    case 'date':
      return <DateCell cv={cv} onUpdate={(v) => onUpdate(cv.id, v)} />
    case 'timeline':
      return <TimelineCell cv={cv} />
    case 'text':
    case 'long_text':
    case 'numbers':
      return <EditableTextCell cv={cv} onUpdate={(v) => onUpdate(cv.id, v)} />
    default:
      return <GenericCell cv={cv} />
  }
}

// ============================================================
// Componente de grupo
// ============================================================

function GroupSection({
  groupId,
  groupTitle,
  groupColor,
  items,
  columns,
  usersMap,
  onUpdateColumn,
  onUpdateName,
  onCreateItem,
}: {
  groupId: string
  groupTitle: string
  groupColor: string
  items: MondayItem[]
  columns: MondayColumn[]
  usersMap: Map<string, MondayUser>
  onUpdateColumn: (itemId: string, columnId: string, value: string, displayText?: string) => void
  onUpdateName: (itemId: string, name: string) => void
  onCreateItem: (groupId: string, name: string) => void
}) {
  const [collapsed, setCollapsed] = useState(false)
  const [adicionando, setAdicionando] = useState(false)
  const [novoNome, setNovoNome] = useState('')

  function submitNovo() {
    const name = novoNome.trim()
    if (!name) return
    onCreateItem(groupId, name)
    setNovoNome('')
    setAdicionando(false)
  }

  return (
    <div className="mb-6">
      {/* Header do grupo */}
      <button
        className="flex items-center gap-2 mb-1 px-2 py-1.5 rounded hover:bg-slate-50 w-full text-left"
        onClick={() => setCollapsed(!collapsed)}
      >
        {collapsed ? (
          <ChevronRight className="h-4 w-4 text-slate-400" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-400" />
        )}
        <div className="h-4 w-1 rounded-full" style={{ backgroundColor: groupColor }} />
        <span className="font-semibold text-sm" style={{ color: groupColor }}>
          {groupTitle}
        </span>
        <span className="text-xs text-slate-400 ml-1">{items.length} itens</span>
      </button>

      {!collapsed && (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="py-2 px-3 text-xs font-medium text-slate-500 sticky left-0 bg-white min-w-[250px]">
                  Elemento
                </th>
                {columns.map((col) => (
                  <th key={col.id} className="py-2 px-3 text-xs font-medium text-slate-500 min-w-[120px] whitespace-nowrap">
                    {col.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  columns={columns}
                  usersMap={usersMap}
                  groupColor={groupColor}
                  onUpdateColumn={(colId, val, dt) => onUpdateColumn(item.id, colId, val, dt)}
                  onUpdateName={(name) => onUpdateName(item.id, name)}
                />
              ))}
            </tbody>
          </table>

          {/* Adicionar item */}
          {adicionando ? (
            <div className="flex items-center gap-2 px-3 py-2 border-t border-slate-100">
              <div className="h-4 w-1 rounded-full" style={{ backgroundColor: groupColor }} />
              <Input
                autoFocus
                placeholder="Nome do novo item..."
                value={novoNome}
                onChange={(e) => setNovoNome(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submitNovo()
                  if (e.key === 'Escape') { setAdicionando(false); setNovoNome('') }
                }}
                className="h-8 text-sm flex-1"
              />
              <Button size="sm" variant="ghost" onClick={submitNovo} disabled={!novoNome.trim()}>
                <Check className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { setAdicionando(false); setNovoNome('') }}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <button
              className="flex items-center gap-2 px-3 py-2 text-xs text-slate-400 hover:text-slate-600 w-full border-t border-slate-100"
              onClick={() => setAdicionando(true)}
            >
              <Plus className="h-3 w-3" />
              Adicionar elemento
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// ============================================================
// Linha de item
// ============================================================

function ItemRow({
  item,
  columns,
  usersMap,
  groupColor,
  onUpdateColumn,
  onUpdateName,
}: {
  item: MondayItem
  columns: MondayColumn[]
  usersMap: Map<string, MondayUser>
  groupColor: string
  onUpdateColumn: (columnId: string, value: string, displayText?: string) => void
  onUpdateName: (name: string) => void
}) {
  const [showSubitems, setShowSubitems] = useState(false)
  const [editingName, setEditingName] = useState(false)
  const nameCancelled = useRef(false)

  // Map column_values por id
  const cvMap = useMemo(() => {
    const m = new Map<string, MondayColumnValue>()
    item.column_values.forEach((cv) => m.set(cv.id, cv))
    return m
  }, [item.column_values])

  return (
    <>
      <tr className="border-b border-slate-100 hover:bg-slate-50/50 group">
        <td className="py-2 px-3 sticky left-0 bg-white group-hover:bg-slate-50/50">
          <div className="flex items-center gap-2">
            <div className="h-full w-0.5 rounded-full self-stretch" style={{ backgroundColor: groupColor }} />
            {item.subitems.length > 0 && (
              <button
                className="p-0.5 hover:bg-slate-200 rounded"
                onClick={() => setShowSubitems(!showSubitems)}
              >
                {showSubitems ? (
                  <ChevronDown className="h-3 w-3 text-slate-400" />
                ) : (
                  <ChevronRight className="h-3 w-3 text-slate-400" />
                )}
              </button>
            )}
            {editingName ? (
              <input
                type="text"
                autoFocus
                defaultValue={item.name}
                className="text-sm font-medium border border-indigo-300 rounded px-1.5 py-0.5 max-w-[220px] outline-none focus:ring-1 focus:ring-indigo-400"
                onBlur={(e) => {
                  if (!nameCancelled.current) {
                    const val = e.target.value.trim()
                    if (val && val !== item.name) onUpdateName(val)
                  }
                  nameCancelled.current = false
                  setEditingName(false)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                  if (e.key === 'Escape') {
                    nameCancelled.current = true
                    ;(e.target as HTMLInputElement).blur()
                  }
                }}
              />
            ) : (
              <button
                className="text-sm font-medium text-slate-800 truncate max-w-[220px] hover:bg-indigo-50 hover:text-indigo-700 rounded px-1.5 py-0.5 -mx-1.5 text-left transition-colors"
                onClick={() => setEditingName(true)}
                title={item.name}
              >
                {item.name}
              </button>
            )}
            {item.subitems.length > 0 && (
              <span className="text-[10px] text-slate-400 shrink-0">
                {item.subitems.length} sub
              </span>
            )}
          </div>
        </td>
        {columns.map((col) => {
          const cv = cvMap.get(col.id)
          if (!cv) return <td key={col.id} className="py-2 px-3"><span className="text-slate-400 text-xs">-</span></td>
          return (
            <td key={col.id} className="py-2 px-3">
              <CellRenderer cv={cv} column={col} usersMap={usersMap} onUpdate={onUpdateColumn} />
            </td>
          )
        })}
      </tr>

      {/* Subitens */}
      {showSubitems && item.subitems.map((sub) => (
        <tr key={sub.id} className="border-b border-slate-50 bg-slate-50/30">
          <td className="py-1.5 px-3 pl-12 sticky left-0 bg-slate-50/30">
            <span className="text-xs text-slate-600">{sub.name}</span>
          </td>
          {columns.map((col) => {
            const cv = sub.column_values.find((c) => c.id === col.id)
            if (!cv) return <td key={col.id} className="py-1.5 px-3"><span className="text-slate-300 text-xs">-</span></td>
            return (
              <td key={col.id} className="py-1.5 px-3">
                <GenericCell cv={cv} />
              </td>
            )
          })}
        </tr>
      ))}
    </>
  )
}

// ============================================================
// Página principal
// ============================================================

export default function MondayBoardPage() {
  const { boardId } = useParams<{ boardId: string }>()
  const navigate = useNavigate()
  const { token, accountSlug } = useMondayToken()

  const { data: board, isLoading, error, refetch } = useMondayBoard(token, boardId)
  const { data: users } = useMondayUsers(token)
  const updateColumn = useUpdateMondayColumn(token, boardId)
  const updateName = useUpdateMondayItemName(token, boardId)
  const createItemMut = useCreateMondayItem(token, boardId)
  const loadMore = useLoadMoreItems(token, boardId)

  const [busca, setBusca] = useState('')
  const [grupoAtivo, setGrupoAtivo] = useState<string | null>(null) // null = todos

  // Map de usuários por ID
  const usersMap = useMemo(() => {
    const m = new Map<string, MondayUser>()
    users?.forEach((u) => m.set(u.id, u))
    return m
  }, [users])

  // Colunas visíveis (filtra tipos internos, limita quantidade)
  const visibleColumns = useMemo(() => {
    if (!board) return []
    return board.columns
      .filter((c) => !HIDDEN_COLUMN_TYPES.has(c.type))
      .slice(0, MAX_VISIBLE_COLUMNS)
  }, [board])

  // Itens filtrados
  const filteredItems = useMemo(() => {
    if (!board) return []
    let items = board.items
    if (grupoAtivo) {
      items = items.filter((i) => i.group.id === grupoAtivo)
    }
    if (busca) {
      const lower = busca.toLowerCase()
      items = items.filter((i) =>
        i.name.toLowerCase().includes(lower) ||
        i.column_values.some((cv) => cv.text?.toLowerCase().includes(lower)),
      )
    }
    return items
  }, [board, grupoAtivo, busca])

  // Agrupar itens por grupo
  const itemsByGroup = useMemo(() => {
    const map = new Map<string, MondayItem[]>()
    filteredItems.forEach((item) => {
      const gid = item.group.id
      if (!map.has(gid)) map.set(gid, [])
      map.get(gid)!.push(item)
    })
    return map
  }, [filteredItems])

  // Grupos ordenados (mantém ordem da API)
  const orderedGroups = useMemo(() => {
    if (!board) return []
    if (grupoAtivo) return board.groups.filter((g) => g.id === grupoAtivo)
    return board.groups.filter((g) => itemsByGroup.has(g.id))
  }, [board, grupoAtivo, itemsByGroup])

  if (!token) {
    return <Navigate to="/monday" replace />
  }

  // ---------- Loading ----------
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
        <span className="ml-3 text-slate-500">Carregando board...</span>
      </div>
    )
  }

  // ---------- Erro ----------
  if (error || !board) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => navigate('/monday')}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Voltar
        </Button>
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-sm text-red-600">
              {(error as Error)?.message || 'Board nao encontrado'}
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const mondayUrl = accountSlug
    ? `https://${accountSlug}.monday.com/boards/${boardId}`
    : `https://monday.com/boards/${boardId}`

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/monday')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold text-slate-800">{board.name}</h1>
            <p className="text-xs text-slate-500">
              {board.items.length} itens em {board.groups.length} grupos
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
          >
            <RefreshCw className="h-4 w-4 mr-1" />
            Atualizar
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open(mondayUrl, '_blank')}
          >
            <ExternalLink className="h-4 w-4 mr-1" />
            Abrir no Monday
          </Button>
        </div>
      </div>

      {/* Filtros: tabs de grupo + busca */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-1 flex-wrap">
          <button
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              !grupoAtivo ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
            onClick={() => setGrupoAtivo(null)}
          >
            Todos
          </button>
          {board.groups.map((g) => (
            <button
              key={g.id}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                grupoAtivo === g.id ? 'text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
              style={grupoAtivo === g.id ? { backgroundColor: g.color } : undefined}
              onClick={() => setGrupoAtivo(grupoAtivo === g.id ? null : g.id)}
            >
              {g.title}
            </button>
          ))}
        </div>
        <div className="relative ml-auto">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <Input
            placeholder="Buscar..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-8 h-8 text-sm w-48"
          />
        </div>
      </div>

      {/* Tabela por grupo */}
      <Card>
        <CardContent className="pt-4 pb-2">
          {orderedGroups.map((group) => (
            <GroupSection
              key={group.id}
              groupId={group.id}
              groupTitle={group.title}
              groupColor={group.color}
              items={itemsByGroup.get(group.id) || []}
              columns={visibleColumns}
              usersMap={usersMap}
              onUpdateColumn={(itemId, colId, val, dt) =>
                updateColumn.mutate({ itemId, columnId: colId, value: val, displayText: dt })
              }
              onUpdateName={(itemId, name) =>
                updateName.mutate({ itemId, name })
              }
              onCreateItem={(gid, name) =>
                createItemMut.mutate({ groupId: gid, itemName: name })
              }
            />
          ))}

          {filteredItems.length === 0 && (
            <div className="py-8 text-center text-sm text-slate-500">
              {busca ? `Nenhum item encontrado para "${busca}"` : 'Nenhum item neste board'}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Carregar mais */}
      {board.cursor && (
        <div className="text-center pb-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadMore.mutate(board.cursor!)}
            disabled={loadMore.isPending}
          >
            {loadMore.isPending ? (
              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
            ) : (
              <Plus className="h-4 w-4 mr-1" />
            )}
            Carregar mais itens
          </Button>
        </div>
      )}
    </div>
  )
}
