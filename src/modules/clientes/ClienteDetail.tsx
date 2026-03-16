import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Loader2,
  Pencil,
  Power,
  Building2,
  Phone,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { formatCNPJ, formatCPF } from '@/lib/formatters'
import { useCliente, useToggleClienteAtivo } from './useClientes'

export default function ClienteDetail() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  const { data: cliente, isLoading, error } = useCliente(id)
  const toggleAtivo = useToggleClienteAtivo()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  if (error || !cliente) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => navigate('/clientes')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Voltar
        </Button>
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center text-red-700">
          {error ? error.message : 'Cliente nao encontrado.'}
        </div>
      </div>
    )
  }

  const contato = cliente.contato

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/clientes')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-800">
                {cliente.razao_social}
              </h1>
              <Badge variant={cliente.ativo ? 'success' : 'outline'}>
                {cliente.ativo ? 'Ativo' : 'Inativo'}
              </Badge>
            </div>
            {cliente.nome_fantasia && (
              <p className="mt-0.5 text-sm text-slate-500">
                {cliente.nome_fantasia}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              toggleAtivo.mutate({ id: cliente.id, ativo: !cliente.ativo })
            }
            disabled={toggleAtivo.isPending}
          >
            <Power className="h-4 w-4" />
            {cliente.ativo ? 'Desativar' : 'Ativar'}
          </Button>
          <Button
            size="sm"
            onClick={() => navigate(`/clientes/${cliente.id}/editar`)}
          >
            <Pencil className="h-4 w-4" />
            Editar
          </Button>
        </div>
      </div>

      {/* Identificacao */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="h-4 w-4" />
            Identificacao
          </CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {cliente.cnpj && (
              <InfoItem label="CNPJ" value={formatCNPJ(cliente.cnpj)} mono />
            )}
            {cliente.cpf && (
              <InfoItem label="CPF" value={formatCPF(cliente.cpf)} mono />
            )}
            <InfoItem label="Razao Social" value={cliente.razao_social} />
            {cliente.nome_fantasia && (
              <InfoItem label="Nome Fantasia" value={cliente.nome_fantasia} />
            )}
          </dl>
        </CardContent>
      </Card>

      {/* Contato */}
      {(contato?.responsavel || contato?.telefone || contato?.email) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Phone className="h-4 w-4" />
              Contato
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {contato?.responsavel && (
                <InfoItem label="Responsavel" value={contato.responsavel} />
              )}
              {contato?.telefone && (
                <InfoItem label="Telefone" value={contato.telefone} />
              )}
              {contato?.email && (
                <InfoItem label="E-mail" value={contato.email} />
              )}
            </dl>
          </CardContent>
        </Card>
      )}

      <Separator />

      {/* Meta */}
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>ID: {cliente.id}</span>
        <span>
          Cadastrado em{' '}
          {new Date(cliente.created_at).toLocaleDateString('pt-BR')}
        </span>
      </div>
    </div>
  )
}

// ---------- Helper ----------

function InfoItem({
  label,
  value,
  mono,
}: {
  label: string
  value: string
  mono?: boolean
}) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className={`mt-0.5 text-sm text-slate-800 ${mono ? 'font-mono' : ''}`}>
        {value}
      </dd>
    </div>
  )
}
