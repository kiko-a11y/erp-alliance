import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Loader2,
  Pencil,
  Send,
  FileDown,
  Trash2,
  Check,
  Link,
  Plus,
  XCircle,
  Mail,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { useToast } from '@/components/ui/use-toast'
import { formatBRL, formatDate, formatDateTime } from '@/lib/formatters'
import {
  useContrato,
  useUpdateContratoStatus,
  useDeleteContrato,
  useUploadContratoPDF,
} from './useContratos'
import {
  useContratoAssinaturas,
  useCreateAssinatura,
  useDeleteAssinatura,
  type AssinaturaInsert,
} from './useContratoAssinaturas'
import ContratoPreview from './components/ContratoPreview'
import { gerarContratoPDF } from './gerarContratoPDF'
import type { StatusContratoDoc, TipoSignatario, ContratoAssinatura } from '@/types'

// ---------- Status config ----------

const STATUS_CONFIG: Record<StatusContratoDoc, { label: string; variant: 'secondary' | 'warning' | 'success' | 'destructive' }> = {
  rascunho: { label: 'Rascunho', variant: 'secondary' },
  enviado: { label: 'Enviado', variant: 'warning' },
  assinado: { label: 'Assinado', variant: 'success' },
  cancelado: { label: 'Cancelado', variant: 'destructive' },
}

const TIPO_SIGNATARIO_LABELS: Record<TipoSignatario, string> = {
  contratante: 'Contratante',
  contratada: 'Contratada',
  testemunha: 'Testemunha',
}

// ---------- Component ----------

export default function ContratoDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { toast } = useToast()

  const { data: contrato, isLoading, error } = useContrato(id)
  const { data: assinaturas, isLoading: loadingAssinaturas } = useContratoAssinaturas(id)
  const updateStatusMutation = useUpdateContratoStatus()
  const deleteMutation = useDeleteContrato()
  const uploadPDFMutation = useUploadContratoPDF()
  const createAssinaturaMutation = useCreateAssinatura()
  const deleteAssinaturaMutation = useDeleteAssinatura()

  const [addSignDialog, setAddSignDialog] = useState(false)
  const [signForm, setSignForm] = useState({
    nome_signatario: '',
    email_signatario: '',
    cpf_signatario: '',
    tipo: 'contratante' as TipoSignatario,
  })
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [generatingPDF, setGeneratingPDF] = useState(false)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  if (error || !contrato) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => navigate('/contratos')}>
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Button>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error?.message ?? 'Contrato nao encontrado.'}
        </div>
      </div>
    )
  }

  const statusCfg = STATUS_CONFIG[contrato.status]

  // ---------- Handlers ----------

  // contrato is guaranteed non-null after early return above
  const c = contrato!

  async function handleEnviarParaAssinatura() {
    if (!assinaturas || assinaturas.length === 0) {
      toast({
        title: 'Sem signatarios',
        description: 'Adicione pelo menos um signatario antes de enviar.',
        variant: 'destructive',
      })
      return
    }
    try {
      await updateStatusMutation.mutateAsync({ id: c.id, status: 'enviado' })

      // Send emails to signatarios who have email
      const signatariosComEmail = assinaturas.filter(a => a.email_signatario)
      if (signatariosComEmail.length > 0) {
        try {
          const emailRes = await fetch('/api/send-contract-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contrato_numero: c.numero,
              contrato_assunto: c.assunto,
              signatarios: signatariosComEmail.map(a => ({
                nome: a.nome_signatario,
                email: a.email_signatario,
                token: a.token,
                tipo: a.tipo,
              })),
            }),
          })
          const emailData = await emailRes.json()
          toast({ title: 'Contrato enviado!', description: emailData.message })
        } catch {
          toast({
            title: 'Contrato enviado, mas email falhou',
            description: 'Os links de assinatura foram gerados. Copie e envie manualmente.',
            variant: 'warning' as 'destructive',
          })
        }
      } else {
        toast({
          title: 'Contrato enviado!',
          description: 'Nenhum signatario tem email. Copie os links e envie manualmente.',
        })
      }
    } catch (err: unknown) {
      toast({
        title: 'Erro ao enviar',
        description: err instanceof Error ? err.message : 'Erro desconhecido',
        variant: 'destructive',
      })
    }
  }

  async function handleCancelarEnvio() {
    try {
      await updateStatusMutation.mutateAsync({ id: c.id, status: 'rascunho' })
      toast({ title: 'Envio cancelado. Status voltou para rascunho.' })
    } catch (err: unknown) {
      toast({
        title: 'Erro ao cancelar',
        description: err instanceof Error ? err.message : 'Erro desconhecido',
        variant: 'destructive',
      })
    }
  }

  async function handleDelete() {
    if (!window.confirm('Deseja realmente excluir este contrato?')) return
    try {
      await deleteMutation.mutateAsync(c.id)
      toast({ title: 'Contrato excluido.' })
      navigate('/contratos')
    } catch (err: unknown) {
      toast({
        title: 'Erro ao excluir',
        description: err instanceof Error ? err.message : 'Erro desconhecido',
        variant: 'destructive',
      })
    }
  }

  async function handleGerarPDF() {
    setGeneratingPDF(true)
    try {
      const blob = gerarContratoPDF({
        numero: c.numero,
        assunto: c.assunto,
        bu_nome: c.business_unit?.nome ?? '',
        conteudo_html: c.conteudo_final_html ?? '',
        assinaturas: (assinaturas ?? []).map((a) => ({
          nome: a.nome_signatario,
          tipo: TIPO_SIGNATARIO_LABELS[a.tipo],
          assinado_em: a.assinado_em,
          assinatura_img_url: a.assinatura_img_url,
        })),
      })

      // Upload to storage
      const fileName = `contrato-${c.numero}.pdf`
      await uploadPDFMutation.mutateAsync({
        contratoId: c.id,
        blob,
        fileName,
      })

      // Also trigger download
      const downloadUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = downloadUrl
      a.download = fileName
      a.click()
      URL.revokeObjectURL(downloadUrl)

      toast({ title: 'PDF gerado e salvo com sucesso!' })
    } catch (err: unknown) {
      toast({
        title: 'Erro ao gerar PDF',
        description: err instanceof Error ? err.message : 'Erro desconhecido',
        variant: 'destructive',
      })
    } finally {
      setGeneratingPDF(false)
    }
  }

  function handleCopySignLink(assinatura: ContratoAssinatura) {
    const url = `https://www.nasala.app.br/contratos/assinar/${assinatura.token}`
    navigator.clipboard.writeText(url)
    setCopiedId(assinatura.id)
    setTimeout(() => setCopiedId(null), 2000)
    toast({ title: 'Link copiado!' })
  }

  async function handleAddSignatario() {
    if (!signForm.nome_signatario.trim()) {
      toast({ title: 'Informe o nome do signatario', variant: 'destructive' })
      return
    }
    try {
      const input: AssinaturaInsert = {
        contrato_id: c.id,
        nome_signatario: signForm.nome_signatario,
        email_signatario: signForm.email_signatario || undefined,
        cpf_signatario: signForm.cpf_signatario || undefined,
        tipo: signForm.tipo,
      }
      await createAssinaturaMutation.mutateAsync(input)
      toast({ title: 'Signatario adicionado!' })
      setAddSignDialog(false)
      setSignForm({ nome_signatario: '', email_signatario: '', cpf_signatario: '', tipo: 'contratante' })
    } catch (err: unknown) {
      toast({
        title: 'Erro ao adicionar signatario',
        description: err instanceof Error ? err.message : 'Erro desconhecido',
        variant: 'destructive',
      })
    }
  }

  async function handleDeleteSignatario(assinaturaId: string) {
    if (!window.confirm('Remover este signatario?')) return
    try {
      await deleteAssinaturaMutation.mutateAsync(assinaturaId)
      toast({ title: 'Signatario removido.' })
    } catch (err: unknown) {
      toast({
        title: 'Erro ao remover',
        description: err instanceof Error ? err.message : 'Erro desconhecido',
        variant: 'destructive',
      })
    }
  }

  function getParteNome() {
    if (c.cliente) {
      return c.cliente.nome_fantasia || c.cliente.razao_social
    }
    if (c.fornecedor) {
      return c.fornecedor.nome_fantasia || c.fornecedor.razao_social
    }
    return '-'
  }

  // ---------- Render ----------

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/contratos')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-800">
                {contrato.numero}
              </h1>
              <Badge variant={statusCfg.variant}>
                {statusCfg.label}
              </Badge>
            </div>
            <p className="text-sm text-slate-500">{contrato.assunto}</p>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2">
          {contrato.status === 'rascunho' && (
            <>
              <Button variant="outline" onClick={() => navigate(`/contratos/${contrato.id}/editar`)}>
                <Pencil className="h-4 w-4" />
                Editar
              </Button>
              <Button onClick={handleEnviarParaAssinatura} disabled={updateStatusMutation.isPending}>
                {updateStatusMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Enviar para Assinatura
              </Button>
              <Button
                variant="outline"
                onClick={handleGerarPDF}
                disabled={generatingPDF}
              >
                {generatingPDF ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
                Gerar PDF
              </Button>
              <Button variant="destructive" size="icon" onClick={handleDelete} disabled={deleteMutation.isPending}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          )}

          {contrato.status === 'enviado' && (
            <>
              <Button variant="outline" onClick={handleCancelarEnvio} disabled={updateStatusMutation.isPending}>
                <XCircle className="h-4 w-4" />
                Cancelar Envio
              </Button>
              <Button
                variant="outline"
                onClick={handleGerarPDF}
                disabled={generatingPDF}
              >
                {generatingPDF ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
                Gerar PDF
              </Button>
            </>
          )}

          {contrato.status === 'assinado' && (
            <Button
              variant="outline"
              onClick={handleGerarPDF}
              disabled={generatingPDF}
            >
              {generatingPDF ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
              Gerar PDF
            </Button>
          )}
        </div>
      </div>

      {/* Info Section */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {/* Contract Info Card */}
          <Card>
            <CardHeader>
              <CardTitle>Informacoes do Contrato</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium text-slate-400">BU</p>
                  <p className="text-sm text-slate-700">{contrato.business_unit?.nome ?? '-'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-400">Projeto</p>
                  <p className="text-sm text-slate-700">{contrato.projeto?.nome ?? '-'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-400">Cliente/Fornecedor</p>
                  <p className="text-sm text-slate-700">{getParteNome()}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-400">Valor</p>
                  <p className="text-sm font-medium text-slate-700">
                    {contrato.valor_centavos > 0 ? formatBRL(contrato.valor_centavos) : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-400">Data Inicio</p>
                  <p className="text-sm text-slate-700">
                    {contrato.data_inicio ? formatDate(contrato.data_inicio) : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-400">Data Fim</p>
                  <p className="text-sm text-slate-700">
                    {contrato.data_fim ? formatDate(contrato.data_fim) : '-'}
                  </p>
                </div>
                {contrato.modelo?.nome && (
                  <div>
                    <p className="text-xs font-medium text-slate-400">Modelo</p>
                    <p className="text-sm text-slate-700">{contrato.modelo.nome}</p>
                  </div>
                )}
                {contrato.arquivo_pdf_url && (
                  <div>
                    <p className="text-xs font-medium text-slate-400">PDF</p>
                    <a
                      href={contrato.arquivo_pdf_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-blue-600 underline hover:text-blue-800"
                    >
                      Abrir PDF
                    </a>
                  </div>
                )}
              </div>

              {contrato.observacoes && (
                <>
                  <Separator className="my-4" />
                  <div>
                    <p className="text-xs font-medium text-slate-400">Observacoes</p>
                    <p className="mt-1 text-sm text-slate-700 whitespace-pre-wrap">{contrato.observacoes}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Preview Section */}
          {contrato.conteudo_final_html && (
            <Card>
              <CardHeader>
                <CardTitle>Conteudo do Contrato</CardTitle>
              </CardHeader>
              <CardContent>
                <ContratoPreview html={contrato.conteudo_final_html} />
              </CardContent>
            </Card>
          )}
        </div>

        {/* Signatures Section */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Assinaturas</CardTitle>
              {(contrato.status === 'rascunho' || contrato.status === 'enviado') && (
                <Button size="sm" variant="outline" onClick={() => setAddSignDialog(true)}>
                  <Plus className="h-4 w-4" />
                  Adicionar
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {loadingAssinaturas ? (
                <div className="flex justify-center py-4">
                  <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
                </div>
              ) : !assinaturas || assinaturas.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-4">
                  Nenhum signatario adicionado.
                </p>
              ) : (
                <div className="space-y-4">
                  {assinaturas.map((assinatura) => (
                    <div
                      key={assinatura.id}
                      className="rounded-lg border border-slate-200 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-sm text-slate-800">
                            {assinatura.nome_signatario}
                          </p>
                          <p className="text-xs text-slate-500">
                            {TIPO_SIGNATARIO_LABELS[assinatura.tipo]}
                          </p>
                        </div>
                        <Badge
                          variant={assinatura.status === 'assinado' ? 'success' : 'secondary'}
                        >
                          {assinatura.status === 'assinado' ? 'Assinado' : 'Pendente'}
                        </Badge>
                      </div>

                      {assinatura.email_signatario && (
                        <p className="flex items-center gap-1 text-xs text-slate-500">
                          <Mail className="h-3 w-3" />
                          {assinatura.email_signatario}
                        </p>
                      )}

                      {assinatura.status === 'assinado' && assinatura.assinado_em && (
                        <p className="text-xs text-emerald-600">
                          Assinado em {formatDateTime(assinatura.assinado_em)}
                        </p>
                      )}

                      {assinatura.status === 'assinado' && assinatura.assinatura_img_url && (
                        <div className="rounded border border-slate-100 bg-slate-50 p-2">
                          <img
                            src={assinatura.assinatura_img_url}
                            alt={`Assinatura de ${assinatura.nome_signatario}`}
                            className="h-16 object-contain"
                          />
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        {(contrato.status === 'enviado' || contrato.status === 'rascunho') && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCopySignLink(assinatura)}
                          >
                            {copiedId === assinatura.id ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <Link className="h-3 w-3" />
                            )}
                            <span className="text-xs">
                              {copiedId === assinatura.id ? 'Copiado!' : 'Copiar Link'}
                            </span>
                          </Button>
                        )}

                        {assinatura.status === 'pendente' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-500 hover:text-red-700"
                            onClick={() => handleDeleteSignatario(assinatura.id)}
                          >
                            <Trash2 className="h-3 w-3" />
                            <span className="text-xs">Remover</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Add Signatario Dialog */}
      <Dialog open={addSignDialog} onOpenChange={setAddSignDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar Signatario</DialogTitle>
            <DialogDescription>
              Preencha os dados do signatario do contrato.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome *</Label>
              <Input
                placeholder="Nome completo do signatario"
                value={signForm.nome_signatario}
                onChange={(e) => setSignForm((prev) => ({ ...prev, nome_signatario: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label>E-mail</Label>
              <Input
                type="email"
                placeholder="email@exemplo.com"
                value={signForm.email_signatario}
                onChange={(e) => setSignForm((prev) => ({ ...prev, email_signatario: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label>CPF</Label>
              <Input
                placeholder="000.000.000-00"
                value={signForm.cpf_signatario}
                onChange={(e) => setSignForm((prev) => ({ ...prev, cpf_signatario: e.target.value }))}
                maxLength={14}
              />
            </div>

            <div className="space-y-2">
              <Label>Tipo *</Label>
              <Select
                value={signForm.tipo}
                onValueChange={(v) => setSignForm((prev) => ({ ...prev, tipo: v as TipoSignatario }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="contratante">Contratante</SelectItem>
                  <SelectItem value="contratada">Contratada</SelectItem>
                  <SelectItem value="testemunha">Testemunha</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setAddSignDialog(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleAddSignatario}
              disabled={createAssinaturaMutation.isPending}
            >
              {createAssinaturaMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Adicionar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
