import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Loader2,
  Mail,
  Phone,
  Calendar,
  MapPin,
  Tag,
  Ticket,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Input } from '@/components/ui/input'
import { formatBRL } from '@/lib/formatters'
import { usePublicoDetail } from './useCrmEventos'
import { supabase } from '@/lib/supabase'
import { useQueryClient } from '@tanstack/react-query'

function formatCPF(cpf: string): string {
  if (!cpf || cpf.length !== 11) return cpf || '-'
  return `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}`
}

function formatDate(d: string | null | undefined): string {
  if (!d) return '-'
  if (/^\d{4}-\d{2}-\d{2}/.test(d)) {
    const [year, month, day] = d.substring(0, 10).split('-')
    return `${day}/${month}/${year}`
  }
  return d
}

function calcularIdade(dataNascimento: string): number {
  const hoje = new Date()
  const nasc = new Date(dataNascimento)
  let idade = hoje.getFullYear() - nasc.getFullYear()
  const mesAtual = hoje.getMonth()
  const mesNasc = nasc.getMonth()
  if (mesAtual < mesNasc || (mesAtual === mesNasc && hoje.getDate() < nasc.getDate())) {
    idade--
  }
  return idade
}

const SEXO_LABEL: Record<string, string> = {
  M: 'Masculino',
  F: 'Feminino',
  NI: 'Nao Informado',
}

const STATUS_BADGE: Record<string, string> = {
  A: 'bg-green-100 text-green-700 border-green-200',
}

const STATUS_LABEL: Record<string, string> = {
  A: 'Aprovado',
}

export default function PublicoDetailPage() {
  const { cpf } = useParams<{ cpf: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data, isLoading, isError } = usePublicoDetail(cpf)
  const [novaTag, setNovaTag] = useState('')

  const publico = data?.publico
  const ingressos = data?.ingressos ?? []

  async function updateTags(newTags: string[]) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = supabase as any
    const { error } = await db.from('publico').update({ tags: newTags }).eq('cpf', cpf)
    if (error) throw new Error(error.message)
    queryClient.invalidateQueries({ queryKey: ['crm-publico-detail', cpf] })
  }

  function handleAddTag() {
    if (!novaTag.trim() || !publico) return
    const currentTags = publico.tags ?? []
    if (currentTags.includes(novaTag.trim())) {
      setNovaTag('')
      return
    }
    updateTags([...currentTags, novaTag.trim()])
    setNovaTag('')
  }

  function handleRemoveTag(tag: string) {
    if (!publico) return
    const currentTags = publico.tags ?? []
    updateTags(currentTags.filter((t) => t !== tag))
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" size="sm" onClick={() => navigate('/crm-eventos')}>
          <ArrowLeft className="h-4 w-4 mr-1" />
          Voltar
        </Button>
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          <span className="ml-2 text-muted-foreground">Carregando...</span>
        </div>
      </div>
    )
  }

  if (isError || !publico) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" size="sm" onClick={() => navigate('/crm-eventos')}>
          <ArrowLeft className="h-4 w-4 mr-1" />
          Voltar
        </Button>
        <div className="text-center py-20 text-muted-foreground">
          Pessoa nao encontrada
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate('/crm-eventos')}>
          <ArrowLeft className="h-4 w-4 mr-1" />
          Voltar
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{publico.nome || 'Sem nome'}</h1>
          <p className="text-muted-foreground font-mono">{formatCPF(publico.cpf)}</p>
        </div>
      </div>

      {/* Profile Card */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h2 className="text-lg font-semibold">{publico.nome || 'Sem nome'}</h2>
              <p className="font-mono text-muted-foreground">{formatCPF(publico.cpf)}</p>
            </div>
            <div className="space-y-2 text-sm">
              {publico.email && (
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span>{publico.email}</span>
                </div>
              )}
              {publico.telefone && (
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <span>{publico.telefone}</span>
                </div>
              )}
              {publico.data_nascimento && (
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <span>
                    {formatDate(publico.data_nascimento)} ({calcularIdade(publico.data_nascimento)} anos)
                  </span>
                </div>
              )}
              {(publico.cidade || publico.estado) && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span>
                    {[publico.cidade, publico.estado].filter(Boolean).join(' / ')}
                  </span>
                </div>
              )}
              {publico.sexo && (
                <div className="flex items-center gap-2">
                  <Badge variant="outline">
                    {SEXO_LABEL[publico.sexo] || publico.sexo}
                  </Badge>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-100 p-2">
                <Ticket className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Ingressos</p>
                <p className="text-2xl font-bold">{publico.total_ingressos ?? 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-green-100 p-2">
                <Ticket className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Gasto</p>
                <p className="text-2xl font-bold">{formatBRL(publico.total_gasto ?? 0)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-amber-100 p-2">
                <Calendar className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Primeiro Evento</p>
                <p className="text-2xl font-bold">{formatDate(publico.primeiro_evento_data)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-purple-100 p-2">
                <Calendar className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Ultimo Evento</p>
                <p className="text-2xl font-bold">{formatDate(publico.ultimo_evento_data)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tags */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Tag className="h-4 w-4" />
            Tags
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2 mb-4">
            {(publico.tags ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhuma tag adicionada</p>
            )}
            {(publico.tags ?? []).map((tag) => (
              <Badge
                key={tag}
                variant="secondary"
                className="flex items-center gap-1"
              >
                {tag}
                <button
                  onClick={() => handleRemoveTag(tag)}
                  className="ml-1 hover:text-destructive"
                  title="Remover tag"
                >
                  x
                </button>
              </Badge>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              placeholder="Nova tag..."
              value={novaTag}
              onChange={(e) => setNovaTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddTag()
              }}
              className="max-w-xs"
            />
            <Button variant="outline" size="sm" onClick={handleAddTag}>
              Adicionar
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Historico de Ingressos */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Historico de Ingressos ({ingressos.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {ingressos.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Nenhum ingresso encontrado
            </div>
          ) : (
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Evento</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead>Ingresso</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead className="text-center">Check-in</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ingressos.map((ing) => (
                    <TableRow key={ing.id}>
                      <TableCell className="font-medium">
                        {ing.sympla_eventos?.nome || '-'}
                      </TableCell>
                      <TableCell>{formatDate(ing.order_date)}</TableCell>
                      <TableCell>{ing.ticket_name || '-'}</TableCell>
                      <TableCell className="text-right">
                        {formatBRL(ing.ticket_price ?? 0)}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          className={
                            STATUS_BADGE[ing.status ?? ''] ||
                            'bg-gray-100 text-gray-700 border-gray-200'
                          }
                        >
                          {STATUS_LABEL[ing.status ?? ''] || ing.status || '-'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        {ing.checkin ? (
                          <Badge className="bg-green-100 text-green-700 border-green-200">
                            Sim
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground">
                            Nao
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
