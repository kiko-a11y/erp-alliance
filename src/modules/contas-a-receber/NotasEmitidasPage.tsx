import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { formatBRL } from '@/lib/formatters'
import { Search, FileText, ExternalLink } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useBusinessUnitsSelect } from '@/modules/contas-a-pagar/useContasPagar'
import HelpButton from '@/components/HelpButton'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

interface NotaEmitida {
  id: string
  numero_nf: string | null
  valor: number
  valor_recebido: number
  data_prevista: string | null
  status: string
  tipo_receita: string | null
  descricao: string | null
  nf_emitida: boolean
  // Retenções
  iss_retido: boolean
  iss_valor: number
  irrf_retido: boolean
  irrf_valor: number
  pis_retido: boolean
  pis_valor: number
  cofins_retido: boolean
  cofins_valor: number
  csll_retido: boolean
  csll_valor: number
  // Joins
  cliente_nome: string
  projeto_nome: string
  bu_nome: string
  empresa_nome: string
}

const STATUS_LABELS: Record<string, string> = {
  a_faturar: 'A Faturar',
  faturado: 'Faturado',
  a_receber: 'A Receber',
  recebido: 'Recebido',
  conciliado: 'Conciliado',
  cancelado: 'Cancelado',
}

const STATUS_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  a_faturar: 'outline',
  faturado: 'secondary',
  a_receber: 'default',
  recebido: 'default',
  conciliado: 'default',
  cancelado: 'destructive',
}

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

function useNotasEmitidas() {
  return useQuery<NotaEmitida[]>({
    queryKey: ['notas-emitidas'],
    queryFn: async () => {
      const { data, error } = await db
        .from('contas_receber')
        .select(`
          id, numero_nf, valor, valor_recebido, data_prevista, status,
          tipo_receita, descricao, nf_emitida,
          iss_retido, iss_valor, irrf_retido, irrf_valor,
          pis_retido, pis_valor, cofins_retido, cofins_valor,
          csll_retido, csll_valor,
          clientes(razao_social),
          projetos(nome),
          business_units(nome),
          empresas(razao_social)
        `)
        .eq('nf_emitida', true)
        .order('data_prevista', { ascending: false })

      if (error) throw new Error(error.message)

      return ((data || []) as any[]).map((r) => ({
        id: r.id,
        numero_nf: r.numero_nf,
        valor: r.valor || 0,
        valor_recebido: r.valor_recebido || 0,
        data_prevista: r.data_prevista,
        status: r.status,
        tipo_receita: r.tipo_receita,
        descricao: r.descricao,
        nf_emitida: r.nf_emitida,
        iss_retido: r.iss_retido ?? false,
        iss_valor: r.iss_valor || 0,
        irrf_retido: r.irrf_retido ?? false,
        irrf_valor: r.irrf_valor || 0,
        pis_retido: r.pis_retido ?? false,
        pis_valor: r.pis_valor || 0,
        cofins_retido: r.cofins_retido ?? false,
        cofins_valor: r.cofins_valor || 0,
        csll_retido: r.csll_retido ?? false,
        csll_valor: r.csll_valor || 0,
        cliente_nome: r.clientes?.razao_social || 'Interno',
        projeto_nome: r.projetos?.nome || '—',
        bu_nome: r.business_units?.nome || '—',
        empresa_nome: r.empresas?.razao_social || '—',
      }))
    },
  })
}

export default function NotasEmitidasPage() {
  const navigate = useNavigate()
  const { data: notas, isLoading } = useNotasEmitidas()
  const { data: bus } = useBusinessUnitsSelect()

  const [busca, setBusca] = useState('')
  const [buFiltro, setBuFiltro] = useState('todos')
  const [statusFiltro, setStatusFiltro] = useState('todos')

  const filtradas = useMemo(() => {
    if (!notas) return []
    return notas.filter((n) => {
      if (buFiltro !== 'todos' && n.bu_nome !== buFiltro) return false
      if (statusFiltro !== 'todos' && n.status !== statusFiltro) return false
      if (busca) {
        const q = busca.toLowerCase()
        return (
          (n.numero_nf || '').toLowerCase().includes(q) ||
          n.cliente_nome.toLowerCase().includes(q) ||
          n.projeto_nome.toLowerCase().includes(q) ||
          (n.descricao || '').toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [notas, busca, buFiltro, statusFiltro])

  // Totais
  const totalEmitido = filtradas.reduce((s, n) => s + n.valor, 0)
  const totalRecebido = filtradas.reduce((s, n) => s + n.valor_recebido, 0)
  const totalRetencoes = filtradas.reduce((s, n) => {
    return s
      + (n.iss_retido ? n.iss_valor : 0)
      + (n.irrf_retido ? n.irrf_valor : 0)
      + (n.pis_retido ? n.pis_valor : 0)
      + (n.cofins_retido ? n.cofins_valor : 0)
      + (n.csll_retido ? n.csll_valor : 0)
  }, 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notas Emitidas</h1>
          <p className="text-sm text-slate-500">
            {filtradas.length} nota{filtradas.length !== 1 ? 's' : ''} emitida{filtradas.length !== 1 ? 's' : ''}
          </p>
        </div>
        <HelpButton pageId="notas-emitidas" />
      </div>

      {/* Cards resumo */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-500 uppercase">Total Emitido</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold text-slate-800 font-mono">{formatBRL(totalEmitido)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-500 uppercase">Total Recebido</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold text-green-600 font-mono">{formatBRL(totalRecebido)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-500 uppercase">Total Retencoes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold text-amber-600 font-mono">{formatBRL(totalRetencoes)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filtros */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por numero NF, cliente, projeto..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-9"
          />
        </div>
        {bus && bus.length > 1 && (
          <Select value={buFiltro} onValueChange={setBuFiltro}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="BU" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todas BUs</SelectItem>
              {bus.map((b) => (
                <SelectItem key={b.id} value={b.nome}>{b.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Select value={statusFiltro} onValueChange={setStatusFiltro}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            <SelectItem value="a_receber">A Receber</SelectItem>
            <SelectItem value="recebido">Recebido</SelectItem>
            <SelectItem value="conciliado">Conciliado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Tabela */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>NF</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Projeto</TableHead>
                <TableHead>Descricao</TableHead>
                <TableHead className="text-right">Valor Bruto</TableHead>
                <TableHead className="text-right">Retencoes</TableHead>
                <TableHead className="text-right">Liquido</TableHead>
                <TableHead className="text-right">Recebido</TableHead>
                <TableHead>Vencimento</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-10"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={11} className="text-center py-8 text-slate-400">
                    Carregando...
                  </TableCell>
                </TableRow>
              ) : filtradas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={11} className="text-center py-8 text-slate-400">
                    <FileText className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                    Nenhuma nota emitida encontrada
                  </TableCell>
                </TableRow>
              ) : (
                filtradas.map((nota) => {
                  const retencao =
                    (nota.iss_retido ? nota.iss_valor : 0) +
                    (nota.irrf_retido ? nota.irrf_valor : 0) +
                    (nota.pis_retido ? nota.pis_valor : 0) +
                    (nota.cofins_retido ? nota.cofins_valor : 0) +
                    (nota.csll_retido ? nota.csll_valor : 0)
                  const liquido = nota.valor - retencao

                  return (
                    <TableRow key={nota.id} className="cursor-pointer hover:bg-slate-50" onClick={() => navigate(`/contas-a-receber/${nota.id}`)}>
                      <TableCell className="font-mono font-medium">
                        {nota.numero_nf || '—'}
                      </TableCell>
                      <TableCell className="max-w-[150px] truncate">{nota.cliente_nome}</TableCell>
                      <TableCell className="max-w-[150px] truncate">{nota.projeto_nome}</TableCell>
                      <TableCell className="max-w-[200px] truncate text-slate-600">{nota.descricao || '—'}</TableCell>
                      <TableCell className="text-right font-mono">{formatBRL(nota.valor)}</TableCell>
                      <TableCell className="text-right font-mono text-amber-600">
                        {retencao > 0 ? formatBRL(retencao) : '—'}
                      </TableCell>
                      <TableCell className="text-right font-mono font-medium">{formatBRL(liquido)}</TableCell>
                      <TableCell className="text-right font-mono text-green-600">{formatBRL(nota.valor_recebido)}</TableCell>
                      <TableCell>{formatDate(nota.data_prevista)}</TableCell>
                      <TableCell>
                        <Badge variant={STATUS_VARIANT[nota.status] || 'secondary'}>
                          {STATUS_LABELS[nota.status] || nota.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); navigate(`/contas-a-receber/${nota.id}`) }}>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
