import { useState, useMemo, useCallback, useRef, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2, FileSpreadsheet, Download, Upload, RotateCcw, X, Trash2, RefreshCw, Share2, Copy, Check, Link2, ClipboardPaste, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { supabase } from '@/lib/supabase'
import { formatBRL, formatBRLCompact, formatDate } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import type { ProjetoItemOrcamento, ProjetoData, StatusProjeto } from '@/types'

import { useProjeto, useProjetoGrupos, useUsers, useProjetoDatas } from './useProjetos'
import {
  useItensOrcamento,
  useCreateItemOrcamento,
  useUpdateItemOrcamento,
  useDeleteItemOrcamento,
  useOrcamentoPagos,
  calcTotal,
  GRUPO_COLORS,
  type PagosMap,
  useProjetoVersoes,
  useCreateVersao,
  useUpdateVersao,
} from './useOrcamento'
import {
  getColumnsForBU,
  buildColumnMap,
  GROUP_LABELS,
  GROUP_HEADER_BG,
  GROUP_HEADER_TEXT,
  GROUP_FOOTER_BG,
  GROUP_BORDER,
  computeGroupSpans,
  isLastInGroup,
  loadColumnOrder,
  saveColumnOrder,
  loadColWidths,
  saveColWidths,
} from './orcamentoColumns'
import { calcNsco, isNscoBu } from './nscoCalc'
import GrupoSection from './components/GrupoSection'
import ProgramarPagamentoDialog from './components/ProgramarPagamentoDialog'
import HistoricoOrcamento from './components/HistoricoOrcamento'
import { useProjetosLeiSelect } from '@/modules/lei-incentivo/useLeiIncentivo'

// ---------- Status config ----------

const STATUS_LABELS: Record<StatusProjeto, string> = {
  em_orcamento: 'Em Orcamento',
  aprovado: 'Aprovado',
  em_execucao: 'Em Execucao',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
}

const STATUS_VARIANT: Record<
  StatusProjeto,
  'warning' | 'secondary' | 'default' | 'success' | 'destructive'
> = {
  em_orcamento: 'warning',
  aprovado: 'secondary',
  em_execucao: 'default',
  finalizado: 'success',
  cancelado: 'destructive',
}

// ---------- Excel helpers ----------

export async function exportToExcel(
  projetoNome: string,
  grupos: Array<{ id: string; numero: number; nome: string }>,
  itens: ProjetoItemOrcamento[],
  pagosMap: PagosMap,
  multiplasDatas: boolean,
  dataInicio: string | undefined,
  projetoDatas: ProjetoData[]
) {
  const XLSX = await import('xlsx')

  const rows: Record<string, string | number>[] = []

  for (const grupo of grupos) {
    const grupoItens = itens.filter((i) => i.grupo_id === grupo.id)
    for (const item of grupoItens) {
      const totalOrcado = calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado)
      const totalRealizado = calcTotal(
        item.qtd_realizado,
        item.dias_realizado,
        item.valor_unitario_realizado
      )
      const totalPago = pagosMap.get(item.id) ?? 0

      const dataDisplay = multiplasDatas
        ? item.projeto_data_id
          ? formatDate(projetoDatas.find((d) => d.id === item.projeto_data_id)?.data ?? '')
          : 'Custo Fixo'
        : formatDate(dataInicio ?? '')

      rows.push({
        Grupo: `${grupo.numero} - ${grupo.nome}`,
        Subgrupo: item.projeto_subgrupos?.nome || '',
        Data: dataDisplay,
        Responsavel: item.responsavel?.nome || '',
        Fornecedor: item.fornecedores?.razao_social || '',
        Descricao: item.descricao || '',
        'Orc.Qtd': Number(item.qtd_orcado),
        'Orc.Dias': Number(item.dias_orcado),
        'Orc.V.Unit': item.valor_unitario_orcado / 100,
        'Orc.Total': totalOrcado / 100,
        'Real.Qtd': Number(item.qtd_realizado),
        'Real.Dias': Number(item.dias_realizado),
        'Real.V.Unit': item.valor_unitario_realizado / 100,
        'Real.Total': totalRealizado / 100,
        'Total Pago': totalPago / 100,
        'Falta Pagar': Math.max(totalRealizado - totalPago, 0) / 100,
        'Lei Incentivo': item.valor_lei_incentivo / 100,
        Observacao: item.observacao || '',
        Status:
          item.status_item === 'fechado'
            ? 'Fechado'
            : item.status_item === 'cancelado'
              ? 'Cancelado'
              : 'Orcando',
      })
    }
  }

  const ws = XLSX.utils.json_to_sheet(rows)

  ws['!cols'] = [
    { wch: 25 },
    { wch: 18 },
    { wch: 12 },
    { wch: 15 },
    { wch: 25 },
    { wch: 20 },
    { wch: 8 },
    { wch: 8 },
    { wch: 12 },
    { wch: 14 },
    { wch: 8 },
    { wch: 8 },
    { wch: 12 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 25 },
    { wch: 10 },
  ]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Orcamento')
  XLSX.writeFile(wb, `Orcamento_${projetoNome.replace(/\s/g, '_')}.xlsx`)
}

/** Normaliza string para comparacao (lowercase, sem acentos, sem espacos extras) */
function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

interface ImportResult {
  imported: number
  skipped: number
  gruposNaoEncontrados: string[]
  subgruposNaoEncontrados: string[]
  totalLinhas: number
}

async function importFromExcel(
  file: File,
  grupos: Array<{
    id: string
    numero: number
    nome: string
    subgrupos?: Array<{ id: string; nome: string }>
  }>,
  projetoId: string,
  userId: string,
  projetoDatas: ProjetoData[]
): Promise<ImportResult> {
  const XLSX = await import('xlsx')
  const { supabase } = await import('@/lib/supabase')

  const buffer = await file.arrayBuffer()
  const wb = XLSX.read(buffer, { type: 'array' })
  const ws = wb.Sheets[wb.SheetNames[0]]
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws)

  // Montar array de inserts
  const inserts: Record<string, unknown>[] = []
  let skipped = 0
  const gruposNaoEncontrados = new Set<string>()
  const subgruposNaoEncontrados = new Set<string>()

  // Debug: mostrar grupos disponiveis no projeto
  console.log('[Import] Grupos no projeto:', grupos.map(g => `${g.numero} - ${g.nome}`))
  console.log('[Import] Total linhas na planilha:', rows.length)

  for (const row of rows) {
    const grupoStr = String(row['Grupo'] || '')

    // 1) Matching por numero: parseInt("1 - Artistico") = 1
    const grupoNumero = parseInt(grupoStr)
    let grupo = !isNaN(grupoNumero)
      ? grupos.find((g) => g.numero === grupoNumero)
      : undefined

    // 2) Fallback: matching por nome exato (case-insensitive, sem acentos)
    if (!grupo) {
      const grupoNomeNorm = normalize(grupoStr.replace(/^\d+\s*-\s*/, ''))
      grupo = grupos.find((g) => normalize(g.nome) === grupoNomeNorm)
    }

    // 3) Fallback: matching parcial (contem o nome)
    if (!grupo) {
      const grupoNomeNorm = normalize(grupoStr.replace(/^\d+\s*-\s*/, ''))
      grupo = grupos.find((g) =>
        normalize(g.nome).includes(grupoNomeNorm) || grupoNomeNorm.includes(normalize(g.nome))
      )
    }

    if (!grupo) {
      gruposNaoEncontrados.add(grupoStr)
      skipped++
      continue
    }

    // Matching de subgrupo
    const subgrupoNome = String(row['Subgrupo'] || '').trim()
    const subgrupoNorm = normalize(subgrupoNome)

    // 1) Match exato normalizado
    let subgrupo = grupo.subgrupos?.find((s) => normalize(s.nome) === subgrupoNorm)

    // 2) Fallback: match parcial (contem)
    if (!subgrupo && subgrupoNorm) {
      subgrupo = grupo.subgrupos?.find((s) =>
        normalize(s.nome).includes(subgrupoNorm) || subgrupoNorm.includes(normalize(s.nome))
      )
    }

    // 3) Fallback: usar primeiro subgrupo do grupo (nao perder a linha)
    if (!subgrupo) {
      subgrupo = grupo.subgrupos?.[0]
      if (subgrupo && subgrupoNome) {
        subgruposNaoEncontrados.add(`${grupoStr} > ${subgrupoNome} (usou "${subgrupo.nome}")`)
      }
    }

    if (!subgrupo) {
      subgruposNaoEncontrados.add(`${grupoStr} > ${subgrupoNome} (sem subgrupos)`)
      skipped++
      continue
    }

    // Resolver data do evento
    let projeto_data_id: string | null = null
    const dataStr = String(row['Data'] || '').trim()
    if (dataStr && normalize(dataStr) !== 'custo fixo') {
      const found = projetoDatas.find((d) => formatDate(d.data) === dataStr)
      if (found) projeto_data_id = found.id
    }

    inserts.push({
      projeto_id: projetoId,
      grupo_id: grupo.id,
      subgrupo_id: subgrupo.id,
      projeto_data_id,
      descricao: String(row['Descricao'] || ''),
      qtd_orcado: Number(row['Orc.Qtd']) || 0,
      dias_orcado: Number(row['Orc.Dias']) || 0,
      valor_unitario_orcado: Math.round((Number(row['Orc.V.Unit']) || 0) * 100),
      qtd_realizado: Number(row['Real.Qtd']) || 0,
      dias_realizado: Number(row['Real.Dias']) || 0,
      valor_unitario_realizado: Math.round((Number(row['Real.V.Unit']) || 0) * 100),
      valor_lei_incentivo: Math.round((Number(row['Lei Incentivo']) || 0) * 100),
      observacao: String(row['Observacao'] || ''),
      created_by: userId,
    })
  }

  console.log('[Import] Itens para inserir:', inserts.length)
  console.log('[Import] Pulados:', skipped)
  if (gruposNaoEncontrados.size > 0) {
    console.log('[Import] Grupos nao encontrados:', [...gruposNaoEncontrados])
  }
  if (subgruposNaoEncontrados.size > 0) {
    console.log('[Import] Subgrupos nao encontrados:', [...subgruposNaoEncontrados])
  }

  // Batch insert — uma unica chamada ao Supabase
  if (inserts.length > 0) {
    const { error } = await (supabase as any)
      .from('projeto_itens_orcamento')
      .insert(inserts)

    if (error) throw new Error(`Erro ao importar: ${error.message}`)
  }

  return {
    imported: inserts.length,
    skipped,
    gruposNaoEncontrados: [...gruposNaoEncontrados],
    subgruposNaoEncontrados: [...subgruposNaoEncontrados],
    totalLinhas: rows.length,
  }
}

// ---------- Component ----------

export default function OrcamentoPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const queryClient = useQueryClient()

  const { data: projeto, isLoading: loadingProjeto } = useProjeto(id)
  const { data: grupos, isLoading: loadingGrupos } = useProjetoGrupos(id)
  const { data: itens, isLoading: loadingItens } = useItensOrcamento(id)
  const { data: users } = useUsers()
  const { data: projetoDatas } = useProjetoDatas(id)
  const { data: pagosMap } = useOrcamentoPagos(id, itens)
  const { data: projetosLeiData } = useProjetosLeiSelect(id)
  const { data: versoes } = useProjetoVersoes(id)
  const createVersao = useCreateVersao()
  const updateVersao = useUpdateVersao()

  const createItem = useCreateItemOrcamento()
  const updateItem = useUpdateItemOrcamento()
  const deleteItem = useDeleteItemOrcamento()

  // Versão ativa: null = consolidado (ou sem versões), uuid = versão específica
  const [versaoAtiva, setVersaoAtiva] = useState<string | null>(null)
  const temVersoes = (versoes ?? []).length > 0
  const versaoAtual = versoes?.find((v) => v.id === versaoAtiva)
  const isConsolidado = temVersoes && versaoAtiva === null
  const isVersaoAprovada = versaoAtual?.status === 'aprovada'

  const [pagamentoItems, setPagamentoItems] = useState<ProjetoItemOrcamento[]>([])
  const [pagamentoOpen, setPagamentoOpen] = useState(false)
  const [confirmDialog, setConfirmDialog] = useState<{
    itemId: string
    field: string
    value: string | number
    message: string
  } | null>(null)
  const [importing, setImporting] = useState(false)
  const [importFile, setImportFile] = useState<File | null>(null)
  const [importConfirmOpen, setImportConfirmOpen] = useState(false)

  // Compartilhamento
  const [shareDialogOpen, setShareDialogOpen] = useState(false)
  const [shareLink, setShareLink] = useState<string | null>(null)
  const [shareLoading, setShareLoading] = useState(false)
  const [copied, setCopied] = useState(false)

  // Paste do Google Sheets
  const [pasteDialogOpen, setPasteDialogOpen] = useState(false)
  const [pasteItems, setPasteItems] = useState<string[]>([])
  const [pasteGrupoId, setPasteGrupoId] = useState<string>('')
  const [pastingItems, setPastingItems] = useState(false)

  // Selecao multipla
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkStatusOpen, setBulkStatusOpen] = useState(false)
  const [bulkDeleting, setBulkDeleting] = useState(false)

  // Colunas dinamicas por BU
  const tipoBu = projeto?.business_units?.tipo_bu
  const isNsco = isNscoBu(tipoBu)

  const activeColumns = useMemo(() => getColumnsForBU(tipoBu), [tipoBu])
  const colMap = useMemo(() => buildColumnMap(activeColumns), [activeColumns])

  // Column order + widths (persisted por tipo BU)
  const [columnOrder, setColumnOrder] = useState<string[]>(() => loadColumnOrder(activeColumns, tipoBu))
  const [colWidths, setColWidths] = useState<Record<string, number>>(() => loadColWidths(tipoBu))

  // Sincronizar columnOrder quando tipoBu muda (ex: undefined → 'nsco' após carregar projeto)
  useEffect(() => {
    const newOrder = loadColumnOrder(activeColumns, tipoBu)
    setColumnOrder(newOrder)
    setColWidths(loadColWidths(tipoBu))
  }, [tipoBu, activeColumns])

  // Paste handler: intercepta Ctrl+V / Cmd+V para colar itens do Google Sheets
  useEffect(() => {
    function handlePaste(e: ClipboardEvent) {
      // Ignorar se estiver editando um input/textarea
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return

      const text = e.clipboardData?.getData('text/plain')
      if (!text) return

      // Separar por linhas e filtrar vazias
      const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
      if (lines.length < 2) return // Precisa de pelo menos 2 linhas para ser "multiplas"

      // Extrair apenas o primeiro campo de cada linha (coluna de descricao)
      const items = lines.map((line) => {
        const cols = line.split('\t')
        return cols[0].trim()
      }).filter(Boolean)

      if (items.length < 2) return

      e.preventDefault()
      setPasteItems(items)
      setPasteGrupoId(grupos?.[0]?.id ?? '')
      setPasteDialogOpen(true)
    }

    document.addEventListener('paste', handlePaste)
    return () => document.removeEventListener('paste', handlePaste)
  }, [grupos])

  async function executePaste() {
    if (!id || !user || !pasteGrupoId || pasteItems.length === 0) return
    setPastingItems(true)
    try {
      const grupo = grupos?.find((g: any) => g.id === pasteGrupoId)
      const firstSubgrupo = grupo?.subgrupos?.[0]
      if (!firstSubgrupo) {
        alert('Grupo selecionado nao possui subgrupos.')
        return
      }

      const inserts = pasteItems.map((descricao, idx) => ({
        projeto_id: id,
        grupo_id: pasteGrupoId,
        subgrupo_id: firstSubgrupo.id,
        descricao,
        ordem: idx,
        created_by: user.id,
      }))

      const { error } = await (supabase as any)
        .from('projeto_itens_orcamento')
        .insert(inserts)

      if (error) throw new Error(error.message)

      queryClient.invalidateQueries({ queryKey: ['projeto-itens-orcamento', id] })
      queryClient.invalidateQueries({ queryKey: ['projeto-grupos', id] })

      setPasteDialogOpen(false)
      setPasteItems([])
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido'
      alert(`Erro ao colar itens: ${msg}`)
    } finally {
      setPastingItems(false)
    }
  }

  // Drag state
  const [dragCol, setDragCol] = useState<string | null>(null)
  const [dragOverCol, setDragOverCol] = useState<string | null>(null)
  const dragImageRef = useRef<HTMLDivElement>(null)

  const isConvidado = user?.role === 'convidado'
  const canEditOrcado = user?.role === 'gerente' || user?.role === 'diretoria'

  const projetosLeiOptions = useMemo(
    () => (projetosLeiData ?? []).map((pl) => ({ value: pl.id, label: pl.nome })),
    [projetosLeiData]
  )

  const responsavelOptions = useMemo(
    () => (users ?? []).map((u) => ({ value: u.id, label: u.nome })),
    [users]
  )

  // Filtrar itens pela versão ativa
  const itensFiltrados = useMemo(() => {
    if (!itens) return []
    if (!temVersoes) return itens // sem versões = mostra tudo
    if (versaoAtiva === null) return itens // consolidado = mostra tudo
    // Versão específica: itens dessa versão + itens sem versão (legados)
    return itens.filter((item) => item.versao_id === versaoAtiva || (!item.versao_id && versoes?.[0]?.id === versaoAtiva))
  }, [itens, temVersoes, versaoAtiva, versoes])

  const itensByGrupo = useMemo(() => {
    const map = new Map<string, ProjetoItemOrcamento[]>()
    for (const item of itensFiltrados) {
      const list = map.get(item.grupo_id) ?? []
      list.push(item)
      map.set(item.grupo_id, list)
    }
    return map
  }, [itensFiltrados])

  const safePagosMap: PagosMap = pagosMap ?? new Map()

  // ---------- Column resize ----------

  const handleMouseDown = useCallback(
    (colKey: string, startWidth: number) => (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      const startX = e.clientX
      function onMove(ev: MouseEvent) {
        const diff = ev.clientX - startX
        setColWidths((prev) => {
          const next = { ...prev, [colKey]: Math.max(40, startWidth + diff) }
          saveColWidths(next, tipoBu)
          return next
        })
      }
      function onUp() {
        document.removeEventListener('mousemove', onMove)
        document.removeEventListener('mouseup', onUp)
      }
      document.addEventListener('mousemove', onMove)
      document.addEventListener('mouseup', onUp)
    },
    []
  )

  // ---------- Column drag-and-drop ----------

  function handleDragStart(e: React.DragEvent, colId: string) {
    setDragCol(colId)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', colId)
    // Custom drag image
    if (dragImageRef.current) {
      dragImageRef.current.textContent = colMap.get(colId)?.label || colId
      e.dataTransfer.setDragImage(dragImageRef.current, 0, 0)
    }
  }

  function handleDragOver(e: React.DragEvent, colId: string) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (colId !== dragCol) setDragOverCol(colId)
  }

  function handleDrop(colId: string) {
    if (!dragCol || dragCol === colId) {
      setDragCol(null)
      setDragOverCol(null)
      return
    }
    const newOrder = [...columnOrder]
    const fromIdx = newOrder.indexOf(dragCol)
    const toIdx = newOrder.indexOf(colId)
    newOrder.splice(fromIdx, 1)
    newOrder.splice(toIdx, 0, dragCol)
    setColumnOrder(newOrder)
    saveColumnOrder(newOrder, tipoBu)
    setDragCol(null)
    setDragOverCol(null)
  }

  function handleDragEnd() {
    setDragCol(null)
    setDragOverCol(null)
  }

  function handleResetColumns() {
    const defaultOrder = activeColumns.map((c) => c.id)
    setColumnOrder([...defaultOrder])
    setColWidths({})
    saveColumnOrder(defaultOrder, tipoBu)
    saveColWidths({}, tipoBu)
  }

  // ---------- Handlers (refs para callbacks estaveis) ----------

  const itensRef = useRef(itens)
  itensRef.current = itens
  const gruposRef = useRef(grupos)
  gruposRef.current = grupos

  const handleUpdateItem = useCallback(
    (itemId: string, field: string, value: string | number) => {
      if (!id) return

      // projeto_data_id: '' means null (Custo Fixo)
      if (field === 'projeto_data_id') {
        updateItem.mutate({
          id: itemId,
          projetoId: id,
          projeto_data_id: value === '' ? null : (value as string),
        })
        return
      }

      const currentItens = itensRef.current
      const currentGrupos = gruposRef.current

      const item = currentItens?.find((i) => i.id === itemId)

      // Validacao: realizado do grupo nao pode ultrapassar orcado do grupo
      if (
        item &&
        ['qtd_realizado', 'dias_realizado', 'valor_unitario_realizado'].includes(field)
      ) {
        const grupo = currentGrupos?.find((g) => g.id === item.grupo_id)
        const grupoItens = currentItens?.filter((i) => i.grupo_id === item.grupo_id) ?? []

        // Soma do orcado do grupo (limite)
        const totalOrcadoGrupo = grupoItens.reduce(
          (sum, i) => sum + calcTotal(i.qtd_orcado, i.dias_orcado, i.valor_unitario_orcado),
          0
        )

        // Soma do realizado do grupo com a alteracao
        const updated = { ...item, [field]: value }
        const novoTotalRealizadoGrupo = grupoItens.reduce((sum, i) => {
          if (i.id === itemId) {
            return sum + calcTotal(
              Number(updated.qtd_realizado),
              Number(updated.dias_realizado),
              Number(updated.valor_unitario_realizado)
            )
          }
          return sum + calcTotal(i.qtd_realizado, i.dias_realizado, i.valor_unitario_realizado)
        }, 0)

        if (novoTotalRealizadoGrupo > totalOrcadoGrupo && totalOrcadoGrupo > 0) {
          if (!canEditOrcado) {
            setConfirmDialog({
              itemId: '',
              field: '',
              value: '',
              message: `O total realizado do grupo "${grupo?.nome}" (${formatBRL(novoTotalRealizadoGrupo)}) excederia o orcado (${formatBRL(totalOrcadoGrupo)}). Somente gerente ou diretoria podem ultrapassar esse limite.`,
            })
            return
          }
          setConfirmDialog({
            itemId,
            field,
            value,
            message: `O total realizado do grupo "${grupo?.nome}" (${formatBRL(novoTotalRealizadoGrupo)}) excederia o orcado (${formatBRL(totalOrcadoGrupo)}). Deseja continuar?`,
          })
          return
        }
      }

      updateItem.mutate({ id: itemId, projetoId: id, [field]: value })
    },
    [id, canEditOrcado, updateItem]
  )

  const handleConfirmUpdate = useCallback(() => {
    if (confirmDialog && confirmDialog.itemId && id) {
      updateItem.mutate({
        id: confirmDialog.itemId,
        projetoId: id,
        [confirmDialog.field]: confirmDialog.value,
      })
    }
    setConfirmDialog(null)
  }, [confirmDialog, id, updateItem])

  const handleDeleteItem = useCallback(
    (itemId: string) => {
      if (!id) return
      deleteItem.mutate({ id: itemId, projetoId: id })
    },
    [id, deleteItem]
  )

  const handleAddItem = useCallback(
    async (grupoId: string) => {
      if (!id || !user) return
      const currentGrupos = gruposRef.current
      const grupo = currentGrupos?.find((g: any) => g.id === grupoId)
      let subgrupoId: string | undefined = grupo?.subgrupos?.[0]?.id

      // Se não tem subgrupo, criar um padrão "Geral"
      if (!subgrupoId) {
        try {
          const { supabase } = await import('@/lib/supabase')
          const { data: newSub, error } = await (supabase as any)
            .from('projeto_subgrupos')
            .insert({ grupo_id: grupoId, nome: 'Geral' })
            .select('id')
            .single()
          if (error || !newSub) {
            console.error('Erro ao criar subgrupo:', error)
            return
          }
          subgrupoId = newSub.id
        } catch (err) {
          console.error('Erro ao criar subgrupo:', err)
          return
        }
      }

      if (!subgrupoId) return
      createItem.mutate({
        projeto_id: id,
        grupo_id: grupoId,
        subgrupo_id: subgrupoId,
        versao_id: versaoAtiva || undefined,
        created_by: user.id,
      })
    },
    [id, user, createItem, versaoAtiva]
  )

  const handleProgramarPagamento = useCallback((item: ProjetoItemOrcamento) => {
    if (projeto?.fechamento_financeiro) {
      alert('Este projeto possui fechamento financeiro concluido. Nao e possivel programar novos pagamentos.')
      return
    }
    setPagamentoItems([item])
    setPagamentoOpen(true)
  }, [projeto?.fechamento_financeiro])

  const handleBulkProgramarPagamento = useCallback(() => {
    if (projeto?.fechamento_financeiro) {
      alert('Este projeto possui fechamento financeiro concluido. Nao e possivel programar novos pagamentos.')
      return
    }
    if (!itens || selectedIds.size === 0) return

    const selected = itens.filter(i => selectedIds.has(i.id))

    // Validate all have same fornecedor_id
    const fornecedorIds = new Set(selected.map(i => i.fornecedor_id).filter(Boolean))
    if (fornecedorIds.size > 1) {
      alert('Para pagamento em lote, todos os itens devem ter o mesmo fornecedor.')
      return
    }
    if (fornecedorIds.size === 0) {
      alert('Nenhum dos itens selecionados possui fornecedor vinculado.')
      return
    }

    // Validate all have realizado > 0
    const todosComRealizado = selected.every(i =>
      calcTotal(i.qtd_realizado, i.dias_realizado, i.valor_unitario_realizado) > 0
    )
    if (!todosComRealizado) {
      alert('Todos os itens selecionados devem ter valor realizado maior que zero.')
      return
    }

    setPagamentoItems(selected)
    setPagamentoOpen(true)
  }, [projeto?.fechamento_financeiro, itens, selectedIds])

  // ---------- Drag and drop para reordenar ----------

  const dragItemRef = useRef<string | null>(null)

  const handleRowDragStart = useCallback((itemId: string) => {
    dragItemRef.current = itemId
  }, [])

  const handleRowDragOver = useCallback((e: React.DragEvent, _targetId: string) => {
    e.preventDefault()
  }, [])

  const handleRowDrop = useCallback(async (targetId: string) => {
    const dragId = dragItemRef.current
    dragItemRef.current = null

    if (!dragId || !targetId || dragId === targetId || !itens) return

    const dragItem = itens.find((i) => i.id === dragId)
    const dropItem = itens.find((i) => i.id === targetId)
    if (!dragItem || !dropItem || dragItem.grupo_id !== dropItem.grupo_id) return

    // Pegar itens do grupo ordenados
    const grupoItems = itens
      .filter((i) => i.grupo_id === dragItem.grupo_id && !i.is_template_row)
      .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))

    const fromIdx = grupoItems.findIndex((i) => i.id === dragId)
    const toIdx = grupoItems.findIndex((i) => i.id === targetId)
    if (fromIdx < 0 || toIdx < 0) return

    // Reordenar: remove da posição original e insere na nova
    const reordered = [...grupoItems]
    const [moved] = reordered.splice(fromIdx, 1)
    reordered.splice(toIdx, 0, moved)

    // Salvar novas ordens no banco
    try {
      const db = supabase as any
      for (let i = 0; i < reordered.length; i++) {
        if (reordered[i].ordem !== i) {
          await db
            .from('projeto_itens_orcamento')
            .update({ ordem: i })
            .eq('id', reordered[i].id)
        }
      }
    } catch {
      // silencioso
    }
    queryClient.invalidateQueries({ queryKey: ['projeto-itens-orcamento', id] })
  }, [itens, id, queryClient])

  // ---------- Selecao multipla ----------

  const toggleSelectItem = useCallback((itemId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(itemId)) next.delete(itemId)
      else next.add(itemId)
      return next
    })
  }, [])

  const toggleSelectAll = useCallback(() => {
    const allIds = (itens ?? []).map((i) => i.id)
    setSelectedIds((prev) => {
      if (prev.size === allIds.length) return new Set()
      return new Set(allIds)
    })
  }, [itens])

  const toggleSelectGrupo = useCallback(
    (grupoId: string) => {
      const grupoItems = (itens ?? []).filter((i) => i.grupo_id === grupoId)
      setSelectedIds((prev) => {
        const next = new Set(prev)
        const allSelected = grupoItems.every((i) => next.has(i.id))
        if (allSelected) {
          grupoItems.forEach((i) => next.delete(i.id))
        } else {
          grupoItems.forEach((i) => next.add(i.id))
        }
        return next
      })
    },
    [itens]
  )

  const clearSelection = useCallback(() => setSelectedIds(new Set()), [])

  async function handleBulkStatus(status: string) {
    if (!id || selectedIds.size === 0) return
    setBulkStatusOpen(false)
    const ids = [...selectedIds]
    const { supabase } = await import('@/lib/supabase')
    const { error } = await (supabase as any)
      .from('projeto_itens_orcamento')
      .update({ status_item: status })
      .in('id', ids)

    if (error) {
      console.error('Erro ao atualizar status:', error)
      return
    }
    queryClient.invalidateQueries({ queryKey: ['projeto-itens-orcamento', id] })
    clearSelection()
  }

  async function handleBulkDelete() {
    if (!id || selectedIds.size === 0) return
    const confirm = window.confirm(
      `Tem certeza que deseja excluir ${selectedIds.size} ${selectedIds.size === 1 ? 'item' : 'itens'}?`
    )
    if (!confirm) return

    setBulkDeleting(true)
    const ids = [...selectedIds]
    const { supabase } = await import('@/lib/supabase')
    const { error } = await (supabase as any)
      .from('projeto_itens_orcamento')
      .delete()
      .in('id', ids)

    if (error) {
      console.error('Erro ao excluir itens:', error)
      setBulkDeleting(false)
      return
    }
    queryClient.invalidateQueries({ queryKey: ['projeto-itens-orcamento', id] })
    queryClient.invalidateQueries({ queryKey: ['projeto-grupos', id] })
    clearSelection()
    setBulkDeleting(false)
  }

  function handleExport() {
    if (!projeto || !grupos || !itens) return
    import('./exportExcelStyled').then(({ exportStyledExcel }) => {
      exportStyledExcel({
        projeto,
        grupos,
        itens,
        pagosMap: safePagosMap,
        multiplasDatas: projeto.multiplas_datas,
        dataInicio: projeto.data_inicio,
        projetoDatas: projetoDatas ?? [],
      })
    })
  }

  async function handleShareLink() {
    if (!id || !user) return
    setShareDialogOpen(true)
    setShareLoading(true)
    setCopied(false)
    try {
      const { supabase } = await import('@/lib/supabase')
      const db = supabase as any

      // Verificar se já existe um token ativo para este projeto
      const { data: existing } = await db
        .from('projeto_share_tokens')
        .select('token')
        .eq('projeto_id', id)
        .eq('ativo', true)
        .maybeSingle()

      let tokenValue: string
      if (existing?.token) {
        tokenValue = existing.token
      } else {
        // Criar novo token
        const { data: newToken, error } = await db
          .from('projeto_share_tokens')
          .insert({ projeto_id: id, criado_por: user.id })
          .select('token')
          .single()

        if (error) throw new Error(error.message)
        tokenValue = newToken.token
      }

      const link = `${window.location.origin}/orcamento/share/${tokenValue}`
      setShareLink(link)
    } catch (err) {
      console.error('Erro ao gerar link:', err)
      alert('Erro ao gerar link de compartilhamento')
      setShareDialogOpen(false)
    } finally {
      setShareLoading(false)
    }
  }

  async function handleCopyShareLink() {
    if (!shareLink) return
    try {
      await navigator.clipboard.writeText(shareLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // fallback
      const ta = document.createElement('textarea')
      ta.value = shareLink
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  async function handleRevokeShareLink() {
    if (!id) return
    try {
      const { supabase } = await import('@/lib/supabase')
      const db = supabase as any
      await db
        .from('projeto_share_tokens')
        .update({ ativo: false })
        .eq('projeto_id', id)

      setShareLink(null)
      // Não fecha o dialog — mostra opção de gerar novo
    } catch (err) {
      console.error('Erro ao revogar link:', err)
    }
  }

  function handleImportFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setImportFile(file)
    setImportConfirmOpen(true)
  }

  async function executeImport(replaceExisting: boolean) {
    if (!importFile || !id || !user || !grupos) return
    setImportConfirmOpen(false)
    setImporting(true)
    try {
      // Se substituir, deletar todos os itens existentes primeiro
      if (replaceExisting) {
        const { supabase } = await import('@/lib/supabase')
        const { error } = await (supabase as any)
          .from('projeto_itens_orcamento')
          .delete()
          .eq('projeto_id', id)

        if (error) throw new Error(`Erro ao limpar itens: ${error.message}`)
      }

      const result = await importFromExcel(
        importFile,
        grupos,
        id,
        user.id,
        projetoDatas ?? []
      )

      // Invalidar queries uma unica vez apos batch insert
      queryClient.invalidateQueries({ queryKey: ['projeto-itens-orcamento', id] })
      queryClient.invalidateQueries({ queryKey: ['projeto-grupos', id] })

      // Mostrar resultado
      let msg = `Importacao concluida!\n\n`
      if (replaceExisting) msg += `Itens anteriores removidos.\n`
      msg += `Total de linhas: ${result.totalLinhas}\n`
      msg += `Importadas: ${result.imported}\n`
      if (result.skipped > 0) msg += `Puladas: ${result.skipped}\n`

      if (result.gruposNaoEncontrados.length > 0) {
        msg += `\nGrupos nao encontrados no projeto:\n`
        result.gruposNaoEncontrados.forEach(g => { msg += `  - ${g}\n` })
      }
      if (result.subgruposNaoEncontrados.length > 0) {
        msg += `\nSubgrupos com fallback:\n`
        result.subgruposNaoEncontrados.forEach(s => { msg += `  - ${s}\n` })
      }

      alert(msg)
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Erro desconhecido'
      alert(`Erro na importacao:\n${errorMsg}`)
      console.error('Erro na importacao:', err)
    } finally {
      setImporting(false)
      setImportFile(null)
    }
  }

  // ---------- Totais ----------

  const totalGeralOrcado = (itens ?? []).reduce(
    (sum, item) => sum + calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado),
    0
  )

  // Realizado base (sem fee/imposto — colunas separadas mostram isso)
  const totalGeralRealizado = (itens ?? []).reduce(
    (sum, item) => sum + calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado),
    0
  )

  const totalGeralPago = (itens ?? []).reduce(
    (sum, item) => sum + (safePagosMap.get(item.id) ?? 0),
    0
  )
  const totalGeralFalta = totalGeralRealizado - totalGeralPago

  // nSco: totais de faturamento (orçado E realizado)
  const nscoTotais = useMemo(() => {
    if (!isNsco || !projeto) return null
    let feeOrc = 0, impostoOrc = 0, finalOrc = 0
    let feeReal = 0, impostoReal = 0, finalReal = 0
    let valorNaSala = 0, totalSaving = 0
    for (const item of itens ?? []) {
      const formaFat = item.forma_faturamento || 'pagamento_direto'
      // Orcado
      const totalOrc = calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado)
      if (totalOrc > 0) {
        const r = calcNsco({ valorTotal: totalOrc, formaFaturamento: formaFat, feePercentual: projeto.fee_percentual || 0, impostoPercentual: projeto.imposto_percentual || 0 })
        feeOrc += r.feeAmount
        impostoOrc += r.impostoAmount
        finalOrc += r.valorFinal
        valorNaSala += r.valorNaSala
      }
      // Realizado
      const totalReal = calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado)
      if (totalReal > 0) {
        const r = calcNsco({ valorTotal: totalReal, formaFaturamento: formaFat, feePercentual: projeto.fee_percentual || 0, impostoPercentual: projeto.imposto_percentual || 0 })
        feeReal += r.feeAmount
        impostoReal += r.impostoAmount
        finalReal += r.valorFinal
      }
      if (item.tem_saving && item.saving_valor) {
        totalSaving += item.saving_valor
      }
    }
    return { feeOrc, impostoOrc, finalOrc, feeReal, impostoReal, finalReal, valorNaSala, totalSaving }
  }, [isNsco, itens, projeto])

  // Margem interna (fornecedores internos)
  const margemInterna = useMemo(() => {
    if (!itens) return null
    let custoInterno = 0  // valor cobrado ao cliente (total orcado ou realizado)
    let custoReal = 0      // valor pago (real) para executar
    for (const item of itens) {
      if (!item.fornecedores?.is_interno) continue
      const totalItem = calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado)
      // Se não tem realizado, usa orçado
      const total = totalItem > 0 ? totalItem : calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado)
      custoInterno += total
      custoReal += safePagosMap.get(item.id) ?? 0
    }
    if (custoInterno === 0) return null
    const margem = custoInterno - custoReal
    const percentual = custoInterno > 0 ? Math.round((margem / custoInterno) * 100) : 0
    return { custoInterno, custoReal, margem, percentual }
  }, [itens, safePagosMap])

  // ---------- Header rendering ----------

  const groupSpans = useMemo(() => computeGroupSpans(columnOrder, colMap), [columnOrder, colMap])

  function renderGroupHeaderCell(group: string, span: number, idx: number) {
    const label = GROUP_LABELS[group] || ''
    const bg = GROUP_HEADER_BG[group] || 'bg-slate-50'
    const text = GROUP_HEADER_TEXT[group] || 'text-slate-500'
    const border = GROUP_BORDER[group] || ''

    if (!label) {
      return (
        <th
          key={`grp-${idx}`}
          colSpan={span}
          className={`${bg} ${idx === 0 ? 'sticky left-0 z-20 border-r border-slate-200' : ''}`}
        />
      )
    }

    return (
      <th
        key={`grp-${idx}`}
        colSpan={span}
        className={`px-2 py-1.5 text-center text-[11px] font-bold ${text} ${bg} uppercase tracking-wider ${border}`}
      >
        {label}
      </th>
    )
  }

  function renderColumnHeader(colId: string, idx: number) {
    const col = colMap.get(colId)
    if (!col) return null

    const w = colWidths[colId] ?? col.defaultWidth
    const isFirst = idx === 0
    const lastInGrp = isLastInGroup(colId, columnOrder, colMap)
    const bg = GROUP_HEADER_BG[col.group] || 'bg-slate-50'
    const text = GROUP_HEADER_TEXT[col.group] || 'text-slate-500'
    const border = lastInGrp ? GROUP_BORDER[col.group] || '' : ''
    const isDragOver = dragOverCol === colId && dragCol !== colId

    const alignCls =
      col.align === 'right'
        ? 'text-right'
        : col.align === 'center'
          ? 'text-center'
          : 'text-left'

    return (
      <th
        key={colId}
        className={[
          'relative select-none px-2 py-1.5 text-xs font-semibold',
          text,
          bg,
          border,
          alignCls,
          isFirst ? 'sticky left-0 z-20 border-r border-slate-200' : '',
          isDragOver ? 'border-l-2 border-blue-500' : '',
          dragCol === colId ? 'opacity-40' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        style={{ width: w, minWidth: 40 }}
        draggable
        onDragStart={(e) => handleDragStart(e, colId)}
        onDragOver={(e) => handleDragOver(e, colId)}
        onDrop={() => handleDrop(colId)}
        onDragEnd={handleDragEnd}
      >
        <span className="cursor-grab active:cursor-grabbing">{col.label}</span>
        {/* Resize handle */}
        <div
          className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-blue-300 active:bg-blue-400"
          draggable={false}
          onMouseDown={handleMouseDown(colId, w)}
          onDragStart={(e) => e.preventDefault()}
        />
      </th>
    )
  }

  // ---------- Footer rendering ----------

  function renderTotalCell(colId: string, idx: number) {
    const col = colMap.get(colId)
    if (!col) return <td key={colId} />

    const w = colWidths[colId] ?? col.defaultWidth
    const style = { width: w, minWidth: 40 }
    const isFirst = idx === 0
    const lastInGrp = isLastInGroup(colId, columnOrder, colMap)
    const footerBg = GROUP_FOOTER_BG[col.group] || ''
    const border = lastInGrp ? GROUP_BORDER[col.group] || '' : ''

    if (isFirst) {
      return (
        <td
          key={colId}
          className={`sticky left-0 z-10 bg-slate-100 px-3 py-2 text-sm font-bold text-slate-700 border-r border-slate-200`}
          style={style}
        >
          TOTAL GERAL
        </td>
      )
    }

    switch (colId) {
      case 'total_orcado':
        return (
          <td key={colId} className={`px-1 py-2 text-right ${footerBg} ${border}`} style={style}>
            <span className="text-sm font-mono font-bold text-blue-700 px-1.5">
              {formatBRLCompact(totalGeralOrcado)}
            </span>
          </td>
        )
      case 'total_realizado':
        return (
          <td key={colId} className={`px-1 py-2 text-right ${footerBg} ${border}`} style={style}>
            <span
              className={`text-sm font-mono font-bold px-1.5 ${totalGeralRealizado > totalGeralOrcado && totalGeralOrcado > 0 ? 'text-red-600' : 'text-emerald-700'}`}
            >
              {formatBRLCompact(totalGeralRealizado)}
            </span>
          </td>
        )
      case 'pago':
        return (
          <td key={colId} className={`px-1 py-2 text-right ${footerBg} ${border}`} style={style}>
            <span className="text-sm font-mono font-bold text-amber-700 px-1.5">
              {formatBRLCompact(totalGeralPago)}
            </span>
          </td>
        )
      case 'falta':
        return (
          <td key={colId} className={`px-1 py-2 text-right ${footerBg} ${border}`} style={style}>
            <span
              className={`text-sm font-mono font-bold px-1.5 ${totalGeralFalta > 0 ? 'text-orange-600' : 'text-slate-500'}`}
            >
              {formatBRLCompact(Math.max(totalGeralFalta, 0))}
            </span>
          </td>
        )
      // nSco totais — Orcado
      case 'imposto_orcado':
        return (
          <td key={colId} className={`px-1 py-2 text-right ${footerBg} ${border}`} style={style}>
            <span className="text-sm font-mono font-bold text-blue-700 px-1.5">
              {nscoTotais && nscoTotais.impostoOrc > 0 ? formatBRLCompact(nscoTotais.impostoOrc) : '-'}
            </span>
          </td>
        )
      case 'fee_orcado':
        return (
          <td key={colId} className={`px-1 py-2 text-right ${footerBg} ${border}`} style={style}>
            <span className="text-sm font-mono font-bold text-blue-700 px-1.5">
              {nscoTotais && nscoTotais.feeOrc > 0 ? formatBRLCompact(nscoTotais.feeOrc) : '-'}
            </span>
          </td>
        )
      case 'total_final_orcado':
        return (
          <td key={colId} className={`px-1 py-2 text-right ${footerBg} ${border}`} style={style}>
            <span className="text-sm font-mono font-bold text-blue-800 px-1.5">
              {nscoTotais && nscoTotais.finalOrc > 0 ? formatBRLCompact(nscoTotais.finalOrc) : '-'}
            </span>
          </td>
        )
      // nSco totais — Contratado
      case 'imposto_realizado':
        return (
          <td key={colId} className={`px-1 py-2 text-right ${footerBg} ${border}`} style={style}>
            <span className="text-sm font-mono font-bold text-emerald-700 px-1.5">
              {nscoTotais && nscoTotais.impostoReal > 0 ? formatBRLCompact(nscoTotais.impostoReal) : '-'}
            </span>
          </td>
        )
      case 'fee_realizado':
        return (
          <td key={colId} className={`px-1 py-2 text-right ${footerBg} ${border}`} style={style}>
            <span className="text-sm font-mono font-bold text-emerald-700 px-1.5">
              {nscoTotais && nscoTotais.feeReal > 0 ? formatBRLCompact(nscoTotais.feeReal) : '-'}
            </span>
          </td>
        )
      case 'total_final_realizado':
        return (
          <td key={colId} className={`px-1 py-2 text-right ${footerBg} ${border}`} style={style}>
            <span className="text-sm font-mono font-bold text-emerald-800 px-1.5">
              {nscoTotais && nscoTotais.finalReal > 0 ? formatBRLCompact(nscoTotais.finalReal) : '-'}
            </span>
          </td>
        )
      case 'saving':
        return (
          <td key={colId} className={`px-1 py-2 text-right ${footerBg} ${border}`} style={style}>
            <span className="text-sm font-mono font-bold text-emerald-700 px-1.5">
              {nscoTotais && nscoTotais.totalSaving > 0 ? formatBRLCompact(nscoTotais.totalSaving) : '-'}
            </span>
          </td>
        )
      default:
        return (
          <td key={colId} className={`px-1 py-2 ${footerBg} ${border}`} style={style} />
        )
    }
  }

  // ---------- Loading ----------

  if (loadingProjeto || loadingGrupos || loadingItens) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  if (!projeto) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => navigate('/projetos')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Voltar
        </Button>
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center text-red-700">
          Projeto nao encontrado.
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Drag ghost image */}
      <div
        ref={dragImageRef}
        className="fixed -top-20 left-0 px-3 py-1.5 bg-blue-600 text-white text-xs font-bold rounded shadow-lg pointer-events-none"
      />

      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="flex items-start gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`/projetos/${projeto.id}`)}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <FileSpreadsheet className="h-5 w-5 text-slate-500" />
              <h1 className="text-xl font-bold text-slate-800">
                Orcamento - {projeto.nome}
              </h1>
              <Badge variant={STATUS_VARIANT[projeto.status]}>
                {STATUS_LABELS[projeto.status]}
              </Badge>
            </div>
            <p className="mt-0.5 text-sm text-slate-500 ml-8">
              {projeto.clientes?.razao_social || 'Cliente Interno'} •{' '}
              {projeto.business_units?.nome}
              {isNsco && (
                <span className="ml-3 text-purple-600 font-medium">
                  Fee {projeto.fee_percentual ?? 0}% • Impostos {projeto.imposto_percentual ?? 0}%
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Abas de versão */}
        {temVersoes && (
          <div className="space-y-2 -mt-2">
            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => setVersaoAtiva(null)}
                className={`px-3 py-1.5 rounded-t-lg text-sm font-medium transition-colors ${
                  versaoAtiva === null
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Consolidado
              </button>
              {versoes?.map((v) => {
                // Calcular total da versão
                const itensVersao = (itens ?? []).filter((i) => i.versao_id === v.id)
                const totalVersao = itensVersao.reduce((s, i) => s + calcTotal(i.qtd_orcado, i.dias_orcado, i.valor_unitario_orcado), 0)
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setVersaoAtiva(v.id)}
                    className={`px-3 py-1.5 rounded-t-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
                      versaoAtiva === v.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {v.nome || `V${v.numero}`}
                    {v.status === 'aprovada' && <span className="text-green-400">✓</span>}
                    {totalVersao > 0 && (
                      <span className={`text-[10px] ${versaoAtiva === v.id ? 'text-blue-200' : 'text-slate-400'}`}>
                        {formatBRL(totalVersao)}
                      </span>
                    )}
                  </button>
                )
              })}
              <button
                type="button"
                onClick={async () => {
                  if (!id || !user) return
                  const nextNum = (versoes?.length ?? 0) + 1
                  const nova = await createVersao.mutateAsync({
                    projeto_id: id,
                    numero: nextNum,
                    created_by: user.id,
                  })
                  setVersaoAtiva(nova.id)
                }}
                className="px-3 py-1.5 rounded-t-lg text-sm font-medium bg-slate-50 text-blue-600 hover:bg-blue-50 border border-dashed border-blue-300"
              >
                + Nova Versao
              </button>
            </div>
            {/* Botões de ação da versão (fora da aba) */}
            {versaoAtual && (
              <div className="flex items-center gap-2 ml-1">
                {versaoAtual.status === 'em_edicao' ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs text-green-700 border-green-300 hover:bg-green-50"
                    onClick={() => {
                      if (!confirm(`Aprovar ${versaoAtual.nome || 'V' + versaoAtual.numero}? A versao ficara somente leitura.`)) return
                      updateVersao.mutate({
                        id: versaoAtual.id,
                        projetoId: id!,
                        status: 'aprovada',
                        data_aprovacao: new Date().toISOString(),
                        aprovada_por: user?.id || null,
                      })
                    }}
                  >
                    ✓ Aprovar {versaoAtual.nome || `V${versaoAtual.numero}`}
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs text-amber-700 border-amber-300 hover:bg-amber-50"
                    onClick={() => {
                      updateVersao.mutate({
                        id: versaoAtual.id,
                        projetoId: id!,
                        status: 'em_edicao',
                        data_aprovacao: null,
                        aprovada_por: null,
                      })
                    }}
                  >
                    Reabrir {versaoAtual.nome || `V${versaoAtual.numero}`}
                  </Button>
                )}
              </div>
            )}
            {/* Histórico de versões aprovadas */}
            {versoes && versoes.some(v => v.status === 'aprovada') && (
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-0.5">
                {versoes.filter(v => v.status === 'aprovada').map(v => (
                  <span key={v.id} className="text-[11px] text-slate-400">
                    ✓ {v.nome || `V${v.numero}`} finalizada{v.data_aprovacao ? ` em ${new Date(v.data_aprovacao).toLocaleDateString('pt-BR')}` : ''}{v.aprovada_por_nome ? ` por ${v.aprovada_por_nome}` : ''}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-3 flex-wrap">
          {/* Botão criar primeira versão (só nSco) */}
          {!temVersoes && isNsco && (
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                if (!id || !user) return
                const nova = await createVersao.mutateAsync({
                  projeto_id: id,
                  numero: 1,
                  created_by: user.id,
                })
                // Migrar itens existentes (sem versão) para a V1
                const { supabase: sb } = await import('@/lib/supabase')
                await (sb as any)
                  .from('projeto_itens_orcamento')
                  .update({ versao_id: nova.id })
                  .eq('projeto_id', id)
                  .is('versao_id', null)
                queryClient.invalidateQueries({ queryKey: ['itens-orcamento', id] })
                setVersaoAtiva(nova.id)
              }}
            >
              + Criar V1
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleResetColumns}
            title="Resetar layout das colunas"
          >
            <RotateCcw className="h-4 w-4 mr-1" />
            Reset Colunas
          </Button>

          <label className="cursor-pointer">
            <Input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={handleImportFileSelect}
              disabled={importing}
            />
            <Button variant="outline" size="sm" asChild>
              <span>
                <Upload className="h-4 w-4 mr-1" />
                Importar
              </span>
            </Button>
          </label>
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4 mr-1" />
            Exportar
          </Button>
          <Button variant="outline" size="sm" onClick={handleShareLink}>
            <Share2 className="h-4 w-4 mr-1" />
            Compartilhar
          </Button>
          <HistoricoOrcamento projetoId={projeto.id} />

          <div className="h-8 border-l border-slate-200" />

          <div className="text-right">
            <p className="text-[10px] text-slate-400 uppercase">Orcado</p>
            <p className="text-sm font-mono font-bold text-blue-700">
              {formatBRL(totalGeralOrcado)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-slate-400 uppercase">Realizado</p>
            <p
              className={`text-sm font-mono font-bold ${totalGeralRealizado > totalGeralOrcado && totalGeralOrcado > 0 ? 'text-red-600' : 'text-emerald-700'}`}
            >
              {formatBRL(totalGeralRealizado)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-slate-400 uppercase">Pago</p>
            <p className="text-sm font-mono font-bold text-amber-700">
              {formatBRL(totalGeralPago)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-slate-400 uppercase">Falta</p>
            <p
              className={`text-sm font-mono font-bold ${totalGeralFalta > 0 ? 'text-orange-600' : 'text-slate-500'}`}
            >
              {formatBRL(Math.max(totalGeralFalta, 0))}
            </p>
          </div>
          {isNsco && nscoTotais && nscoTotais.finalOrc > 0 && (
            <>
              <div className="h-8 border-l border-blue-200" />
              <div className="text-right">
                <p className="text-[10px] text-blue-400 uppercase">V. Final Cliente</p>
                <p className="text-sm font-mono font-bold text-blue-700">
                  {formatBRL(nscoTotais.finalOrc)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-blue-400 uppercase">naSala Recebe</p>
                <p className="text-sm font-mono font-bold text-blue-600">
                  {formatBRL(nscoTotais.valorNaSala)}
                </p>
              </div>
              {nscoTotais.totalSaving > 0 && (
                <div className="text-right">
                  <p className="text-[10px] text-emerald-400 uppercase">Saving</p>
                  <p className="text-sm font-mono font-bold text-emerald-600">
                    {formatBRL(nscoTotais.totalSaving)}
                  </p>
                </div>
              )}
            </>
          )}
          {margemInterna && (
            <>
              <div className="h-8 border-l border-teal-200" />
              <div className="text-right">
                <p className="text-[10px] text-teal-400 uppercase">C.Interno</p>
                <p className="text-sm font-mono font-bold text-teal-700">
                  {formatBRL(margemInterna.custoInterno)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-teal-400 uppercase">C.Real</p>
                <p className="text-sm font-mono font-bold text-teal-600">
                  {formatBRL(margemInterna.custoReal)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-teal-400 uppercase">Margem Int.</p>
                <p className="text-sm font-mono font-bold text-teal-700">
                  {formatBRL(margemInterna.margem)} ({margemInterna.percentual}%)
                </p>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Planilha */}
      <div className="rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto" style={{ maxHeight: 'calc(100vh - 280px)', overflowY: 'auto' }}>
          <table className="w-full text-sm border-collapse" style={{ minWidth: 1500 }}>
            <thead>
              {/* Linha 1: Grupos (ORCADO / REALIZADO / PAGAMENTO) */}
              <tr className="bg-slate-50 border-b border-slate-100">
                <th
                  rowSpan={2}
                  className="w-9 min-w-[36px] bg-slate-50 sticky left-0 z-20 px-1 py-1 text-center border-r border-slate-200"
                >
                  <input
                    type="checkbox"
                    checked={(itens ?? []).length > 0 && selectedIds.size === (itens ?? []).length}
                    ref={(el) => {
                      if (el) {
                        el.indeterminate = selectedIds.size > 0 && selectedIds.size < (itens ?? []).length
                      }
                    }}
                    onChange={toggleSelectAll}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 cursor-pointer"
                    title="Selecionar todos"
                  />
                </th>
                {groupSpans.map((gs, idx) => renderGroupHeaderCell(gs.group, gs.span, idx))}
              </tr>

              {/* Linha 2: Headers individuais */}
              <tr className="bg-slate-50 border-b border-slate-200">
                {/* checkbox th ja coberta pelo rowSpan=2 */}
                {columnOrder.map((colId, idx) => renderColumnHeader(colId, idx))}
              </tr>
            </thead>

            {(grupos ?? []).map((grupo, idx) => {
              const color = GRUPO_COLORS[idx % GRUPO_COLORS.length]
              const grupoItens = itensByGrupo.get(grupo.id) ?? []
              return (
                <GrupoSection
                  key={grupo.id}
                  grupoId={grupo.id}
                  grupoNumero={grupo.numero}
                  grupoNome={grupo.nome}
                  items={grupoItens}
                  subgrupos={grupo.subgrupos ?? []}
                  responsavelOptions={responsavelOptions}
                  colorIndex={idx}
                  colors={color}
                  canEditOrcado={!!canEditOrcado && !isConsolidado && !isVersaoAprovada}
                  isConvidado={!!isConvidado}
                  pagosMap={safePagosMap}
                  onUpdateItem={handleUpdateItem}
                  onDeleteItem={handleDeleteItem}
                  onProgramarPagamento={handleProgramarPagamento}
                  onDragStart={handleRowDragStart}
                  onDragOver={handleRowDragOver}
                  onRowDrop={handleRowDrop}
                  onAddItem={handleAddItem}
                  columnOrder={columnOrder}
                  colWidths={colWidths}
                  colMap={colMap}
                  projeto={projeto}
                  projetoDatas={projetoDatas ?? []}
                  projetosLeiOptions={projetosLeiOptions}
                  selectedIds={selectedIds}
                  onToggleSelect={toggleSelectItem}
                  onToggleGrupo={toggleSelectGrupo}
                />
              )
            })}

            <tfoot>
              <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold">
                <td className="w-9 min-w-[36px] sticky left-0 z-10 bg-slate-100 border-r border-slate-200" />
                {columnOrder.map((colId, idx) => renderTotalCell(colId, idx))}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {(!grupos || grupos.length === 0) && (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-12 text-center">
          <FileSpreadsheet className="h-12 w-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">
            Este projeto nao possui grupos de custo configurados.
          </p>
        </div>
      )}

      <Dialog
        open={!!confirmDialog}
        onOpenChange={(open) => {
          if (!open) setConfirmDialog(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Confirmacao</DialogTitle>
            <DialogDescription>{confirmDialog?.message}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDialog(null)}>
              Cancelar
            </Button>
            {confirmDialog?.itemId && (
              <Button onClick={handleConfirmUpdate}>Confirmar</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ProgramarPagamentoDialog
        items={pagamentoItems}
        projetoId={projeto.id}
        buId={projeto.bu_id}
        open={pagamentoOpen}
        onOpenChange={setPagamentoOpen}
      />

      {/* Toolbar flutuante: acoes em lote */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-slate-900 text-white px-5 py-3 rounded-xl shadow-2xl border border-slate-700">
          <span className="text-sm font-medium">
            {selectedIds.size} {selectedIds.size === 1 ? 'item selecionado' : 'itens selecionados'}
          </span>

          <div className="h-5 border-l border-slate-600" />

          {/* Dropdown Status */}
          <div className="relative">
            <Button
              variant="ghost"
              size="sm"
              className="text-white hover:bg-slate-700 text-xs h-8"
              onClick={() => setBulkStatusOpen(!bulkStatusOpen)}
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              Mudar Status
            </Button>
            {bulkStatusOpen && (
              <div className="absolute bottom-full mb-2 left-0 bg-white text-slate-800 rounded-lg shadow-xl border border-slate-200 py-1 min-w-[150px]">
                <button
                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-slate-100 flex items-center gap-2"
                  onClick={() => handleBulkStatus('orcando')}
                >
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  Orcando
                </button>
                <button
                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-slate-100 flex items-center gap-2"
                  onClick={() => handleBulkStatus('fechado')}
                >
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Fechado
                </button>
                <button
                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-slate-100 flex items-center gap-2"
                  onClick={() => handleBulkStatus('cancelado')}
                >
                  <span className="h-2 w-2 rounded-full bg-red-500" />
                  Cancelado
                </button>
              </div>
            )}
          </div>

          {/* Botao Programar Pagamento em lote */}
          <Button
            variant="ghost"
            size="sm"
            className="text-emerald-400 hover:text-emerald-300 hover:bg-emerald-900/30 text-xs h-8"
            onClick={handleBulkProgramarPagamento}
          >
            <Zap className="h-3.5 w-3.5 mr-1.5" />
            Programar Pagamento
          </Button>

          {/* Botao Excluir */}
          <Button
            variant="ghost"
            size="sm"
            className="text-red-400 hover:text-red-300 hover:bg-red-900/30 text-xs h-8"
            onClick={handleBulkDelete}
            disabled={bulkDeleting}
          >
            {bulkDeleting ? (
              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5 mr-1.5" />
            )}
            Excluir
          </Button>

          <div className="h-5 border-l border-slate-600" />

          {/* Fechar selecao */}
          <Button
            variant="ghost"
            size="icon"
            className="text-slate-400 hover:text-white hover:bg-slate-700 h-7 w-7"
            onClick={() => {
              clearSelection()
              setBulkStatusOpen(false)
            }}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Dialog: Confirmar modo de importacao */}
      <Dialog open={importConfirmOpen} onOpenChange={(open) => {
        if (!open) { setImportConfirmOpen(false); setImportFile(null) }
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Importar Planilha</DialogTitle>
            <DialogDescription>
              O projeto ja possui {itens?.length ?? 0} itens de orcamento.
              Como deseja importar?
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 py-2">
            <Button
              onClick={() => executeImport(true)}
              disabled={importing}
            >
              {importing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Substituir tudo (apagar existentes)
            </Button>
            <Button
              variant="outline"
              onClick={() => executeImport(false)}
              disabled={importing}
            >
              {importing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Adicionar aos existentes
            </Button>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => { setImportConfirmOpen(false); setImportFile(null) }}>
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Compartilhamento */}
      <Dialog open={shareDialogOpen} onOpenChange={setShareDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Link2 className="h-5 w-5 text-blue-600" />
              Compartilhar Orcamento
            </DialogTitle>
            <DialogDescription>
              Gere um link publico para o cliente visualizar o orcamento, exportar em Excel e salvar em PDF.
              Informacoes sigilosas (saving) nao sao exibidas.
            </DialogDescription>
          </DialogHeader>

          {shareLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
              <span className="ml-2 text-sm text-slate-500">Gerando link...</span>
            </div>
          ) : shareLink ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Input
                  value={shareLink}
                  readOnly
                  className="text-xs font-mono"
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                />
                <Button
                  size="sm"
                  onClick={handleCopyShareLink}
                  className={copied ? 'bg-green-600 hover:bg-green-700' : ''}
                >
                  {copied ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
              {copied && (
                <p className="text-xs text-green-600 font-medium">Link copiado!</p>
              )}
              <div className="text-xs text-slate-500 space-y-1">
                <p>• Qualquer pessoa com o link pode visualizar o orcamento</p>
                <p>• O cliente pode exportar em Excel e salvar como PDF</p>
                <p>• Colunas de saving nao aparecem na visao publica</p>
              </div>
            </div>
          ) : !shareLoading ? (
            <div className="space-y-4 py-4 text-center">
              <p className="text-sm text-slate-500">Nenhum link ativo. Gere um novo link para compartilhar.</p>
              <Button onClick={handleShareLink}>
                <Link2 className="h-4 w-4 mr-2" />
                Gerar Novo Link
              </Button>
            </div>
          ) : null}

          <DialogFooter className="flex justify-between sm:justify-between">
            {shareLink && (
              <Button
                variant="destructive"
                size="sm"
                onClick={handleRevokeShareLink}
              >
                Desativar Link
              </Button>
            )}
            <Button variant="ghost" onClick={() => setShareDialogOpen(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Colar itens do Google Sheets */}
      <Dialog open={pasteDialogOpen} onOpenChange={(open) => {
        if (!open) { setPasteDialogOpen(false); setPasteItems([]) }
      }}>
        <DialogContent className="sm:max-w-lg max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ClipboardPaste className="h-5 w-5 text-emerald-600" />
              Colar Itens
            </DialogTitle>
            <DialogDescription>
              {pasteItems.length} {pasteItems.length === 1 ? 'item detectado' : 'itens detectados'} na area de transferencia.
              Selecione o grupo onde deseja adicionar.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">Grupo</label>
              <select
                value={pasteGrupoId}
                onChange={(e) => setPasteGrupoId(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
              >
                {(grupos ?? []).map((g: any) => (
                  <option key={g.id} value={g.id}>
                    {g.numero} - {g.nome}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">Itens a adicionar</label>
              <div className="border border-slate-200 rounded-md max-h-[300px] overflow-y-auto">
                {pasteItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 px-3 py-1.5 text-sm border-b border-slate-100 last:border-b-0"
                  >
                    <span className="text-xs text-slate-400 tabular-nums w-5 shrink-0">{idx + 1}</span>
                    <span className="text-slate-700 truncate">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => { setPasteDialogOpen(false); setPasteItems([]) }}>
              Cancelar
            </Button>
            <Button onClick={executePaste} disabled={pastingItems || !pasteGrupoId}>
              {pastingItems ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <ClipboardPaste className="h-4 w-4 mr-2" />
              )}
              Adicionar {pasteItems.length} itens
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
