import { useState, useRef } from 'react'
import {
  Upload,
  FileText,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import { useProcessarRetorno, useRetornos, BANCO_LABELS } from './useRemessas'
import type { BancoSuportado } from '@/types'

const PAGE_SIZE = 20

export default function RetornosTab() {
  const { user } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [banco, setBanco] = useState<BancoSuportado>('santander')
  const [file, setFile] = useState<File | null>(null)
  const [page, setPage] = useState(0)

  const processarMutation = useProcessarRetorno()
  const { data: result, isLoading } = useRetornos(page, PAGE_SIZE)

  const retornos = result?.data ?? []
  const total = result?.count ?? 0
  const totalPages = Math.ceil(total / PAGE_SIZE)

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (f) setFile(f)
  }

  async function handleProcessar() {
    if (!file || !user) return
    await processarMutation.mutateAsync({
      file,
      banco,
      userId: user.id,
    })
    setFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const resultado = processarMutation.data

  return (
    <div className="space-y-6">
      {/* Upload area */}
      <div className="rounded-lg border-2 border-dashed border-slate-300 p-6">
        <div className="flex items-end gap-4">
          <div className="flex-1 max-w-xs">
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Banco
            </label>
            <Select value={banco} onValueChange={(v) => setBanco(v as BancoSuportado)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="santander">Santander</SelectItem>
                <SelectItem value="bradesco">Bradesco</SelectItem>
                <SelectItem value="caixa">Caixa</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex-1">
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Arquivo de Retorno (.ret)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".ret,.txt,.RET,.TXT"
              onChange={handleFileChange}
              className="block w-full text-sm text-slate-500 file:mr-4 file:rounded-md file:border-0 file:bg-slate-100 file:px-4 file:py-2 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
            />
          </div>

          <Button
            onClick={handleProcessar}
            disabled={!file || processarMutation.isPending}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {processarMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processando...
              </>
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" />
                Processar Retorno
              </>
            )}
          </Button>
        </div>

        {file && (
          <div className="mt-3 flex items-center gap-2 text-sm text-slate-600">
            <FileText className="h-4 w-4" />
            {file.name} ({(file.size / 1024).toFixed(1)} KB)
          </div>
        )}
      </div>

      {/* Resultado do processamento */}
      {resultado && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 space-y-2">
          <div className="flex items-center gap-2 font-medium text-green-800">
            <CheckCircle2 className="h-5 w-5" />
            Retorno processado com sucesso!
          </div>
          <div className="grid grid-cols-3 gap-4 text-sm">
            <div className="rounded-md bg-white p-3 text-center">
              <div className="text-2xl font-bold text-slate-800">{resultado.totalItens}</div>
              <div className="text-slate-500">Total de itens</div>
            </div>
            <div className="rounded-md bg-white p-3 text-center">
              <div className="text-2xl font-bold text-green-600">{resultado.totalPagos}</div>
              <div className="text-slate-500">Pagos com sucesso</div>
            </div>
            <div className="rounded-md bg-white p-3 text-center">
              <div className="text-2xl font-bold text-amber-600">{resultado.totalNaoEncontrados}</div>
              <div className="text-slate-500">Nao encontrados</div>
            </div>
          </div>
          {resultado.erros.length > 0 && (
            <div className="mt-2 text-xs text-red-600">
              <AlertTriangle className="mr-1 inline h-3 w-3" />
              {resultado.erros.length} erro(s) no parsing
            </div>
          )}
        </div>
      )}

      {/* Erro */}
      {processarMutation.isError && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <XCircle className="h-4 w-4" />
          {(processarMutation.error as Error).message}
        </div>
      )}

      {/* Lista de retornos processados */}
      <div>
        <h3 className="mb-3 text-sm font-medium text-slate-700">Retornos Processados</h3>

        {isLoading ? (
          <div className="space-y-2">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : retornos.length === 0 ? (
          <div className="rounded-lg border border-slate-200 p-6 text-center text-sm text-slate-500">
            Nenhum retorno processado ainda.
          </div>
        ) : (
          <div className="rounded-lg border border-slate-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Banco</TableHead>
                  <TableHead>Arquivo</TableHead>
                  <TableHead>Processado por</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {retornos.map((ret) => (
                  <TableRow key={ret.id}>
                    <TableCell className="text-sm">
                      {formatDate(ret.processado_em || ret.created_at)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {BANCO_LABELS[ret.banco as BancoSuportado] ?? ret.banco}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-slate-500">
                      {ret.arquivo_url ?? '—'}
                    </TableCell>
                    <TableCell className="text-sm text-slate-500">
                      {ret.users?.nome ?? '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Paginacao */}
        {totalPages > 1 && (
          <div className="mt-3 flex items-center justify-between text-sm text-slate-600">
            <span>
              {page * PAGE_SIZE + 1}-{Math.min((page + 1) * PAGE_SIZE, total)} de {total}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
