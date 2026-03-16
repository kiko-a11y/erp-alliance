import { useState, useRef } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useQueryClient } from '@tanstack/react-query'
import { createOperacaoDirect, createTarefaDirect, type OperacaoInsert, type TarefaInsert } from './useOperacoes'
import { mapMondayStatusToOperacao, mapMondayStatusToTarefa, mapQuadroGeralStatus } from './operacoesHelpers'
import { supabase } from '@/lib/supabase'
import type { QuadroOperacao, EquipeOperacao } from '@/types'
import { Upload, Loader2, CheckCircle2 } from 'lucide-react'
import * as XLSX from 'xlsx'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  quadro: QuadroOperacao
}

interface ParsedItem {
  nome: string
  escritorio: string
  clienteNome: string
  projetoNome: string
  extra: string
  responsavel: string
  status: string
  data: string
  grupo: string
  tarefas: { nome: string; responsavel: string; status: string; data: string }[]
  // Quadro Geral extras
  equipe?: EquipeOperacao
  idEvento?: string
  dataApresentacao?: string
  dataEvento?: string
}

type Stage = 'upload' | 'preview' | 'processing' | 'results'

export default function ImportarOperacoesDialog({ open, onOpenChange, quadro }: Props) {
  const queryClient = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)

  const [stage, setStage] = useState<Stage>('upload')
  const [parsed, setParsed] = useState<ParsedItem[]>([])
  const [results, setResults] = useState({ criados: 0, tarefas: 0, erros: 0 })
  const [, setProcessing] = useState(false)

  function resetState() {
    setStage('upload')
    setParsed([])
    setResults({ criados: 0, tarefas: 0, erros: 0 })
    setProcessing(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (evt) => {
      try {
        const data = evt.target?.result
        const wb = XLSX.read(data, { type: 'binary', cellDates: true })
        const sheetName = wb.SheetNames[0]
        const sheet = wb.Sheets[sheetName]
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' })

        const items = quadro === 'geral' ? parseQuadroGeral(rows) : parseMondayAtendimento(rows)
        setParsed(items)
        setStage('preview')
      } catch (err) {
        console.error('Erro ao parsear Excel:', err)
        alert('Erro ao ler o arquivo. Verifique o formato.')
      }
    }
    reader.readAsBinaryString(file)
  }

  // ---------- Parser: Atendimento (items + subitems) ----------

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function parseMondayAtendimento(rows: any[][]): ParsedItem[] {
    const items: ParsedItem[] = []
    let currentGrupo = ''
    let currentItem: ParsedItem | null = null
    let inSubitems = false

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const col0 = String(row[0] || '').trim()
      const col1 = String(row[1] || '').trim()
      const col2 = String(row[2] || '').trim()
      const col3 = String(row[3] || '').trim()
      const col4 = String(row[4] || '').trim()

      if (col0 === 'Name' && (col1 === 'Subelementos' || col2 === 'Pessoa')) continue
      if (col0 === 'Subitems') { inSubitems = true; continue }

      if (col0 && !col1 && !col2 && !col3 && !col4 && !col0.includes('|') && !col0.includes(' to ')) {
        currentGrupo = col0.toUpperCase()
        inSubitems = false
        continue
      }

      if (col4 && String(col4).includes(' to ')) continue
      if (col0 && String(col0).includes(' to ')) continue

      if (inSubitems && !col0 && col1) {
        if (currentItem) {
          const tarefaData = row[4] instanceof Date
            ? row[4].toISOString().split('T')[0]
            : String(col4 || '').split(' ')[0] || ''
          currentItem.tarefas.push({ nome: col1, responsavel: col2, status: col3, data: tarefaData })
        }
        continue
      }

      if (col0 && col0 !== 'Subitems') {
        inSubitems = false
        const parts = col0.split('|').map((s: string) => s.trim())
        const escritorio = parts.length > 1 ? parts[0] : ''
        const clienteNome = parts.length > 2 ? parts[1] : parts.length > 1 ? parts[1] : ''
        const projetoNome = parts.length > 2 ? parts[2] : parts.length === 1 ? parts[0] : ''
        const extra = parts.length > 3 ? parts.slice(3).join(' | ') : ''
        const itemData = row[4] instanceof Date ? row[4].toISOString().split('T')[0] : String(col4 || '').split(' ')[0] || ''

        currentItem = {
          nome: col0, escritorio, clienteNome, projetoNome, extra,
          responsavel: col2, status: col3, data: itemData, grupo: currentGrupo, tarefas: [],
        }
        items.push(currentItem)
      }
    }
    return items
  }

  // ---------- Parser: Quadro Geral (19 colunas, sem subitems) ----------

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function parseQuadroGeral(rows: any[][]): ParsedItem[] {
    const items: ParsedItem[] = []
    let currentGrupo = ''
    console.log('[QG-PARSER-V2] Total rows:', rows.length)

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const col0 = String(row[0] || '').trim()
      const col1 = String(row[1] || '').trim()
      const col2 = String(row[2] || '').trim() // CLIENTE
      const col3 = String(row[3] || '').trim() // nome do evento
      // col4 = DATA EVENTO, col5 = 1a APRESENTACAO
      // col6 = Atendimento, col7 = Planejamento, col8 = Producao, col9 = Criacao, col10 = Cenografia
      // col12 = Status Evento, col13 = ID evento

      // Skip header rows
      if (col0 === 'Name' && col1 === 'Subelementos') continue
      // Skip date range summary rows
      if (String(row[4] || '').toString().includes(' to ')) continue
      // Skip empty rows
      if (!col0) continue
      // Skip "Subitems" rows
      if (col0 === 'Subitems') continue

      // Check if this row has any data in ID columns (13-18) — items always have IDs
      const hasIdData = row.length > 13 && [row[13], row[16], row[17]].some(
        (v: unknown) => { const s = String(v || '').trim(); return s && s !== 'null' }
      )

      // Group headers: text in col0 but ALL other cols empty (no IDs, no client, no dates)
      if (!hasIdData && !col2 && !col3 && !String(row[4] || '').trim()) {
        currentGrupo = col0.toUpperCase()
        console.log('[QG-PARSER-V2] Group detected at row', i + 1, ':', currentGrupo)
        continue
      }

      // Must be an item row — has pipe, client, or ID data
      const hasContent = col0.includes('|') || col2 || hasIdData

      if (!hasContent) {
        console.log('[QG-PARSER-V2] SKIPPED row', i + 1, ':', col0.substring(0, 40))
      }

      if (hasContent) {
        const parts = col0.split('|').map((s: string) => s.trim())
        const clienteNome = col2 || (parts.length > 1 ? parts[0] : '')
        const projetoNome = col3 || (parts.length > 1 ? parts[1] : parts[0])

        const formatDate = (val: unknown): string => {
          if (val instanceof Date) return val.toISOString().split('T')[0]
          const s = String(val || '')
          if (s.includes(' ')) return s.split(' ')[0]
          return s
        }

        const dataEvento = formatDate(row[4])
        const dataApresentacao = formatDate(row[5])

        const col6 = String(row[6] || '').trim()  // Atendimento
        const col7 = String(row[7] || '').trim()  // Planejamento
        const col8 = String(row[8] || '').trim()  // Producao
        const col9 = String(row[9] || '').trim()  // Criacao
        const col10 = String(row[10] || '').trim() // Cenografia
        const statusEvento = String(row[12] || '').trim()
        const idEvento = String(row[13] || '').trim()

        const splitPeople = (s: string): string[] =>
          s.split(',').map(p => p.trim()).filter(p => p && p !== 'Membro excluído')

        const equipe: EquipeOperacao = {}
        if (col6) equipe.atendimento = splitPeople(col6)
        if (col7) equipe.planejamento = splitPeople(col7)
        if (col8) equipe.producao = splitPeople(col8)
        if (col9) equipe.criacao = splitPeople(col9)
        if (col10) equipe.cenografia = splitPeople(col10)

        // First person from atendimento as main responsavel
        const responsavel = equipe.atendimento?.[0] || ''

        items.push({
          nome: col0,
          escritorio: '',
          clienteNome,
          projetoNome,
          extra: '',
          responsavel,
          status: statusEvento || currentGrupo,
          data: dataEvento,
          grupo: currentGrupo,
          tarefas: [],
          equipe,
          idEvento: idEvento && idEvento !== 'null' ? idEvento : undefined,
          dataApresentacao,
          dataEvento,
        })
      }
    }
    return items
  }

  // ---------- Import ----------

  async function handleImport() {
    setStage('processing')
    setProcessing(true)

    const { data: users } = await db.from('users').select('id, nome').neq('role', 'convidado')
    const userMap = new Map<string, string>()
    for (const u of (users || [])) {
      if (u.nome) {
        userMap.set(u.nome.toLowerCase(), u.id)
        const first = u.nome.split(' ')[0].toLowerCase()
        userMap.set(first, u.id)
      }
    }

    const { data: busData } = await db.from('business_units').select('id, nome')
    const buMap = new Map<string, string>()
    for (const b of (busData || [])) {
      buMap.set(b.nome.toLowerCase(), b.id)
    }

    function findUserId(name: string): string | null {
      if (!name) return null
      const lower = name.toLowerCase().trim()
      if (lower.includes('@')) return null // skip emails
      if (userMap.has(lower)) return userMap.get(lower)!
      const first = lower.split(' ')[0]
      if (userMap.has(first)) return userMap.get(first)!
      for (const [key, id] of userMap) {
        if (key.includes(lower) || lower.includes(key)) return id
      }
      return null
    }

    function findBuId(escritorio: string): string | null {
      if (!escritorio) return null
      const esc = escritorio.toLowerCase().trim()
      for (const [key, id] of buMap) {
        if (key.includes(esc) || esc.includes(key.substring(0, 2))) return id
      }
      return null
    }

    let criados = 0
    let tarefasCriadas = 0
    let erros = 0

    for (const item of parsed) {
      try {
        const responsavelId = findUserId(item.responsavel)
        const buId = findBuId(item.escritorio)

        let grupo = item.grupo
        if (quadro === 'atendimento' && responsavelId && !['NOVOS BRIEFINGS', 'COLETIVO', 'SAO PAULO', 'CONCLUIDOS', 'CANCELADOS'].includes(grupo)) {
          const member = (users || []).find((u: any) => u.id === responsavelId)
          if (member?.nome) grupo = member.nome.split(' ')[0].toUpperCase()
        }

        const status = quadro === 'geral'
          ? mapQuadroGeralStatus(item.status, item.grupo)
          : mapMondayStatusToOperacao(item.status)

        const input: OperacaoInsert = {
          nome: item.nome,
          escritorio: item.escritorio || undefined,
          cliente_nome: item.clienteNome || undefined,
          projeto_nome: item.projetoNome || undefined,
          descricao_extra: item.extra || undefined,
          responsavel_id: responsavelId,
          status,
          bu_id: buId,
          data_deadline: item.data || null,
          data_evento: item.dataEvento || item.data || null,
          grupo,
          quadro,
          equipe: item.equipe || undefined,
          id_evento: item.idEvento || undefined,
          data_apresentacao: item.dataApresentacao || null,
        }

        const op = await createOperacaoDirect(input)
        criados++

        for (const t of item.tarefas) {
          try {
            const tarefaInput: TarefaInsert = {
              operacao_id: op.id,
              nome: t.nome,
              responsavel_id: findUserId(t.responsavel),
              status: mapMondayStatusToTarefa(t.status),
              data_prazo: t.data || null,
            }
            await createTarefaDirect(tarefaInput)
            tarefasCriadas++
          } catch { erros++ }
        }
      } catch (err) {
        console.error('Erro importando item:', item.nome, err)
        erros++
      }
    }

    setResults({ criados, tarefas: tarefasCriadas, erros })
    setProcessing(false)
    setStage('results')

    queryClient.invalidateQueries({ queryKey: ['operacoes'] })
    queryClient.invalidateQueries({ queryKey: ['operacoes-stats'] })
  }

  const isGeral = quadro === 'geral'
  const title = isGeral ? 'Importar Quadro Geral' : 'Importar Operacoes do Monday'

  return (
    <Dialog open={open} onOpenChange={v => { onOpenChange(v); if (!v) resetState() }}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        {stage === 'upload' && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              {isGeral
                ? 'Exporte o Quadro nSco do Monday como Excel (.xlsx) e envie aqui. O sistema vai parsear os eventos com equipe, status e datas.'
                : 'Exporte o board do Monday como Excel (.xlsx) e envie aqui. O sistema vai parsear os items (projetos) e subitems (tarefas).'
              }
            </p>
            <div className="flex items-center justify-center rounded-lg border-2 border-dashed p-8">
              <label className="flex cursor-pointer flex-col items-center gap-2">
                <Upload className="h-8 w-8 text-slate-400" />
                <span className="text-sm text-slate-500">Clique para selecionar o arquivo .xlsx</span>
                <input ref={fileRef} type="file" accept=".xlsx,.xls" onChange={handleFileChange} className="hidden" />
              </label>
            </div>
          </div>
        )}

        {stage === 'preview' && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Encontrados <strong>{parsed.length}</strong> items
              {!isGeral && <> com <strong>{parsed.reduce((acc, p) => acc + p.tarefas.length, 0)}</strong> tarefas</>}.
              Confira e clique em Importar.
            </p>

            <div className="max-h-96 overflow-y-auto rounded border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Grupo</TableHead>
                    <TableHead>Nome</TableHead>
                    <TableHead>{isGeral ? 'Cliente' : 'Responsavel'}</TableHead>
                    <TableHead>Status</TableHead>
                    {isGeral ? <TableHead>Data Evento</TableHead> : <TableHead>Tarefas</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsed.map((item, i) => (
                    <TableRow key={i}>
                      <TableCell className="text-xs">{item.grupo}</TableCell>
                      <TableCell className="max-w-xs truncate text-sm">{item.nome}</TableCell>
                      <TableCell className="text-xs">{isGeral ? item.clienteNome : item.responsavel || '-'}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">{item.status || '-'}</Badge>
                      </TableCell>
                      {isGeral
                        ? <TableCell className="text-xs">{item.dataEvento || '-'}</TableCell>
                        : <TableCell className="text-xs">{item.tarefas.length}</TableCell>
                      }
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={resetState}>Cancelar</Button>
              <Button onClick={handleImport}>Importar {parsed.length} items</Button>
            </div>
          </div>
        )}

        {stage === 'processing' && (
          <div className="flex flex-col items-center gap-4 py-12">
            <Loader2 className="h-12 w-12 animate-spin text-blue-500" />
            <p className="text-sm text-slate-600">Importando operacoes...</p>
          </div>
        )}

        {stage === 'results' && (
          <div className="space-y-4">
            <div className="flex flex-col items-center gap-4 py-8">
              <CheckCircle2 className="h-12 w-12 text-green-500" />
              <h3 className="text-lg font-semibold">Importacao Concluida!</h3>
            </div>
            <div className={`grid ${isGeral ? 'grid-cols-2' : 'grid-cols-3'} gap-4`}>
              <Card>
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-green-600">{results.criados}</p>
                  <p className="text-xs text-slate-500">Operacoes criadas</p>
                </CardContent>
              </Card>
              {!isGeral && (
                <Card>
                  <CardContent className="p-4 text-center">
                    <p className="text-2xl font-bold text-blue-600">{results.tarefas}</p>
                    <p className="text-xs text-slate-500">Tarefas criadas</p>
                  </CardContent>
                </Card>
              )}
              <Card>
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-red-600">{results.erros}</p>
                  <p className="text-xs text-slate-500">Erros</p>
                </CardContent>
              </Card>
            </div>
            <div className="flex justify-end">
              <Button onClick={() => { onOpenChange(false); resetState() }}>Fechar</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Card({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className="rounded-lg border bg-white" {...props}>{children}</div>
}

function CardContent({ children, className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`p-4 ${className}`} {...props}>{children}</div>
}
