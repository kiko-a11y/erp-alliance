import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Download,
  Send,
  Loader2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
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
  useRemessa,
  useMarcarEnviada,
  STATUS_REMESSA_LABELS,
  STATUS_REMESSA_COLORS,
  BANCO_LABELS,
} from './useRemessas'
import type { BancoSuportado, StatusRemessa } from '@/types'

export default function RemessaDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: remessa, isLoading } = useRemessa(id)
  const marcarEnviada = useMarcarEnviada()

  async function handleDownload() {
    if (!remessa?.arquivo_url) return
    const { data } = await supabase.storage
      .from('cnab-remessas')
      .createSignedUrl(remessa.arquivo_url, 60)
    if (data?.signedUrl) {
      window.open(data.signedUrl, '_blank')
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!remessa) {
    return (
      <div className="text-center text-slate-500">
        Remessa nao encontrada.
      </div>
    )
  }

  const banco = remessa.banco as BancoSuportado
  const status = remessa.status as StatusRemessa
  const itens = remessa.remessa_itens ?? []

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/remessas')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Remessa — {BANCO_LABELS[banco] ?? banco}
            </h1>
            <p className="text-sm text-slate-500">
              {formatDate(remessa.created_at)} — {remessa.total_registros} registros
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge className={STATUS_REMESSA_COLORS[status]}>
            {STATUS_REMESSA_LABELS[status]}
          </Badge>

          {remessa.arquivo_url && (
            <Button variant="outline" size="sm" onClick={handleDownload}>
              <Download className="mr-2 h-4 w-4" />
              Download
            </Button>
          )}

          {status === 'gerada' && (
            <Button
              size="sm"
              onClick={() => marcarEnviada.mutate(remessa.id)}
              disabled={marcarEnviada.isPending}
            >
              {marcarEnviada.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Send className="mr-2 h-4 w-4" />
              )}
              Marcar Enviada
            </Button>
          )}
        </div>
      </div>

      {/* Resumo */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-slate-800">{remessa.total_registros}</div>
            <div className="text-xs text-slate-500">Registros</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-blue-600">{formatBRL(remessa.valor_total)}</div>
            <div className="text-xs text-slate-500">Valor Total</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-slate-800">{itens.length}</div>
            <div className="text-xs text-slate-500">Pagamentos</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-sm font-medium text-slate-800">{remessa.users?.nome ?? '—'}</div>
            <div className="text-xs text-slate-500">Gerado por</div>
          </CardContent>
        </Card>
      </div>

      {/* Lista de itens */}
      <div>
        <h2 className="mb-3 text-sm font-medium text-slate-700">Pagamentos incluidos</h2>
        {itens.length === 0 ? (
          <div className="rounded-lg border border-slate-200 p-6 text-center text-sm text-slate-500">
            Nenhum item encontrado.
          </div>
        ) : (
          <div className="rounded-lg border border-slate-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nosso Numero</TableHead>
                  <TableHead>Fornecedor</TableHead>
                  <TableHead>Projeto</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead>Status CP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {itens.map((item) => {
                  const cp = item.contas_pagar
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="font-mono text-xs">
                        {item.nosso_numero}
                      </TableCell>
                      <TableCell className="text-sm">
                        {cp?.fornecedores?.razao_social ?? '—'}
                      </TableCell>
                      <TableCell className="text-sm text-slate-500">
                        {cp?.projetos?.nome ?? '—'}
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm">
                        {cp ? formatBRL(cp.valor) : '—'}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {cp?.status ?? item.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  )
}
