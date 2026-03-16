import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatBRL } from '@/lib/formatters'
import { Plus, Loader2, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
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
import { useFolhasPagamento } from './useFolhaPagamento'
import HelpButton from '@/components/HelpButton'
import { supabase } from '@/lib/supabase'

const STATUS_BADGE: Record<string, string> = {
  rascunho: 'bg-slate-100 text-slate-700 border-slate-200',
  conferido: 'bg-amber-100 text-amber-700 border-amber-200',
  aprovado: 'bg-green-100 text-green-700 border-green-200',
  pago: 'bg-blue-100 text-blue-700 border-blue-200',
}

const STATUS_LABEL: Record<string, string> = {
  rascunho: 'Rascunho',
  conferido: 'Conferido',
  aprovado: 'Aprovado',
  pago: 'Pago',
}

const PAGE_SIZE = 20


function formatCompetencia(comp: string): string {
  const d = new Date(comp + '-01')
  const formatted = d.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' })
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

interface BU {
  id: string
  nome: string
}

export default function FolhasPagamentoPage() {
  const navigate = useNavigate()
  const [competencia, setCompetencia] = useState('')
  const [buId, setBuId] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [bus, setBus] = useState<BU[]>([])

  useEffect(() => {
    async function fetchBUs() {
      const { data } = await supabase
        .from('business_units')
        .select('id, nome')
        .order('nome')
      setBus(data ?? [])
    }
    fetchBUs()
  }, [])

  const { data, isLoading } = useFolhasPagamento({
    competencia: competencia || undefined,
    bu_id: buId || undefined,
    status: status || undefined,
    page,
    pageSize: PAGE_SIZE,
  })

  const folhas = data?.data ?? []
  const total = data?.count ?? 0
  const totalPages = Math.ceil(total / PAGE_SIZE)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Folha de Pagamento</h1>
        <div className="flex items-center gap-2">
          <HelpButton pageId="folha-pagamento" />
          <Button onClick={() => navigate('/folha-pagamento/nova')}>
            <Plus className="h-4 w-4 mr-2" />
            Nova Folha
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4 mb-6">
            <Input
              type="month"
              value={competencia}
              onChange={(e) => { setCompetencia(e.target.value); setPage(1) }}
              className="w-48"
              placeholder="Competencia"
            />
            <Select value={buId} onValueChange={(v) => { setBuId(v === '_all' ? '' : v); setPage(1) }}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Todas as BUs" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_all">Todas as BUs</SelectItem>
                {bus.map((bu) => (
                  <SelectItem key={bu.id} value={bu.id}>{bu.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={(v) => { setStatus(v === '_all' ? '' : v); setPage(1) }}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Todos os status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_all">Todos os status</SelectItem>
                <SelectItem value="rascunho">Rascunho</SelectItem>
                <SelectItem value="conferido">Conferido</SelectItem>
                <SelectItem value="aprovado">Aprovado</SelectItem>
                <SelectItem value="pago">Pago</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
            </div>
          ) : folhas.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <FileText className="h-12 w-12 mb-3" />
              <p className="text-sm">Nenhuma folha encontrada.</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Competencia</TableHead>
                    <TableHead>BU</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total Bruto</TableHead>
                    <TableHead className="text-right">Total Liquido</TableHead>
                    <TableHead>Criado em</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {folhas.map((f: any) => (
                    <TableRow
                      key={f.id}
                      className="cursor-pointer hover:bg-slate-50"
                      onClick={() => navigate(`/folha-pagamento/${f.id}`)}
                    >
                      <TableCell className="font-medium">
                        {formatCompetencia(f.competencia)}
                      </TableCell>
                      <TableCell>{f.business_units?.nome ?? '-'}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={STATUS_BADGE[f.status] ?? ''}
                        >
                          {STATUS_LABEL[f.status] ?? f.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatBRL(f.total_bruto)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatBRL(f.total_liquido)}
                      </TableCell>
                      <TableCell className="text-sm text-slate-500">
                        {new Date(f.created_at).toLocaleDateString('pt-BR')}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-4">
                  <span className="text-sm text-slate-500">
                    {total} folha{total !== 1 ? 's' : ''} encontrada{total !== 1 ? 's' : ''}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page === 1}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      Anterior
                    </Button>
                    <span className="text-sm text-slate-600">
                      {page} / {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Proximo
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
