import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Eye,
  Download,
  Send,
  ChevronLeft,
  ChevronRight,
  Loader2,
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
import { formatBRL, formatDate } from '@/lib/formatters'
import { supabase } from '@/lib/supabase'
import {
  useRemessas,
  useMarcarEnviada,
  STATUS_REMESSA_LABELS,
  STATUS_REMESSA_COLORS,
  BANCO_LABELS,
  type RemessaFilters,
} from './useRemessas'
import type { BancoSuportado, StatusRemessa } from '@/types'

const PAGE_SIZE = 20

export default function RemessasListTab() {
  const navigate = useNavigate()
  const [bancoFiltro, setBancoFiltro] = useState<BancoSuportado | 'todos'>('todos')
  const [statusFiltro, setStatusFiltro] = useState<StatusRemessa | 'todos'>('todos')
  const [page, setPage] = useState(0)

  const filters: RemessaFilters = {
    banco: bancoFiltro,
    status: statusFiltro,
    page,
    pageSize: PAGE_SIZE,
  }

  const { data: result, isLoading } = useRemessas(filters)
  const marcarEnviada = useMarcarEnviada()

  const remessas = result?.data ?? []
  const total = result?.count ?? 0
  const totalPages = Math.ceil(total / PAGE_SIZE)

  async function handleDownload(arquivoUrl: string | undefined) {
    if (!arquivoUrl) return
    const { data } = await supabase.storage
      .from('cnab-remessas')
      .createSignedUrl(arquivoUrl, 60)

    if (data?.signedUrl) {
      window.open(data.signedUrl, '_blank')
    }
  }

  return (
    <div className="space-y-4">
      {/* Filtros */}
      <div className="flex items-center gap-3">
        <Select
          value={bancoFiltro}
          onValueChange={(v) => { setBancoFiltro(v as BancoSuportado | 'todos'); setPage(0) }}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Banco" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os bancos</SelectItem>
            <SelectItem value="santander">Santander</SelectItem>
            <SelectItem value="bradesco">Bradesco</SelectItem>
            <SelectItem value="caixa">Caixa</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={statusFiltro}
          onValueChange={(v) => { setStatusFiltro(v as StatusRemessa | 'todos'); setPage(0) }}
        >
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            <SelectItem value="gerada">Gerada</SelectItem>
            <SelectItem value="enviada">Enviada</SelectItem>
            <SelectItem value="processada">Processada</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Tabela */}
      {isLoading ? (
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : remessas.length === 0 ? (
        <div className="rounded-lg border border-slate-200 p-8 text-center text-sm text-slate-500">
          Nenhuma remessa encontrada.
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Banco</TableHead>
                <TableHead className="text-right">Registros</TableHead>
                <TableHead className="text-right">Valor Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Gerado por</TableHead>
                <TableHead className="text-right">Acoes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {remessas.map((rem) => (
                <TableRow key={rem.id}>
                  <TableCell className="text-sm">
                    {formatDate(rem.created_at)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {BANCO_LABELS[rem.banco as BancoSuportado] ?? rem.banco}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {rem.total_registros}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {formatBRL(rem.valor_total)}
                  </TableCell>
                  <TableCell>
                    <Badge className={STATUS_REMESSA_COLORS[rem.status as StatusRemessa] ?? ''}>
                      {STATUS_REMESSA_LABELS[rem.status as StatusRemessa] ?? rem.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-slate-500">
                    {rem.users?.nome ?? '—'}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/remessas/${rem.id}`)}
                        title="Ver detalhe"
                      >
                        <Eye className="h-4 w-4" />
                      </Button>

                      {rem.arquivo_url && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDownload(rem.arquivo_url)}
                          title="Download arquivo"
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                      )}

                      {rem.status === 'gerada' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => marcarEnviada.mutate(rem.id)}
                          disabled={marcarEnviada.isPending}
                          title="Marcar como enviada"
                        >
                          {marcarEnviada.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Send className="h-4 w-4" />
                          )}
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Paginacao */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-slate-600">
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
  )
}
