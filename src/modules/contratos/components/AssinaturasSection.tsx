import { useState } from 'react'
import {
  Copy,
  Plus,
  Trash2,
  Loader2,
  User,
  Mail,
  FileSignature,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/components/ui/use-toast'
import {
  useContratoAssinaturas,
  useCreateAssinatura,
  useDeleteAssinatura,
} from '../useContratoAssinaturas'
import type { TipoSignatario, StatusAssinatura } from '@/types'

interface AssinaturasSectionProps {
  contratoId: string
  status: string
}

const STATUS_BADGE: Record<StatusAssinatura, { label: string; variant: 'warning' | 'success' | 'destructive' }> = {
  pendente: { label: 'Pendente', variant: 'warning' },
  assinado: { label: 'Assinado', variant: 'success' },
  recusado: { label: 'Recusado', variant: 'destructive' },
}

const TIPO_LABEL: Record<TipoSignatario, string> = {
  contratante: 'Contratante',
  contratada: 'Contratada',
  testemunha: 'Testemunha',
}

export default function AssinaturasSection({ contratoId, status }: AssinaturasSectionProps) {
  const { data: assinaturas, isLoading } = useContratoAssinaturas(contratoId)
  const createMutation = useCreateAssinatura()
  const deleteMutation = useDeleteAssinatura()
  const { toast } = useToast()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [cpf, setCpf] = useState('')
  const [tipo, setTipo] = useState<TipoSignatario>('contratante')

  const canAdd = status === 'rascunho' || status === 'enviado'
  const canRemove = status === 'rascunho'

  const resetForm = () => {
    setNome('')
    setEmail('')
    setCpf('')
    setTipo('contratante')
  }

  const handleCopyLink = async (token: string) => {
    const url = `https://www.nasala.app.br/contratos/assinar/${token}`
    try {
      await navigator.clipboard.writeText(url)
      toast({ title: 'Link copiado!', description: 'Link de assinatura copiado para a area de transferencia.' })
    } catch {
      toast({ title: 'Erro ao copiar', description: 'Nao foi possivel copiar o link.', variant: 'destructive' })
    }
  }

  const handleCreate = async () => {
    if (!nome.trim()) return

    try {
      await createMutation.mutateAsync({
        contrato_id: contratoId,
        nome_signatario: nome.trim(),
        email_signatario: email.trim() || undefined,
        cpf_signatario: cpf.trim() || undefined,
        tipo,
      })
      toast({ title: 'Signatario adicionado!' })
      resetForm()
      setDialogOpen(false)
    } catch (err: unknown) {
      toast({
        title: 'Erro ao adicionar signatario',
        description: err instanceof Error ? err.message : 'Erro desconhecido',
        variant: 'destructive',
      })
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id)
      toast({ title: 'Signatario removido.' })
    } catch (err: unknown) {
      toast({
        title: 'Erro ao remover signatario',
        description: err instanceof Error ? err.message : 'Erro desconhecido',
        variant: 'destructive',
      })
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <FileSignature className="h-4 w-4" />
          Signatarios ({assinaturas?.length ?? 0})
        </h3>
        {canAdd && (
          <Button size="sm" variant="outline" onClick={() => setDialogOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Adicionar Signatario
          </Button>
        )}
      </div>

      {/* List */}
      {(!assinaturas || assinaturas.length === 0) ? (
        <p className="py-4 text-center text-sm text-slate-400">
          Nenhum signatario adicionado.
        </p>
      ) : (
        <div className="space-y-3">
          {assinaturas.map((a) => {
            const statusInfo = STATUS_BADGE[a.status]
            return (
              <div
                key={a.id}
                className="rounded-lg border border-slate-200 bg-white p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-slate-800">{a.nome_signatario}</span>
                      <Badge variant="secondary">{TIPO_LABEL[a.tipo]}</Badge>
                      <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                    </div>

                    {a.email_signatario && (
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Mail className="h-3 w-3" />
                        {a.email_signatario}
                      </div>
                    )}

                    {a.cpf_signatario && (
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <User className="h-3 w-3" />
                        {a.cpf_signatario}
                      </div>
                    )}

                    {/* Signed: show image and timestamp */}
                    {a.status === 'assinado' && (
                      <div className="mt-2 space-y-1">
                        {a.assinatura_img_url && (
                          <img
                            src={a.assinatura_img_url}
                            alt={`Assinatura de ${a.nome_signatario}`}
                            className="h-16 rounded border border-slate-200 bg-white object-contain"
                          />
                        )}
                        {a.assinado_em && (
                          <p className="text-xs text-slate-400">
                            Assinado em{' '}
                            {new Date(a.assinado_em).toLocaleString('pt-BR', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex gap-1.5">
                    {a.status === 'pendente' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleCopyLink(a.token)}
                      >
                        <Copy className="mr-1.5 h-3.5 w-3.5" />
                        Copiar Link
                      </Button>
                    )}
                    {a.status === 'pendente' && canRemove && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-red-500 hover:bg-red-50 hover:text-red-600"
                        onClick={() => handleDelete(a.id)}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Dialog: Adicionar Signatario */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar Signatario</DialogTitle>
            <DialogDescription>
              Informe os dados do signatario. Ele recebera um link para assinar o contrato.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome *</Label>
              <Input
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Nome completo do signatario"
              />
            </div>

            <div className="space-y-2">
              <Label>E-mail</Label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@exemplo.com"
              />
            </div>

            <div className="space-y-2">
              <Label>CPF</Label>
              <Input
                value={cpf}
                onChange={(e) => setCpf(e.target.value)}
                placeholder="000.000.000-00"
              />
            </div>

            <div className="space-y-2">
              <Label>Tipo *</Label>
              <Select value={tipo} onValueChange={(v) => setTipo(v as TipoSignatario)}>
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
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleCreate}
              disabled={!nome.trim() || createMutation.isPending}
            >
              {createMutation.isPending ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                'Adicionar'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
