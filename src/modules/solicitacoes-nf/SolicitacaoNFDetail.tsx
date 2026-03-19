import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, XCircle, Loader2, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useAuth } from '@/contexts/AuthContext'
import { formatBRL, formatDate } from '@/lib/formatters'
import {
  useSolicitacaoNF,
  useProcessarSolicitacaoNF,
  useRejeitarSolicitacaoNF,
  useCancelarSolicitacaoNF,
  STATUS_SOL_LABELS,
  STATUS_SOL_VARIANT,
} from './useSolicitacoesNF'

export default function SolicitacaoNFDetail() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()

  const { data: sol, isLoading, error } = useSolicitacaoNF(id)
  const processarMutation = useProcessarSolicitacaoNF()
  const rejeitarMutation = useRejeitarSolicitacaoNF()
  const cancelarMutation = useCancelarSolicitacaoNF()

  const [showRejeitar, setShowRejeitar] = useState(false)
  const [motivoRejeicao, setMotivoRejeicao] = useState('')
  const [nfNumero, setNfNumero] = useState('')
  const [nfEmitida, setNfEmitida] = useState(false)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  if (error || !sol) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => navigate('/solicitacoes-nf')}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Voltar
        </Button>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error?.message ?? 'Solicitacao nao encontrada.'}
        </div>
      </div>
    )
  }

  const canProcess =
    user?.role === 'financeiro' || user?.role === 'gerente' || user?.role === 'diretoria'

  async function handleProcessar() {
    if (!user || !id) return
    await processarMutation.mutateAsync({
      id,
      userId: user.id,
      nfEmitida,
      nfNumero: nfNumero.trim() || undefined,
    })
  }

  async function handleRejeitar() {
    if (!user || !id || !motivoRejeicao.trim()) return
    await rejeitarMutation.mutateAsync({ id, userId: user.id, motivo: motivoRejeicao.trim() })
    setShowRejeitar(false)
    setMotivoRejeicao('')
  }

  async function handleCancelar() {
    if (!id) return
    await cancelarMutation.mutateAsync(id)
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/solicitacoes-nf')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex items-center gap-2 flex-1">
          <h1 className="text-2xl font-bold text-slate-800">Solicitacao de NF</h1>
          <Badge variant={STATUS_SOL_VARIANT[sol.status]}>
            {STATUS_SOL_LABELS[sol.status]}
          </Badge>
        </div>
      </div>

      {/* Informacoes Gerais */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Informacoes Gerais</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-slate-500">Solicitante</p>
              <p className="font-medium text-slate-800">{sol.users?.nome ?? '—'}</p>
            </div>
            <div>
              <p className="text-slate-500">Data</p>
              <p className="font-medium text-slate-800">{formatDate(sol.created_at)}</p>
            </div>
            <div>
              <p className="text-slate-500">Cliente</p>
              <p className="font-medium text-slate-800">{sol.clientes?.razao_social || '—'}</p>
            </div>
            <div>
              <p className="text-slate-500">Projeto</p>
              <p className="font-medium text-slate-800">{sol.projetos?.nome || '—'}</p>
            </div>
            <div>
              <p className="text-slate-500">BU</p>
              <p className="font-medium text-slate-800">{sol.business_units?.nome ?? '—'}</p>
            </div>
            <div>
              <p className="text-slate-500">Empresa</p>
              <p className="font-medium text-slate-800">{sol.empresas?.razao_social || '—'}</p>
            </div>
            <div>
              <p className="text-slate-500">Valor Total</p>
              <p className="text-lg font-bold text-slate-900">{formatBRL(sol.valor_total)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Descricao */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Descricao</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-700 whitespace-pre-wrap">{sol.descricao}</p>
        </CardContent>
      </Card>

      {/* Observacao */}
      {sol.observacao && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Observacao</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-700 whitespace-pre-wrap">{sol.observacao}</p>
          </CardContent>
        </Card>
      )}

      {/* Parcelas */}
      {sol.parcelas && sol.parcelas.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Parcelas</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Valor</TableHead>
                  <TableHead>Vencimento</TableHead>
                  <TableHead>Observacao</TableHead>
                  <TableHead>Conta a Receber</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sol.parcelas.map((parcela) => (
                  <TableRow key={parcela.id}>
                    <TableCell className="font-mono">{parcela.numero}</TableCell>
                    <TableCell>{formatBRL(parcela.valor)}</TableCell>
                    <TableCell>{formatDate(parcela.data_vencimento)}</TableCell>
                    <TableCell className="text-slate-600">
                      {parcela.observacao || '—'}
                    </TableCell>
                    <TableCell>
                      {parcela.conta_receber_id ? (
                        <Link
                          to={`/contas-a-receber/${parcela.conta_receber_id}`}
                          className="inline-flex items-center gap-1 text-blue-600 hover:underline text-sm"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Ver
                        </Link>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Motivo Rejeicao */}
      {sol.status === 'rejeitada' && sol.motivo_rejeicao && (
        <Card className="border-red-200 bg-red-50">
          <CardHeader>
            <CardTitle className="text-base text-red-700">Motivo da Rejeicao</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-red-700 whitespace-pre-wrap">{sol.motivo_rejeicao}</p>
          </CardContent>
        </Card>
      )}

      {/* Info Processamento */}
      {sol.status === 'emitida' && sol.processado_por && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Processamento</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-slate-500">Processado por</p>
                <p className="font-medium text-slate-800">{sol.processado_por}</p>
              </div>
              {sol.processado_em && (
                <div>
                  <p className="text-slate-500">Data do processamento</p>
                  <p className="font-medium text-slate-800">{formatDate(sol.processado_em)}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Acoes */}
      {sol.status === 'pendente' && canProcess && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Acoes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {showRejeitar && (
              <div className="space-y-2">
                <Textarea
                  value={motivoRejeicao}
                  onChange={(e) => setMotivoRejeicao(e.target.value)}
                  placeholder="Descreva o motivo da rejeicao..."
                  rows={3}
                />
                <div className="flex items-center gap-2">
                  <Button
                    onClick={handleRejeitar}
                    disabled={rejeitarMutation.isPending || !motivoRejeicao.trim()}
                    className="bg-red-600 hover:bg-red-700"
                  >
                    {rejeitarMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <XCircle className="h-4 w-4" />
                    )}
                    Confirmar Rejeicao
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setShowRejeitar(false)
                      setMotivoRejeicao('')
                    }}
                  >
                    Cancelar
                  </Button>
                </div>
              </div>
            )}

            {!showRejeitar && (
              <div className="space-y-4">
                {/* Campos de NF */}
                <div className="rounded-lg border p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={nfEmitida}
                        onChange={(e) => setNfEmitida(e.target.checked)}
                        className="h-4 w-4 rounded"
                      />
                      <span className="text-sm font-medium">NF ja foi emitida</span>
                    </label>
                  </div>
                  {nfEmitida && (
                    <div className="flex items-center gap-2">
                      <label className="text-sm text-slate-600">Numero da NF:</label>
                      <input
                        type="text"
                        value={nfNumero}
                        onChange={(e) => setNfNumero(e.target.value)}
                        placeholder="Ex: 12345"
                        className="rounded border px-3 py-1.5 text-sm w-40"
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3">
                <Button
                  onClick={handleProcessar}
                  disabled={processarMutation.isPending}
                  className="bg-emerald-600 hover:bg-emerald-700"
                >
                  {processarMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  Processar
                </Button>

                <Button
                  variant="outline"
                  onClick={() => setShowRejeitar(true)}
                  disabled={rejeitarMutation.isPending}
                  className="text-red-600 border-red-200 hover:bg-red-50"
                >
                  <XCircle className="h-4 w-4" />
                  Rejeitar
                </Button>
                </div>
              </div>
            )}

            {processarMutation.error && (
              <p className="text-sm text-red-600">{processarMutation.error.message}</p>
            )}
            {rejeitarMutation.error && (
              <p className="text-sm text-red-600">{rejeitarMutation.error.message}</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Cancelar (solicitante) */}
      {sol.status === 'pendente' && sol.created_by === user?.id && (
        <div className="flex justify-end">
          <Button
            variant="outline"
            onClick={handleCancelar}
            disabled={cancelarMutation.isPending}
            className="text-slate-600"
          >
            {cancelarMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : null}
            Cancelar Solicitacao
          </Button>
          {cancelarMutation.error && (
            <p className="text-sm text-red-600 ml-3 self-center">
              {cancelarMutation.error.message}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
