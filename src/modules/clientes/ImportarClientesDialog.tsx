import { useState, useRef, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import Papa from 'papaparse'
import * as XLSX from 'xlsx'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Upload,
  Download,
  FileSpreadsheet,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from 'lucide-react'
import { validateCNPJ } from '@/lib/formatters'
import { lookupCNPJ } from '../fornecedores/useFornecedores'
import { createClienteDirect } from './useClientes'

// ---------- Types ----------

type Stage = 'upload' | 'preview' | 'processing' | 'results'

interface ParsedRow {
  cnpj: string
  nome_fantasia?: string
  responsavel?: string
  telefone?: string
  email?: string
}

interface ProcessResult {
  cnpj: string
  status: 'success' | 'error'
  razao_social?: string
  error?: string
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

// ---------- Helpers ----------

function normalizeKey(key: string): string {
  return key
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '_')
}

function parseFile(file: File): Promise<ParsedRow[]> {
  return new Promise((resolve, reject) => {
    const ext = file.name.split('.').pop()?.toLowerCase()

    if (ext === 'csv') {
      Papa.parse<Record<string, string>>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          resolve(mapRows(results.data))
        },
        error: (err: Error) => reject(err),
      })
    } else if (ext === 'xlsx' || ext === 'xls') {
      const reader = new FileReader()
      reader.onload = (e) => {
        try {
          const workbook = XLSX.read(e.target?.result, { type: 'array' })
          const sheet = workbook.Sheets[workbook.SheetNames[0]]
          const data = XLSX.utils.sheet_to_json<Record<string, string>>(sheet)
          resolve(mapRows(data))
        } catch (err) {
          reject(err)
        }
      }
      reader.onerror = () => reject(new Error('Erro ao ler arquivo'))
      reader.readAsArrayBuffer(file)
    } else {
      reject(new Error('Formato nao suportado. Use .csv, .xlsx ou .xls'))
    }
  })
}

function mapRows(data: Record<string, string>[]): ParsedRow[] {
  return data
    .map((row) => {
      const normalized: Record<string, string> = {}
      for (const [key, val] of Object.entries(row)) {
        normalized[normalizeKey(key)] = String(val ?? '').trim()
      }

      const cnpj = (normalized.cnpj || '').replace(/\D/g, '')
      if (!cnpj) return null

      return {
        cnpj,
        nome_fantasia: normalized.nome_fantasia || undefined,
        responsavel: normalized.responsavel || undefined,
        telefone: normalized.telefone || undefined,
        email: normalized.email || undefined,
      } as ParsedRow
    })
    .filter((r): r is ParsedRow => r !== null)
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

/** Gera e baixa a planilha-modelo de importacao de clientes */
function downloadModelo() {
  const header = ['cnpj', 'nome_fantasia', 'responsavel', 'telefone', 'email']
  const exemplo = ['12345678000199', 'Empresa Exemplo', 'Joao Silva', '11999999999', 'contato@empresa.com']

  const ws = XLSX.utils.aoa_to_sheet([header, exemplo])

  // Larguras de coluna
  ws['!cols'] = [
    { wch: 20 }, // cnpj
    { wch: 30 }, // nome_fantasia
    { wch: 25 }, // responsavel
    { wch: 18 }, // telefone
    { wch: 30 }, // email
  ]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Clientes')
  XLSX.writeFile(wb, 'modelo_importacao_clientes.xlsx')
}

// ---------- Component ----------

export default function ImportarClientesDialog({ open, onOpenChange }: Props) {
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [stage, setStage] = useState<Stage>('upload')
  const [rows, setRows] = useState<ParsedRow[]>([])
  const [parseError, setParseError] = useState<string | null>(null)
  const [_processing, setProcessing] = useState(false)
  const [progress, setProgress] = useState({ current: 0, total: 0, currentCnpj: '' })
  const [results, setResults] = useState<ProcessResult[]>([])

  const reset = useCallback(() => {
    setStage('upload')
    setRows([])
    setParseError(null)
    setProcessing(false)
    setProgress({ current: 0, total: 0, currentCnpj: '' })
    setResults([])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [])

  function handleClose(isOpen: boolean) {
    if (!isOpen) {
      if (results.length > 0) {
        queryClient.invalidateQueries({ queryKey: ['clientes'] })
      }
      reset()
    }
    onOpenChange(isOpen)
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setParseError(null)
    try {
      const parsed = await parseFile(file)
      if (parsed.length === 0) {
        setParseError('Nenhuma linha com CNPJ encontrada no arquivo.')
        return
      }
      setRows(parsed)
      setStage('preview')
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Erro ao processar arquivo')
    }
  }

  async function handleProcess() {
    setStage('processing')
    setProcessing(true)
    setProgress({ current: 0, total: rows.length, currentCnpj: '' })

    const processResults: ProcessResult[] = []

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const cnpjFormatted = row.cnpj.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')
      setProgress({ current: i + 1, total: rows.length, currentCnpj: cnpjFormatted })

      // Validar CNPJ
      if (!validateCNPJ(row.cnpj)) {
        processResults.push({ cnpj: cnpjFormatted, status: 'error', error: 'CNPJ invalido' })
        continue
      }

      try {
        // Lookup via BrasilAPI
        const cnpjData = await lookupCNPJ(row.cnpj)

        // Montar payload
        const payload = {
          cnpj: row.cnpj,
          razao_social: cnpjData.razao_social,
          nome_fantasia: row.nome_fantasia || cnpjData.nome_fantasia || undefined,
          contato: {
            responsavel: row.responsavel || undefined,
            telefone: row.telefone || cnpjData.ddd_telefone_1 || undefined,
            email: row.email || cnpjData.email || undefined,
          },
          ativo: true,
        }

        await createClienteDirect(payload)
        processResults.push({
          cnpj: cnpjFormatted,
          status: 'success',
          razao_social: cnpjData.razao_social,
        })
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erro desconhecido'
        processResults.push({ cnpj: cnpjFormatted, status: 'error', error: msg })
      }

      // Delay entre chamadas para respeitar rate limit da BrasilAPI
      if (i < rows.length - 1) {
        await delay(600)
      }
    }

    setResults(processResults)
    setProcessing(false)
    setStage('results')
  }

  const successCount = results.filter((r) => r.status === 'success').length
  const errorCount = results.filter((r) => r.status === 'error').length
  const progressPct = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5" />
            Importar Clientes
          </DialogTitle>
          <DialogDescription>
            {stage === 'upload' && 'Selecione um arquivo CSV ou Excel com os CNPJs dos clientes.'}
            {stage === 'preview' && `${rows.length} linha${rows.length !== 1 ? 's' : ''} encontrada${rows.length !== 1 ? 's' : ''}. Confira os dados antes de importar.`}
            {stage === 'processing' && 'Consultando CNPJs e cadastrando clientes...'}
            {stage === 'results' && 'Importacao concluida.'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto">
          {/* Stage: Upload */}
          {stage === 'upload' && (
            <div className="space-y-4 py-4">
              <div
                className="flex cursor-pointer flex-col items-center gap-3 rounded-lg border-2 border-dashed border-slate-300 p-8 transition-colors hover:border-slate-400 hover:bg-slate-50"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-10 w-10 text-slate-400" />
                <div className="text-center">
                  <p className="text-sm font-medium text-slate-700">
                    Clique para selecionar um arquivo
                  </p>
                  <p className="text-xs text-slate-500">
                    Formatos aceitos: .csv, .xlsx, .xls
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  className="hidden"
                  onChange={handleFileSelect}
                />
              </div>

              {parseError && (
                <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {parseError}
                </div>
              )}

              <div className="rounded-md bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-600 mb-2">Colunas esperadas:</p>
                <div className="flex flex-wrap gap-1">
                  {['cnpj', 'nome_fantasia', 'responsavel', 'telefone', 'email'].map((col) => (
                    <Badge key={col} variant="secondary" className="font-mono text-xs">
                      {col}
                    </Badge>
                  ))}
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  Apenas <strong>cnpj</strong> e obrigatorio. Os demais campos sao opcionais — se nao preenchidos, serao consultados automaticamente via CNPJ.
                </p>
              </div>

              <Button variant="outline" size="sm" onClick={downloadModelo} className="gap-1.5">
                <Download className="h-4 w-4" />
                Baixar planilha modelo
              </Button>
            </div>
          )}

          {/* Stage: Preview */}
          {stage === 'preview' && (
            <div className="py-4">
              <div className="max-h-[40vh] overflow-auto rounded-lg border border-slate-200">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[40px]">#</TableHead>
                      <TableHead>CNPJ</TableHead>
                      <TableHead>Nome Fantasia</TableHead>
                      <TableHead>Responsavel</TableHead>
                      <TableHead>Contato</TableHead>
                      <TableHead className="w-[60px]">Valido</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row, i) => {
                      const isValid = validateCNPJ(row.cnpj)
                      return (
                        <TableRow key={i}>
                          <TableCell className="text-xs text-slate-400">{i + 1}</TableCell>
                          <TableCell className="font-mono text-xs">
                            {row.cnpj.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')}
                          </TableCell>
                          <TableCell className="text-xs">{row.nome_fantasia || '-'}</TableCell>
                          <TableCell className="text-xs">{row.responsavel || '-'}</TableCell>
                          <TableCell className="text-xs">
                            {row.telefone || row.email || '-'}
                          </TableCell>
                          <TableCell>
                            {isValid ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <XCircle className="h-4 w-4 text-red-500" />
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
              {rows.some((r) => !validateCNPJ(r.cnpj)) && (
                <p className="mt-2 text-xs text-amber-600">
                  <AlertTriangle className="inline h-3 w-3 mr-1" />
                  Alguns CNPJs sao invalidos e serao ignorados durante a importacao.
                </p>
              )}
            </div>
          )}

          {/* Stage: Processing */}
          {stage === 'processing' && (
            <div className="space-y-4 py-8">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">
                    Processando {progress.current} de {progress.total}
                  </span>
                  <span className="font-medium text-slate-800">{progressPct}%</span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-slate-800 transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
              {progress.currentCnpj && (
                <p className="text-center text-sm text-slate-500">
                  <Loader2 className="inline h-4 w-4 animate-spin mr-1" />
                  Consultando {progress.currentCnpj}...
                </p>
              )}
            </div>
          )}

          {/* Stage: Results */}
          {stage === 'results' && (
            <div className="space-y-4 py-4">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2 rounded-md bg-emerald-50 px-3 py-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span className="text-sm font-medium text-emerald-700">
                    {successCount} importado{successCount !== 1 ? 's' : ''}
                  </span>
                </div>
                {errorCount > 0 && (
                  <div className="flex items-center gap-2 rounded-md bg-red-50 px-3 py-2">
                    <XCircle className="h-5 w-5 text-red-500" />
                    <span className="text-sm font-medium text-red-700">
                      {errorCount} erro{errorCount !== 1 ? 's' : ''}
                    </span>
                  </div>
                )}
              </div>

              {errorCount > 0 && (
                <div className="max-h-[30vh] overflow-auto rounded-lg border border-slate-200">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>CNPJ</TableHead>
                        <TableHead>Erro</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {results
                        .filter((r) => r.status === 'error')
                        .map((r, i) => (
                          <TableRow key={i}>
                            <TableCell className="font-mono text-xs">{r.cnpj}</TableCell>
                            <TableCell className="text-xs text-red-600">{r.error}</TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {successCount > 0 && (
                <div className="max-h-[20vh] overflow-auto rounded-lg border border-slate-200">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>CNPJ</TableHead>
                        <TableHead>Razao Social</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {results
                        .filter((r) => r.status === 'success')
                        .map((r, i) => (
                          <TableRow key={i}>
                            <TableCell className="font-mono text-xs">{r.cnpj}</TableCell>
                            <TableCell className="text-xs">{r.razao_social}</TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          {stage === 'upload' && (
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => handleClose(false)}>
                Cancelar
              </Button>
            </div>
          )}
          {stage === 'preview' && (
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={reset}>
                Voltar
              </Button>
              <Button onClick={handleProcess}>
                <Upload className="h-4 w-4" />
                Importar {rows.length} cliente{rows.length !== 1 ? 's' : ''}
              </Button>
            </div>
          )}
          {stage === 'results' && (
            <Button onClick={() => handleClose(false)}>Fechar</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
