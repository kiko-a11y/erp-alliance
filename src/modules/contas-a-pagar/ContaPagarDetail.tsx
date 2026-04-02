import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Loader2,
  Pencil,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ExternalLink,
  AlertTriangle,
  Copy,
  Check,
  FileText,
  Upload,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { formatBRL, formatDate, formatDateTime, formatCNPJ, formatCPF } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import {
  useContaPagar,
  useAprovarContaPagar,
  useApprovalThreshold,
  useUploadComprovante,
  getNFUrl,
  getComprovanteUrl,
  STATUS_LABELS,
  STATUS_COLORS,
  FORMA_PAGAMENTO_LABELS,
} from './useContasPagar'
import RegistrarPagamentoDialog from './RegistrarPagamentoDialog'

export default function ContaPagarDetail() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()

  const { data: conta, isLoading, error } = useContaPagar(id)
  const aprovarMutation = useAprovarContaPagar()
  const { data: threshold } = useApprovalThreshold()

  const uploadComprovanteMutation = useUploadComprovante()

  const [justificativa, setJustificativa] = useState('')
  const [acaoSelecionada, setAcaoSelecionada] = useState<'aprovado' | 'rejeitado' | 'devolvido' | null>(null)
  const [loadingNf, setLoadingNf] = useState(false)
  const [loadingComprovante, setLoadingComprovante] = useState<'auto' | 'manual' | null>(null)
  const [copied, setCopied] = useState(false)
  const [pagamentoDialogOpen, setPagamentoDialogOpen] = useState(false)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  if (error || !conta) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Voltar
        </Button>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error?.message ?? 'Conta nao encontrada.'}
        </div>
      </div>
    )
  }

  const podeEditar = conta.status === 'pendente' || conta.status === 'devolvido'
  const userRole = user?.role

  // Determinar se o usuario pode aprovar
  const podeAprovarGerente =
    (userRole === 'gerente' || userRole === 'diretoria') && conta.status === 'pendente'
  const podeAprovarDiretoria =
    userRole === 'diretoria' && (conta.status === 'aprovado_gerente' || conta.status === 'pendente')
  const podeAprovar = podeAprovarGerente || podeAprovarDiretoria

  // Diretoria sempre aprova como diretoria (pula etapa gerente)
  const nivelAprovacao: 'gerente' | 'diretoria' = userRole === 'diretoria' ? 'diretoria' : 'gerente'

  // Verificar se precisa aprovacao diretoria
  const precisaDiretoria = conta.valor >= (threshold ?? 1000000)

  async function handleAprovar(acao: 'aprovado' | 'rejeitado' | 'devolvido') {
    if (!user || !conta) return

    if ((acao === 'rejeitado' || acao === 'devolvido') && !justificativa.trim()) {
      setAcaoSelecionada(acao)
      return
    }

    try {
      await aprovarMutation.mutateAsync({
        contaId: conta!.id,
        nivel: nivelAprovacao,
        acao,
        aprovadorId: user.id,
        justificativa: justificativa.trim() || undefined,
      })

      setJustificativa('')
      setAcaoSelecionada(null)
    } catch {
      // Erro exibido via aprovarMutation.error abaixo
    }
  }

  async function handleOpenNF() {
    if (!conta?.arquivo_nf_url) return
    setLoadingNf(true)
    try {
      const url = await getNFUrl(conta.arquivo_nf_url)
      window.open(url, '_blank')
    } catch {
      // silently fail
    } finally {
      setLoadingNf(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-800">
                {conta.numero_programacao && (
                  <span className="inline-flex items-center gap-1 text-slate-500 font-mono mr-2">
                    {conta.numero_programacao}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        navigator.clipboard.writeText(conta.numero_programacao!)
                        setCopied(true)
                        setTimeout(() => setCopied(false), 2000)
                      }}
                      className="p-1 rounded hover:bg-slate-100 transition-colors"
                      title="Copiar codigo"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-slate-400" />}
                    </button>
                  </span>
                )}
                {conta.descricao}
              </h1>
              <Badge variant={(STATUS_COLORS[conta.status] || 'secondary') as 'warning' | 'info' | 'success' | 'secondary'}>
                {STATUS_LABELS[conta.status] || conta.status}
              </Badge>
            </div>
            <p className="text-sm text-slate-500">
              Criado em {formatDateTime(conta.created_at)}
              {conta.users?.nome ? ` por ${conta.users.nome}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {podeEditar && (
            <Button variant="outline" onClick={() => navigate(`/contas-a-pagar/${id}/editar`)}>
              <Pencil className="h-4 w-4" />
              Editar
            </Button>
          )}
          {conta && ['aprovado_gerente', 'aprovado_diretoria', 'parcial'].includes(conta.status) &&
            (user?.role === 'financeiro' || user?.role === 'diretoria') && (
            <Button
              type="button"
              className="bg-emerald-600 hover:bg-emerald-700"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setPagamentoDialogOpen(true)
              }}
            >
              Registrar Pagamento
            </Button>
          )}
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
              <p className="text-slate-500">Vinculacao</p>
              <p className="font-medium text-slate-800">
                {conta.projetos?.nome ? (
                  <>Projeto: {conta.projetos.nome}</>
                ) : conta.plano_contas_admin ? (
                  <>{conta.plano_contas_admin.codigo} - {conta.plano_contas_admin.nome}</>
                ) : '-'}
              </p>
            </div>
            {conta.projeto_subgrupos?.nome && (
              <div>
                <p className="text-slate-500">Tipo de Custo</p>
                <p className="font-medium text-slate-800">{conta.projeto_subgrupos.nome}</p>
              </div>
            )}
            <div>
              <p className="text-slate-500">Tipo</p>
              <p className="font-medium text-slate-800">
                {(conta as any).tipo_item === 'produto' ? 'Produto' : 'Servico'}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Business Unit</p>
              <p className="font-medium text-slate-800">{conta.business_units?.nome ?? '-'}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Fornecedor */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Fornecedor</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-slate-500">Razao Social</p>
              <p className="font-medium text-slate-800">{conta.fornecedores?.razao_social ?? '-'}</p>
            </div>
            <div>
              <p className="text-slate-500">CNPJ / CPF</p>
              <p className="font-medium text-slate-800 font-mono">
                {conta.fornecedores?.cnpj
                  ? formatCNPJ(conta.fornecedores.cnpj)
                  : conta.fornecedores?.cpf
                    ? formatCPF(conta.fornecedores.cpf)
                    : '-'}
              </p>
            </div>
            {conta.fornecedores?.dados_bancarios && (
              <>
                {conta.fornecedores.dados_bancarios.banco && (
                  <div>
                    <p className="text-slate-500">Banco</p>
                    <p className="font-medium text-slate-800">
                      {conta.fornecedores.dados_bancarios.banco}
                      {conta.fornecedores.dados_bancarios.agencia && ` | Ag: ${conta.fornecedores.dados_bancarios.agencia}`}
                      {conta.fornecedores.dados_bancarios.conta && ` | CC: ${conta.fornecedores.dados_bancarios.conta}`}
                    </p>
                  </div>
                )}
                {conta.fornecedores.dados_bancarios.pix && (
                  <div>
                    <p className="text-slate-500">PIX ({conta.fornecedores.dados_bancarios.tipo_pix ?? 'chave'})</p>
                    <p className="font-medium text-slate-800">{conta.fornecedores.dados_bancarios.pix}</p>
                  </div>
                )}
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Valores */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Valores</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div>
              <p className="text-slate-500">Quantidade</p>
              <p className="font-medium text-slate-800">{conta.quantidade ?? 1}</p>
            </div>
            <div>
              <p className="text-slate-500">Valor Unitario</p>
              <p className="font-medium text-slate-800">{formatBRL(conta.valor_unitario ?? 0)}</p>
            </div>
            <div>
              <p className="text-slate-500">Valor Total</p>
              <p className="text-lg font-bold text-slate-900">{formatBRL(conta.valor)}</p>
            </div>
            <div>
              <p className="text-slate-500">Valor Pago</p>
              <p className="font-medium text-emerald-700">{formatBRL(conta.valor_pago)}</p>
            </div>
          </div>

          {precisaDiretoria && (
            <div className="mt-3 flex items-center gap-2 text-xs text-amber-700">
              <AlertTriangle className="h-3.5 w-3.5" />
              Valor acima de {formatBRL(threshold ?? 1000000)} — requer aprovacao da diretoria
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagamento */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pagamento</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-slate-500">Data de Pagamento Desejada</p>
              <p className="font-medium text-slate-800">{formatDate(conta.data_pagamento_desejada)}</p>
            </div>
            <div>
              <p className="text-slate-500">Forma de Pagamento</p>
              <p className="font-medium text-slate-800">
                {FORMA_PAGAMENTO_LABELS[conta.forma_pagamento] || conta.forma_pagamento}
              </p>
            </div>
            {conta.contas_bancarias && (
              <div>
                <p className="text-slate-500">Conta Bancaria de Origem</p>
                <p className="font-medium text-slate-800">
                  {conta.contas_bancarias.nome} ({conta.contas_bancarias.banco_nome})
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Nota Fiscal */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Nota Fiscal</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-slate-500">Numero NF</p>
              <p className="font-medium text-slate-800">{conta.numero_nf || '-'}</p>
            </div>
            <div>
              <p className="text-slate-500">Arquivo</p>
              {conta.arquivo_nf_url ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleOpenNF}
                  disabled={loadingNf}
                >
                  {loadingNf ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ExternalLink className="h-4 w-4" />
                  )}
                  Abrir NF
                </Button>
              ) : (
                <p className="text-slate-400">Nenhum arquivo</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Comprovante de Pagamento */}
      {['pago', 'parcial', 'conciliado'].includes(conta.status) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Comprovante de Pagamento</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              {/* Aviso de Pagamento (gerado automaticamente) */}
              {conta.comprovante_auto_url ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-blue-600 border-blue-200 hover:bg-blue-50"
                  disabled={loadingComprovante === 'auto'}
                  onClick={async () => {
                    setLoadingComprovante('auto')
                    try {
                      const url = await getComprovanteUrl(conta.comprovante_auto_url!)
                      window.open(url, '_blank')
                    } catch { /* silently fail */ }
                    finally { setLoadingComprovante(null) }
                  }}
                >
                  {loadingComprovante === 'auto' ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-1" />
                  ) : (
                    <FileText className="h-4 w-4 mr-1" />
                  )}
                  Aviso de Pagamento
                </Button>
              ) : (
                <p className="text-xs text-slate-400">Aviso de pagamento nao disponivel</p>
              )}

              {/* Comprovante Bancário (upload manual) */}
              {conta.comprovante_url ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                  disabled={loadingComprovante === 'manual'}
                  onClick={async () => {
                    setLoadingComprovante('manual')
                    try {
                      const url = await getComprovanteUrl(conta.comprovante_url!)
                      window.open(url, '_blank')
                    } catch { /* silently fail */ }
                    finally { setLoadingComprovante(null) }
                  }}
                >
                  {loadingComprovante === 'manual' ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-1" />
                  ) : (
                    <ExternalLink className="h-4 w-4 mr-1" />
                  )}
                  Comprovante Bancario
                </Button>
              ) : null}

              {/* Upload de comprovante (financeiro/diretoria) */}
              {(userRole === 'financeiro' || userRole === 'diretoria') && (
                <label className="cursor-pointer">
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (!file || !conta) return
                      await uploadComprovanteMutation.mutateAsync({ contaId: conta.id, file })
                      e.target.value = ''
                    }}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    disabled={uploadComprovanteMutation.isPending}
                  >
                    <span>
                      {uploadComprovanteMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-1" />
                      ) : (
                        <Upload className="h-4 w-4 mr-1" />
                      )}
                      {conta.comprovante_url ? 'Substituir Comprovante' : 'Enviar Comprovante'}
                    </span>
                  </Button>
                </label>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Historico de Aprovacoes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Historico de Aprovacoes</CardTitle>
        </CardHeader>
        <CardContent>
          {conta.aprovacoes.length === 0 ? (
            <p className="text-sm text-slate-400">Nenhuma aprovacao registrada.</p>
          ) : (
            <div className="space-y-3">
              {conta.aprovacoes.map((apr) => (
                <div key={apr.id} className="flex items-start gap-3 border-l-2 border-slate-200 pl-4">
                  <div className="mt-0.5">
                    {apr.acao === 'aprovado' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : apr.acao === 'rejeitado' ? (
                      <XCircle className="h-4 w-4 text-red-500" />
                    ) : (
                      <RotateCcw className="h-4 w-4 text-amber-500" />
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-slate-800">
                        {apr.aprovador?.nome ?? 'Usuario'}
                      </p>
                      <Badge
                        variant={apr.acao === 'aprovado' ? 'success' : apr.acao === 'rejeitado' ? 'destructive' : 'warning'}
                        className="text-[10px]"
                      >
                        {apr.acao === 'aprovado' ? 'Aprovado' : apr.acao === 'rejeitado' ? 'Rejeitado' : 'Devolvido'}
                      </Badge>
                      <Badge variant="outline" className="text-[10px]">
                        {apr.nivel === 'gerente' ? 'Gerente' : 'Diretoria'}
                      </Badge>
                    </div>
                    {apr.justificativa && (
                      <p className="mt-0.5 text-sm text-slate-600">{apr.justificativa}</p>
                    )}
                    <p className="mt-0.5 text-xs text-slate-400">{formatDateTime(apr.created_at)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Acoes de Aprovacao */}
      {podeAprovar && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Acoes de Aprovacao</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Campo justificativa (aparece ao rejeitar/devolver) */}
            {acaoSelecionada && (
              <div className="space-y-2">
                <Label>
                  Justificativa *
                  <span className="text-xs text-slate-400 ml-1">
                    (obrigatoria para {acaoSelecionada === 'rejeitado' ? 'rejeitar' : 'devolver'})
                  </span>
                </Label>
                <Textarea
                  value={justificativa}
                  onChange={(e) => setJustificativa(e.target.value)}
                  placeholder="Descreva o motivo..."
                  rows={3}
                />
              </div>
            )}

            <div className="flex items-center gap-3">
              <Button
                onClick={() => handleAprovar('aprovado')}
                disabled={aprovarMutation.isPending}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                {aprovarMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Aprovar
              </Button>

              <Button
                variant="outline"
                onClick={() => {
                  setAcaoSelecionada('devolvido')
                  if (justificativa.trim()) handleAprovar('devolvido')
                }}
                disabled={aprovarMutation.isPending}
              >
                <RotateCcw className="h-4 w-4" />
                Devolver
              </Button>

              <Button
                variant="outline"
                onClick={() => {
                  setAcaoSelecionada('rejeitado')
                  if (justificativa.trim()) handleAprovar('rejeitado')
                }}
                disabled={aprovarMutation.isPending}
                className="text-red-600 border-red-200 hover:bg-red-50"
              >
                <XCircle className="h-4 w-4" />
                Rejeitar
              </Button>
            </div>

            {aprovarMutation.error && (
              <p className="text-sm text-red-600">{aprovarMutation.error.message}</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Dialog Registrar Pagamento */}
      {conta && (
        <RegistrarPagamentoDialog
          open={pagamentoDialogOpen}
          onOpenChange={setPagamentoDialogOpen}
          conta={conta}
        />
      )}
    </div>
  )
}
