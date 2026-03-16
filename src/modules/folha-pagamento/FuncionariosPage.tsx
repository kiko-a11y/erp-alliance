import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatBRL } from '@/lib/formatters'
import { Plus, Search, UserCheck, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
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
import { Skeleton } from '@/components/ui/skeleton'
import { useFuncionarios, type FuncionarioFilters } from './useFuncionarios'
import HelpButton from '@/components/HelpButton'
import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'

const PAGE_SIZE = 20

const TIPO_CONTRATO_LABELS: Record<string, string> = {
  clt: 'CLT',
  pj: 'PJ',
  estagiario: 'Estagiario',
}


function formatCPF(cpf?: string): string {
  if (!cpf) return '-'
  return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
}

export default function FuncionariosPage() {
  const navigate = useNavigate()

  const [busca, setBusca] = useState('')
  const [buscaDebounced, setBuscaDebounced] = useState('')
  const [buFiltro, setBuFiltro] = useState<string>('todos')
  const [tipoContratoFiltro, setTipoContratoFiltro] = useState<string>('todos')
  const [ativoFiltro, setAtivoFiltro] = useState<'todos' | 'ativo' | 'inativo'>('ativo')
  const [page, setPage] = useState(1)

  const [bus, setBus] = useState<Array<{ id: string; nome: string }>>([])

  useEffect(() => {
    supabase
      .from('business_units')
      .select('id, nome')
      .eq('ativo', true)
      .order('nome')
      .then(({ data }: { data: Array<{ id: string; nome: string }> | null }) => {
        if (data) setBus(data)
      })
  }, [])

  const debounceRef = useState<ReturnType<typeof setTimeout> | null>(null)

  function handleBuscaChange(value: string) {
    setBusca(value)
    if (debounceRef[0]) clearTimeout(debounceRef[0])
    debounceRef[0] = setTimeout(() => {
      setBuscaDebounced(value)
      setPage(1)
    }, 400)
  }

  const filters: FuncionarioFilters = useMemo(
    () => ({
      busca: buscaDebounced || undefined,
      bu_id: buFiltro !== 'todos' ? buFiltro : undefined,
      tipo_contrato: tipoContratoFiltro !== 'todos' ? tipoContratoFiltro : undefined,
      ativo: ativoFiltro === 'todos' ? undefined : ativoFiltro === 'ativo',
      page,
      pageSize: PAGE_SIZE,
    }),
    [buscaDebounced, buFiltro, tipoContratoFiltro, ativoFiltro, page]
  )

  const { data, isLoading, error } = useFuncionarios(filters)

  const totalPages = data ? Math.ceil(data.count / PAGE_SIZE) : 0

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Funcionarios</h1>
          <p className="text-sm text-slate-500">
            {data
              ? `${data.count} funcionario${data.count !== 1 ? 's' : ''} cadastrado${data.count !== 1 ? 's' : ''}`
              : 'Carregando...'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpButton pageId="funcionarios" />
          <Button onClick={() => navigate('/funcionarios/novo')}>
            <Plus className="h-4 w-4" />
            Novo Funcionario
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[250px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por nome ou CPF..."
            value={busca}
            onChange={(e) => handleBuscaChange(e.target.value)}
            className="pl-9"
          />
        </div>

        <Select value={buFiltro} onValueChange={(v) => { setBuFiltro(v); setPage(1) }}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Business Unit" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todas BUs</SelectItem>
            {bus.map((bu) => (
              <SelectItem key={bu.id} value={bu.id}>
                {bu.nome}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={tipoContratoFiltro} onValueChange={(v) => { setTipoContratoFiltro(v); setPage(1) }}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Tipo Contrato" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            <SelectItem value="clt">CLT</SelectItem>
            <SelectItem value="pj">PJ</SelectItem>
            <SelectItem value="estagiario">Estagiario</SelectItem>
          </SelectContent>
        </Select>

        <Select value={ativoFiltro} onValueChange={(v) => { setAtivoFiltro(v as 'todos' | 'ativo' | 'inativo'); setPage(1) }}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            <SelectItem value="ativo">Ativos</SelectItem>
            <SelectItem value="inativo">Inativos</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Erro ao carregar funcionarios: {error.message}
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>CPF</TableHead>
              <TableHead>Cargo</TableHead>
              <TableHead>BU</TableHead>
              <TableHead>Tipo Contrato</TableHead>
              <TableHead className="text-right">Salario Bruto</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                </TableRow>
              ))
            ) : data?.data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-32 text-center text-slate-500">
                  <div className="flex flex-col items-center gap-2">
                    <UserCheck className="h-8 w-8 text-slate-300" />
                    {buscaDebounced || buFiltro !== 'todos' || tipoContratoFiltro !== 'todos' || ativoFiltro !== 'todos'
                      ? 'Nenhum funcionario encontrado com esses filtros.'
                      : 'Nenhum funcionario cadastrado ainda.'}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              data?.data.map((func) => (
                <TableRow
                  key={func.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/funcionarios/${func.id}/editar`)}
                >
                  <TableCell className="font-medium text-slate-800">
                    {func.nome}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {formatCPF(func.cpf)}
                  </TableCell>
                  <TableCell className="text-sm text-slate-600">
                    {func.cargo || '-'}
                  </TableCell>
                  <TableCell className="text-sm text-slate-600">
                    {func.business_units?.nome || '-'}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {TIPO_CONTRATO_LABELS[func.tipo_contrato] || func.tipo_contrato}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {formatBRL(func.salario_bruto)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={func.ativo ? 'success' : 'outline'}>
                      {func.ativo ? 'Ativo' : 'Inativo'}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
            <p className="text-sm text-slate-500">
              Pagina {page} de {totalPages} ({data?.count} resultado{data?.count !== 1 ? 's' : ''})
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <ChevronLeft className="h-4 w-4" />
                Anterior
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                Proxima
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
