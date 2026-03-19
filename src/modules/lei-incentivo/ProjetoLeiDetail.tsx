import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Loader2,
  Pencil,
  Trash2,
  Download,
  Plus,
  Users,
  DollarSign,
  Target,
  FileText,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
import { formatBRL, parseBRL } from '@/lib/formatters'

import {
  useProjetoLei,
  useAlocacoes,
  useCreateAlocacao,
  useDeleteAlocacao,
  getProjetoLeiFileUrl,
} from './useLeiIncentivo'
import { usePatrocinadoresSelect } from './usePatrocinadores'
import { useTotalAlocadoLei, useFontesLeiByProjetoLei, useTotalProgramadoLei } from '@/modules/projetos/useFontesLei'

// ---------- Status config ----------

const STATUS_LABELS: Record<string, string> = {
  inscrito: 'Inscrito',
  aprovado: 'Aprovado',
  prestacao_contas: 'Prest. Contas',
  finalizado: 'Finalizado',
}

const STATUS_VARIANT: Record<string, 'warning' | 'secondary' | 'default' | 'success'> = {
  inscrito: 'warning',
  aprovado: 'secondary',
  prestacao_contas: 'default',
  finalizado: 'success',
}

// ---------- Component ----------

export default function ProjetoLeiDetail() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  const { data: pl, isLoading } = useProjetoLei(id)
  const { data: alocacoes, isLoading: loadingAloc } = useAlocacoes(id)
  const { data: patrocinadores } = usePatrocinadoresSelect()

  const createAloc = useCreateAlocacao()
  const deleteAloc = useDeleteAlocacao()

  // Multi-fontes: quanto deste PL está alocado em itens de orçamento
  const { data: totalAlocadoItens = 0 } = useTotalAlocadoLei(id)
  const { data: itensVinculados } = useFontesLeiByProjetoLei(id)
  const { data: totalProgramado } = useTotalProgramadoLei(id)

  // Novo form alocacao
  const [showAlocForm, setShowAlocForm] = useState(false)
  const [alocPatrocinadorId, setAlocPatrocinadorId] = useState('')
  const [alocValor, setAlocValor] = useState('')
  const [alocDataPrevista, setAlocDataPrevista] = useState(
    new Date().toISOString().split('T')[0]
  )
  const [alocErro, setAlocErro] = useState('')

  async function handleAddAlocacao() {
    setAlocErro('')
    if (!alocPatrocinadorId) return setAlocErro('Selecione um patrocinador')
    const valor = parseBRL(alocValor)
    if (valor <= 0) return setAlocErro('Valor deve ser maior que zero')

    try {
      await createAloc.mutateAsync({
        patrocinador_id: alocPatrocinadorId,
        projeto_lei_id: id!,
        valor,
        data_prevista: alocDataPrevista,
      })
      // Reset form
      setAlocPatrocinadorId('')
      setAlocValor('')
      setShowAlocForm(false)
    } catch (err: unknown) {
      setAlocErro(err instanceof Error ? err.message : 'Erro ao criar alocacao')
    }
  }

  async function handleDeleteAlocacao(alocId: string) {
    if (!confirm('Remover esta alocacao?')) return
    await deleteAloc.mutateAsync({ id: alocId, projetoLeiId: id! })
  }

  async function handleDownload(path: string | undefined, label: string) {
    if (!path) return
    try {
      const url = await getProjetoLeiFileUrl(path)
      window.open(url, '_blank')
    } catch {
      alert(`Erro ao abrir ${label}`)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  if (!pl) {
    return (
      <div className="py-32 text-center text-slate-500">
        Projeto de lei nao encontrado.
      </div>
    )
  }

  const pctCaptado = pl.valor_inscrito > 0
    ? ((pl.valor_captado / pl.valor_inscrito) * 100).toFixed(1)
    : '0.0'

  const totalAlocado = alocacoes?.reduce((sum, a) => sum + a.valor, 0) ?? 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/lei-incentivo')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-800">{pl.nome}</h1>
              <Badge variant={STATUS_VARIANT[pl.status] || 'default'}>
                {STATUS_LABELS[pl.status] || pl.status}
              </Badge>
              <Badge variant={pl.modalidade === 'ICMS' ? 'default' : 'secondary'}>
                {pl.modalidade}
              </Badge>
            </div>
            <p className="text-sm text-slate-500">
              {pl.proponentes?.nome}
              {pl.numero_ca && ` — CA: ${pl.numero_ca}`}
            </p>
          </div>
        </div>
        <Button variant="outline" onClick={() => navigate(`/lei-incentivo/${id}/editar`)}>
          <Pencil className="h-4 w-4" />
          Editar
        </Button>
      </div>

      {/* Cards resumo */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50">
                <DollarSign className="h-4 w-4 text-blue-600" />
              </div>
              <p className="text-xs font-medium text-slate-500">Valor Inscrito</p>
            </div>
            <p className="text-lg font-bold text-blue-700">{formatBRL(pl.valor_inscrito)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50">
                <Target className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="text-xs font-medium text-slate-500">Valor Captado</p>
            </div>
            <p className="text-lg font-bold text-emerald-700">{formatBRL(pl.valor_captado)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50">
                <Target className="h-4 w-4 text-amber-600" />
              </div>
              <p className="text-xs font-medium text-slate-500">% Captado</p>
            </div>
            <p className={`text-lg font-bold ${Number(pctCaptado) >= 100 ? 'text-emerald-700' : 'text-amber-700'}`}>
              {pctCaptado}%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-50">
                <Users className="h-4 w-4 text-purple-600" />
              </div>
              <p className="text-xs font-medium text-slate-500">Patrocinadores</p>
            </div>
            <p className="text-lg font-bold text-purple-700">{alocacoes?.length ?? 0}</p>
          </CardContent>
        </Card>
      </div>

      {/* Saldo Alocado em Itens de Orcamento */}
      {pl && totalAlocadoItens > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-slate-500 mb-1">Alocado em Itens</p>
              <p className="text-lg font-bold text-blue-700">{formatBRL(totalAlocadoItens)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-slate-500 mb-1">Programado p/ Pagar</p>
              <p className="text-lg font-bold text-amber-700">{formatBRL(totalProgramado?.programado ?? 0)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-slate-500 mb-1">Ja Pago</p>
              <p className="text-lg font-bold text-emerald-700">{formatBRL(totalProgramado?.pago ?? 0)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-slate-500 mb-1">Saldo Disponivel</p>
              <p className={`text-lg font-bold ${pl.valor_captado - totalAlocadoItens >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                {formatBRL(pl.valor_captado - totalAlocadoItens)}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Itens de Orcamento Vinculados */}
      {itensVinculados && itensVinculados.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Itens de Orcamento Vinculados</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1">
              {itensVinculados.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between py-1.5 border-b last:border-0">
                  <div>
                    <p className="text-sm font-medium">{item.subgrupo_nome} — {item.descricao}</p>
                    <p className="text-xs text-muted-foreground">{item.projeto_nome}</p>
                  </div>
                  <span className="text-sm font-mono font-medium">{formatBRL(item.valor)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Info + Arquivos */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Informacoes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Proponente</span>
              <span className="font-medium">{pl.proponentes?.nome ?? '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Projeto Vinculado</span>
              <span className="font-medium text-blue-600 cursor-pointer" onClick={() => navigate(`/projetos/${pl.projeto_id}`)}>
                {pl.projetos?.nome ?? '-'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">BU</span>
              <span className="font-medium">{pl.business_units?.nome ?? '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Disponivel para captacao</span>
              <span className="font-medium text-amber-600">
                {formatBRL(Math.max(0, pl.valor_inscrito - pl.valor_captado))}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Arquivos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {[
              { label: 'Planilha', path: pl.arquivo_planilha_url },
              { label: 'PDF do Projeto', path: pl.arquivo_pdf_url },
              { label: 'Prestacao de Contas', path: pl.arquivo_prestacao_url },
            ].map((f) => (
              <div key={f.label} className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm">
                  <FileText className="h-4 w-4 text-slate-400" />
                  <span className="text-slate-600">{f.label}</span>
                </div>
                {f.path ? (
                  <Button variant="ghost" size="sm" onClick={() => handleDownload(f.path, f.label)}>
                    <Download className="h-4 w-4" />
                    Baixar
                  </Button>
                ) : (
                  <span className="text-xs text-slate-400">Nao enviado</span>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Alocacoes */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-sm">Alocacoes de Patrocinadores</CardTitle>
          <Button size="sm" onClick={() => setShowAlocForm(!showAlocForm)}>
            <Plus className="h-4 w-4" />
            Nova Alocacao
          </Button>
        </CardHeader>
        <CardContent>
          {/* Form inline */}
          {showAlocForm && (
            <div className="mb-4 rounded-lg border border-blue-100 bg-blue-50/50 p-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <Label className="text-xs">Patrocinador *</Label>
                  <Select value={alocPatrocinadorId} onValueChange={setAlocPatrocinadorId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent>
                      {patrocinadores?.map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.razao_social}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Valor (R$) *</Label>
                  <Input
                    value={alocValor}
                    onChange={(e) => setAlocValor(e.target.value)}
                    placeholder="100.000,00"
                  />
                </div>
                <div>
                  <Label className="text-xs">Data Prevista</Label>
                  <Input
                    type="date"
                    value={alocDataPrevista}
                    onChange={(e) => setAlocDataPrevista(e.target.value)}
                  />
                </div>
                <div className="flex items-end gap-2">
                  <Button size="sm" onClick={handleAddAlocacao} disabled={createAloc.isPending}>
                    {createAloc.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Adicionar'}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setShowAlocForm(false)}>
                    Cancelar
                  </Button>
                </div>
              </div>
              {alocErro && (
                <p className="text-xs text-red-600">{alocErro}</p>
              )}
            </div>
          )}

          {/* Tabela */}
          {loadingAloc ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-slate-300" />
            </div>
          ) : alocacoes && alocacoes.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Patrocinador</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="text-right">% do Inscrito</TableHead>
                  <TableHead className="w-[60px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {alocacoes.map((a) => {
                  const pct = pl.valor_inscrito > 0
                    ? ((a.valor / pl.valor_inscrito) * 100).toFixed(1)
                    : '0.0'

                  return (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium text-slate-700">
                        {a.patrocinadores?.razao_social ?? '-'}
                      </TableCell>
                      <TableCell className="text-right font-mono text-emerald-600">
                        {formatBRL(a.valor)}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-slate-600">
                        {pct}%
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-500 hover:text-red-700"
                          onClick={() => handleDeleteAlocacao(a.id)}
                          disabled={deleteAloc.isPending}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
              <tfoot>
                <tr className="border-t-2 bg-slate-50 font-semibold">
                  <td className="px-4 py-2 text-sm text-slate-700">Total Alocado</td>
                  <td className="px-4 py-2 text-right font-mono text-sm text-emerald-700">
                    {formatBRL(totalAlocado)}
                  </td>
                  <td className="px-4 py-2 text-right text-sm text-slate-600">
                    {pl.valor_inscrito > 0
                      ? ((totalAlocado / pl.valor_inscrito) * 100).toFixed(1)
                      : '0.0'}%
                  </td>
                  <td />
                </tr>
              </tfoot>
            </Table>
          ) : (
            <div className="py-8 text-center text-sm text-slate-500">
              Nenhuma alocacao registrada. Clique em "Nova Alocacao" para adicionar.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
