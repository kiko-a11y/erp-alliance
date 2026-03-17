import { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatBRL } from '@/lib/formatters'
import { Plus, Search, UserCheck, ChevronLeft, ChevronRight, Download, Upload } from 'lucide-react'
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
import { useFuncionarios, useCreateFuncionario, type FuncionarioFilters } from './useFuncionarios'
import { AREAS_FUNCIONARIO, CARGOS_FUNCIONARIO, NIVEIS_FUNCIONARIO, REGIMES_TRIBUTARIOS } from './FuncionarioForm'
import HelpButton from '@/components/HelpButton'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'

const PAGE_SIZE = 20

const TIPO_CONTRATO_LABELS: Record<string, string> = {
  clt: 'CLT',
  pj: 'PJ',
  estagiario: 'Estagiario',
}

// ---------- Planilha modelo CSV ----------

function downloadModeloCSV() {
  const headers = [
    'Nome*',
    'CPF',
    'Area',
    'Cargo',
    'Nivel',
    'BU*',
    'Tipo Contrato* (clt/pj/estagiario)',
    'Regime Tributario (simples/presumido/real)',
    'Tem 13o (sim/nao)',
    'Data Admissao* (dd/mm/aaaa)',
    'Salario Bruto*',
    'Vale Transporte',
    'Vale Refeicao',
    'Banco',
    'Agencia',
    'Conta',
    'Tipo Conta (corrente/poupanca)',
    'Tipo Pix (cpf/cnpj/email/telefone/aleatoria)',
    'Chave Pix',
    'Observacoes',
  ]

  const exemplo = [
    'Joao Silva',
    '123.456.789-00',
    'Operacao',
    'Pleno',
    '2',
    'nSco BH',
    'clt',
    'simples',
    'sim',
    '01/03/2025',
    '5000,00',
    '220,00',
    '800,00',
    'Santander',
    '1234',
    '56789-0',
    'corrente',
    'cpf',
    '12345678900',
    '',
  ]

  const areasList = `\n\n# Areas disponiveis: ${AREAS_FUNCIONARIO.join(', ')}`
  const cargosList = `\n# Cargos disponiveis: ${CARGOS_FUNCIONARIO.join(', ')}`
  const niveisList = `\n# Niveis disponiveis: ${NIVEIS_FUNCIONARIO.join(', ')}`
  const regimesList = `\n# Regimes: ${REGIMES_TRIBUTARIOS.map((r) => r.value).join(', ')}`

  const csvContent =
    '\uFEFF' +
    headers.join(';') +
    '\n' +
    exemplo.join(';') +
    areasList +
    cargosList +
    niveisList +
    regimesList

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'modelo_funcionarios.csv'
  link.click()
  URL.revokeObjectURL(url)
}

function parseDateBR(dateStr: string): string {
  if (!dateStr) return ''
  // Aceita dd/mm/aaaa ou aaaa-mm-dd
  if (dateStr.includes('/')) {
    const parts = dateStr.split('/')
    if (parts.length === 3) return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`
  }
  return dateStr
}

function parseBRLValue(str: string): number {
  if (!str) return 0
  const cleaned = str.replace(/[^\d,.-]/g, '').replace('.', '').replace(',', '.')
  return Math.round(parseFloat(cleaned || '0') * 100)
}

export default function FuncionariosPage() {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [busca, setBusca] = useState('')
  const [buscaDebounced, setBuscaDebounced] = useState('')
  const [buFiltro, setBuFiltro] = useState<string>('todos')
  const [tipoContratoFiltro, setTipoContratoFiltro] = useState<string>('todos')
  const [ativoFiltro, setAtivoFiltro] = useState<'todos' | 'ativo' | 'inativo'>('ativo')
  const [page, setPage] = useState(1)
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<{ ok: number; erros: string[] } | null>(null)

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

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function handleBuscaChange(value: string) {
    setBusca(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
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

  const { data, isLoading, error, refetch } = useFuncionarios(filters)
  const createMutation = useCreateFuncionario()

  const totalPages = data ? Math.ceil(data.count / PAGE_SIZE) : 0

  // ---------- Import CSV ----------
  const handleImportCSV = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    e.target.value = '' // reset input

    setImporting(true)
    setImportResult(null)

    try {
      const text = await file.text()
      const lines = text.split('\n').filter((l) => l.trim() && !l.startsWith('#'))
      if (lines.length < 2) {
        setImportResult({ ok: 0, erros: ['Arquivo vazio ou sem dados'] })
        return
      }

      const separator = lines[0].includes(';') ? ';' : ','
      // Skip header row (line 0), process data from line 1+
      lines[0].split(separator) // consume header
      const erros: string[] = []
      let ok = 0

      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(separator).map((c) => c.trim())
        if (cols.length < 6) continue

        const nome = cols[0]
        const cpf = cols[1]?.replace(/\D/g, '') || undefined
        const area = cols[2] || undefined
        const cargo = cols[3] || undefined
        const nivel = cols[4] || '-'
        const buNome = cols[5]
        const tipoContrato = (cols[6] || 'clt').toLowerCase() as 'clt' | 'pj' | 'estagiario'
        const regime = (cols[7] || 'simples').toLowerCase() as 'simples' | 'presumido' | 'real'
        const tem13 = (cols[8] || 'sim').toLowerCase() !== 'nao'
        const dataAdmissao = parseDateBR(cols[9] || '')
        const salarioBruto = parseBRLValue(cols[10] || '0')
        const vt = parseBRLValue(cols[11] || '0')
        const vr = parseBRLValue(cols[12] || '0')

        if (!nome) { erros.push(`Linha ${i + 1}: Nome obrigatorio`); continue }
        if (!buNome) { erros.push(`Linha ${i + 1}: BU obrigatoria`); continue }
        if (!dataAdmissao) { erros.push(`Linha ${i + 1}: Data admissao obrigatoria`); continue }
        if (salarioBruto <= 0) { erros.push(`Linha ${i + 1}: Salario bruto obrigatorio`); continue }

        const buMatch = bus.find((b) => b.nome.toLowerCase() === buNome.toLowerCase())
        if (!buMatch) { erros.push(`Linha ${i + 1}: BU "${buNome}" nao encontrada`); continue }

        try {
          await createMutation.mutateAsync({
            nome,
            cpf,
            area,
            cargo,
            nivel,
            bu_id: buMatch.id,
            tipo_contrato: tipoContrato,
            regime_tributario: regime,
            tem_decimo_terceiro: tem13,
            data_admissao: dataAdmissao,
            salario_bruto: salarioBruto,
            vale_transporte: vt,
            vale_refeicao: vr,
            dados_bancarios: {
              banco: cols[13] || undefined,
              agencia: cols[14] || undefined,
              conta: cols[15] || undefined,
              tipo_conta: (cols[16] as 'corrente' | 'poupanca') || undefined,
              tipo_pix: (cols[17] as 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria') || undefined,
              pix: cols[18] || undefined,
            },
            observacoes: cols[19] || undefined,
            created_by: user.id,
          })
          ok++
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'Erro desconhecido'
          erros.push(`Linha ${i + 1} (${nome}): ${msg}`)
        }
      }

      setImportResult({ ok, erros })
      if (ok > 0) refetch()
    } catch (err) {
      setImportResult({ ok: 0, erros: ['Erro ao ler arquivo'] })
    } finally {
      setImporting(false)
    }
  }, [bus, user, createMutation, refetch])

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
          <Button variant="outline" size="sm" onClick={downloadModeloCSV}>
            <Download className="h-4 w-4" />
            Modelo CSV
          </Button>
          <label>
            <Button variant="outline" size="sm" asChild disabled={importing}>
              <span className="cursor-pointer">
                <Upload className="h-4 w-4" />
                {importing ? 'Importando...' : 'Importar CSV'}
              </span>
            </Button>
            <input
              type="file"
              accept=".csv,.txt"
              className="hidden"
              onChange={handleImportCSV}
              disabled={importing}
            />
          </label>
          <Button onClick={() => navigate('/funcionarios/novo')}>
            <Plus className="h-4 w-4" />
            Novo Funcionario
          </Button>
        </div>
      </div>

      {importResult && (
        <div className={`rounded-lg border p-4 text-sm ${importResult.erros.length > 0 ? 'border-amber-200 bg-amber-50' : 'border-green-200 bg-green-50'}`}>
          <p className="font-medium">{importResult.ok} funcionario(s) importado(s) com sucesso</p>
          {importResult.erros.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-amber-700 space-y-1">
              {importResult.erros.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          )}
        </div>
      )}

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
              <TableHead>Area</TableHead>
              <TableHead>Cargo / Nivel</TableHead>
              <TableHead>BU</TableHead>
              <TableHead>Contrato</TableHead>
              <TableHead className="text-right">Salario Bruto</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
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
                  <TableCell className="text-sm text-slate-600">
                    {func.area || func.departamento || '-'}
                  </TableCell>
                  <TableCell className="text-sm text-slate-600">
                    {func.cargo || '-'}
                    {func.nivel && func.nivel !== '-' ? ` · N${func.nivel}` : ''}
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
