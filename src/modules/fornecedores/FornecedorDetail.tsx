import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Loader2,
  Pencil,
  Power,
  Building2,
  MapPin,
  Phone,
  Landmark,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { formatCNPJ, formatCPF } from '@/lib/formatters'
import { useFornecedor, useToggleFornecedorAtivo, useUpdateStatusCadastro } from './useFornecedores'

export default function FornecedorDetail() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  const { data: fornecedor, isLoading, error } = useFornecedor(id)
  const toggleAtivo = useToggleFornecedorAtivo()
  const updateStatus = useUpdateStatusCadastro()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  if (error || !fornecedor) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => navigate('/fornecedores')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Voltar
        </Button>
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center text-red-700">
          {error ? error.message : 'Fornecedor nao encontrado.'}
        </div>
      </div>
    )
  }

  const endereco = fornecedor.endereco
  const contato = fornecedor.contato
  const banco = fornecedor.dados_bancarios

  const enderecoStr = [
    endereco?.logradouro,
    endereco?.numero && `n${endereco.numero}`,
    endereco?.complemento,
    endereco?.bairro,
    endereco?.cidade,
    endereco?.uf,
    endereco?.cep && `CEP ${endereco.cep}`,
  ]
    .filter(Boolean)
    .join(', ')

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/fornecedores')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-800">
                {fornecedor.razao_social}
              </h1>
              {fornecedor.status_cadastro === 'pendente' ? (
                <Badge variant="warning">Pendente</Badge>
              ) : fornecedor.status_cadastro === 'rejeitado' ? (
                <Badge variant="destructive">Rejeitado</Badge>
              ) : (
                <Badge variant={fornecedor.ativo ? 'success' : 'outline'}>
                  {fornecedor.ativo ? 'Ativo' : 'Inativo'}
                </Badge>
              )}
            </div>
            {fornecedor.nome_fantasia && (
              <p className="mt-0.5 text-sm text-slate-500">
                {fornecedor.nome_fantasia}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {fornecedor.status_cadastro === 'pendente' ? (
            <>
              <Button
                size="sm"
                onClick={() => updateStatus.mutate({ id: fornecedor.id, status_cadastro: 'aprovado', ativo: true })}
                disabled={updateStatus.isPending}
              >
                <CheckCircle2 className="h-4 w-4" />
                Aprovar
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => updateStatus.mutate({ id: fornecedor.id, status_cadastro: 'rejeitado', ativo: false })}
                disabled={updateStatus.isPending}
              >
                <XCircle className="h-4 w-4" />
                Rejeitar
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  toggleAtivo.mutate({ id: fornecedor.id, ativo: !fornecedor.ativo })
                }
                disabled={toggleAtivo.isPending}
              >
                <Power className="h-4 w-4" />
                {fornecedor.ativo ? 'Desativar' : 'Ativar'}
              </Button>
              <Button
                size="sm"
                onClick={() => navigate(`/fornecedores/${fornecedor.id}/editar`)}
              >
                <Pencil className="h-4 w-4" />
                Editar
              </Button>
            </>
          )}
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
            {fornecedor.cnpj && (
              <InfoItem label="CNPJ" value={formatCNPJ(fornecedor.cnpj)} mono />
            )}
            {fornecedor.cpf && (
              <InfoItem label="CPF" value={formatCPF(fornecedor.cpf)} mono />
            )}
            <InfoItem label="Razao Social" value={fornecedor.razao_social} />
            {fornecedor.nome_fantasia && (
              <InfoItem label="Nome Fantasia" value={fornecedor.nome_fantasia} />
            )}
            {fornecedor.categoria && (
              <InfoItem label="Categoria" value={fornecedor.categoria} />
            )}
            {fornecedor.tipo_servico && (
              <InfoItem label="Tipo de Servico" value={fornecedor.tipo_servico} />
            )}
            {fornecedor.subgrupo_padrao && (
              <InfoItem label="Subgrupo Padrao (Orcamento)" value={fornecedor.subgrupo_padrao} />
            )}
            {fornecedor.situacao_cadastral && (
              <InfoItem label="Situacao Cadastral" value={fornecedor.situacao_cadastral} />
            )}
            {fornecedor.inscricao_municipal && (
              <InfoItem label="Inscricao Municipal" value={fornecedor.inscricao_municipal} mono />
            )}
            {fornecedor.inscricao_estadual && (
              <InfoItem label="Inscricao Estadual" value={fornecedor.inscricao_estadual} mono />
            )}
          </dl>
        </CardContent>
      </Card>

      {/* Endereco */}
      {enderecoStr && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPin className="h-4 w-4" />
              Endereco
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-700">{enderecoStr}</p>
          </CardContent>
        </Card>
      )}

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

      {/* Dados Bancarios */}
      {(banco?.banco || banco?.pix) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Landmark className="h-4 w-4" />
              Dados Bancarios
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {banco?.banco && <InfoItem label="Banco" value={banco.banco} />}
              {banco?.agencia && <InfoItem label="Agencia" value={banco.agencia} />}
              {banco?.conta && <InfoItem label="Conta" value={banco.conta} />}
              {banco?.tipo_conta && (
                <InfoItem
                  label="Tipo de Conta"
                  value={banco.tipo_conta === 'corrente' ? 'Corrente' : 'Poupanca'}
                />
              )}
              {banco?.pix && <InfoItem label="Chave Pix" value={banco.pix} />}
              {banco?.tipo_pix && (
                <InfoItem label="Tipo Pix" value={banco.tipo_pix.toUpperCase()} />
              )}
            </dl>
          </CardContent>
        </Card>
      )}

      <Separator />

      {/* Meta */}
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>ID: {fornecedor.id}</span>
        <span>
          Cadastrado em{' '}
          {new Date(fornecedor.created_at).toLocaleDateString('pt-BR')}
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
