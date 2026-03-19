import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, CreditCard, FileUp, Loader2, Upload } from 'lucide-react'
// import HelpButton from '@/components/HelpButton'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/contexts/AuthContext'
import { formatBRL } from '@/lib/formatters'
import { parseFaturaSantanderPDF, type FaturaParseada } from '@/lib/parseFaturaSantander'
import {
  useCartoes,
  useFaturas,
  useImportarFatura,
  BANDEIRAS,
  STATUS_FATURA_LABELS,
  type CartaoCorporativo,
} from './useCartoesCorporativos'

// ---------- Status badge helper ----------

function StatusBadge({ status }: { status: string }) {
  const variant = status === 'pendente' ? 'warning'
    : status === 'classificada' ? 'info'
    : status === 'paga' ? 'success'
    : 'secondary'

  return (
    <Badge variant={variant as 'warning' | 'info' | 'success' | 'secondary'}>
      {STATUS_FATURA_LABELS[status] ?? status}
    </Badge>
  )
}

// ---------- Import Dialog ----------

function ImportDialog({
  open,
  onOpenChange,
  cartoes,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  cartoes: CartaoCorporativo[]
}) {
  const { user } = useAuth()
  const importMut = useImportarFatura()
  const fileRef = useRef<HTMLInputElement>(null)

  const [cartaoId, setCartaoId] = useState('')
  const [mesRef, setMesRef] = useState('')
  const [dataVenc, setDataVenc] = useState('')
  const [parsing, setParsing] = useState(false)
  const [preview, setPreview] = useState<FaturaParseada | null>(null)
  const [erro, setErro] = useState('')
  const [fileName, setFileName] = useState('')

  function reset() {
    setCartaoId('')
    setMesRef('')
    setDataVenc('')
    setPreview(null)
    setErro('')
    setFileName('')
    setParsing(false)
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setFileName(file.name)
    setErro('')
    setParsing(true)

    try {
      const parsed = await parseFaturaSantanderPDF(file)
      setPreview(parsed)
      if (parsed.mesReferencia && !mesRef) {
        setMesRef(parsed.mesReferencia)
      }
      if (parsed.dataVencimento && !dataVenc) {
        setDataVenc(parsed.dataVencimento)
      }
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao parsear PDF.')
    } finally {
      setParsing(false)
    }
  }

  async function handleImport() {
    if (!cartaoId) { setErro('Selecione um cartao.'); return }
    if (!mesRef) { setErro('Informe o mes de referencia.'); return }
    if (!preview || preview.lancamentos.length === 0) {
      setErro('Nenhum lancamento encontrado no PDF.')
      return
    }

    try {
      await importMut.mutateAsync({
        cartaoId,
        mesReferencia: mesRef,
        dataVencimento: dataVenc || null,
        lancamentos: preview.lancamentos,
        userId: user!.id,
        arquivoNome: fileName,
      })
      reset()
      onOpenChange(false)
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao importar.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v) }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Importar Fatura</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Cartao */}
          <div className="space-y-1.5">
            <Label>Cartao *</Label>
            <Select value={cartaoId} onValueChange={setCartaoId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione o cartao..." />
              </SelectTrigger>
              <SelectContent>
                {cartoes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nome} {c.ultimos_digitos ? `(****${c.ultimos_digitos})` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Mes referencia */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Mes Referencia *</Label>
              <Input
                type="month"
                value={mesRef}
                onChange={(e) => setMesRef(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Data Vencimento</Label>
              <Input
                type="date"
                value={dataVenc}
                onChange={(e) => setDataVenc(e.target.value)}
              />
            </div>
          </div>

          {/* File upload */}
          <div className="space-y-1.5">
            <Label>Arquivo PDF</Label>
            <div
              className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-slate-200 bg-slate-50 p-6 hover:border-blue-300 hover:bg-blue-50/30 transition-colors"
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="h-8 w-8 text-slate-400" />
              <p className="text-sm text-slate-500">
                {fileName || 'Clique para selecionar o PDF da fatura'}
              </p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          {/* Parsing indicator */}
          {parsing && (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Processando PDF...
            </div>
          )}

          {/* Preview */}
          {preview && (
            <Card>
              <CardContent className="pt-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-slate-500">Lancamentos encontrados</p>
                    <p className="text-lg font-semibold text-slate-800">{preview.lancamentos.length}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Valor total</p>
                    <p className="text-lg font-semibold text-slate-800">{formatBRL(preview.valorTotal)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Erro */}
          {erro && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {erro}
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => { reset(); onOpenChange(false) }}>
              Cancelar
            </Button>
            <Button
              onClick={handleImport}
              disabled={importMut.isPending || !preview || preview.lancamentos.length === 0}
            >
              {importMut.isPending ? (
                <><Loader2 className="h-4 w-4 mr-1 animate-spin" />Importando...</>
              ) : (
                <><FileUp className="h-4 w-4 mr-1" />Importar Fatura</>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ---------- Main Page ----------

export default function CartoesCorporativosPage() {
  const navigate = useNavigate()
  const { data: cartoes, isLoading: loadingCartoes, error: errorCartoes } = useCartoes()
  const { data: faturas, isLoading: loadingFaturas, error: errorFaturas } = useFaturas()
  const [importOpen, setImportOpen] = useState(false)

  const isLoading = loadingCartoes || loadingFaturas

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  const totalCartoes = cartoes?.length ?? 0
  const totalLimite = cartoes?.reduce((acc, c) => acc + (c.limite || 0), 0) ?? 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Cartoes Corporativos</h1>
          <p className="text-sm text-slate-500">
            Gestao de cartoes de credito e faturas
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* HelpButton - aguardando conteudo de ajuda */}
        </div>
      </div>

      {/* Error */}
      {(errorCartoes || errorFaturas) && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Erro ao carregar dados: {errorCartoes?.message || errorFaturas?.message}
        </div>
      )}

      {/* Tabs */}
      <Tabs defaultValue="cartoes">
        <TabsList>
          <TabsTrigger value="cartoes">Cartoes</TabsTrigger>
          <TabsTrigger value="faturas">Faturas</TabsTrigger>
        </TabsList>

        {/* Tab Cartoes */}
        <TabsContent value="cartoes">
          <div className="space-y-4">
            {/* Summary cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Card>
                <CardContent className="pt-4">
                  <p className="text-sm text-slate-500">Total de Cartoes</p>
                  <p className="text-2xl font-bold text-slate-800">{totalCartoes}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4">
                  <p className="text-sm text-slate-500">Limite Total</p>
                  <p className="text-2xl font-bold text-slate-800">{formatBRL(totalLimite)}</p>
                </CardContent>
              </Card>
            </div>

            {/* Table */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <CreditCard className="h-4 w-4" />
                  Cartoes Cadastrados
                </CardTitle>
                <Button size="sm" onClick={() => navigate('/cartoes/novo')}>
                  <Plus className="h-4 w-4 mr-1" />
                  Novo Cartao
                </Button>
              </CardHeader>
              <CardContent>
                {!cartoes || cartoes.length === 0 ? (
                  <div className="py-12 text-center">
                    <CreditCard className="mx-auto h-10 w-10 text-slate-300" />
                    <p className="mt-3 text-sm text-slate-500">
                      Nenhum cartao cadastrado ainda.
                    </p>
                    <Button
                      variant="outline"
                      className="mt-4"
                      onClick={() => navigate('/cartoes/novo')}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Cadastrar Cartao
                    </Button>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nome</TableHead>
                        <TableHead>Ultimos Digitos</TableHead>
                        <TableHead>Bandeira</TableHead>
                        <TableHead>Responsavel</TableHead>
                        <TableHead>Limite</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="w-[80px]" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {cartoes.map((c) => (
                        <TableRow key={c.id}>
                          <TableCell className="font-medium text-slate-800">
                            {c.nome}
                          </TableCell>
                          <TableCell className="font-mono text-sm text-slate-600">
                            {c.ultimos_digitos ? `****${c.ultimos_digitos}` : '-'}
                          </TableCell>
                          <TableCell className="text-sm text-slate-600">
                            {BANDEIRAS.find((b) => b.value === c.bandeira)?.label ?? c.bandeira}
                          </TableCell>
                          <TableCell className="text-sm text-slate-600">
                            {c.responsavel_nome ?? '-'}
                          </TableCell>
                          <TableCell className="text-sm font-mono text-slate-700">
                            {formatBRL(c.limite)}
                          </TableCell>
                          <TableCell>
                            <Badge variant={c.ativo ? 'success' : 'secondary'}>
                              {c.ativo ? 'Ativo' : 'Inativo'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => navigate(`/cartoes/${c.id}/editar`)}
                            >
                              Editar
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab Faturas */}
        <TabsContent value="faturas">
          <div className="space-y-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileUp className="h-4 w-4" />
                  Faturas Importadas
                </CardTitle>
                <Button size="sm" onClick={() => setImportOpen(true)}>
                  <Upload className="h-4 w-4 mr-1" />
                  Importar Fatura
                </Button>
              </CardHeader>
              <CardContent>
                {!faturas || faturas.length === 0 ? (
                  <div className="py-12 text-center">
                    <FileUp className="mx-auto h-10 w-10 text-slate-300" />
                    <p className="mt-3 text-sm text-slate-500">
                      Nenhuma fatura importada ainda.
                    </p>
                    <Button
                      variant="outline"
                      className="mt-4"
                      onClick={() => setImportOpen(true)}
                    >
                      <Upload className="h-4 w-4 mr-1" />
                      Importar Primeira Fatura
                    </Button>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Cartao</TableHead>
                        <TableHead>Mes</TableHead>
                        <TableHead>Valor Total</TableHead>
                        <TableHead>Classificados</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="w-[80px]" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {faturas.map((f) => (
                        <TableRow
                          key={f.id}
                          className="cursor-pointer hover:bg-slate-50"
                          onClick={() => navigate(`/cartoes/faturas/${f.id}`)}
                        >
                          <TableCell className="font-medium text-slate-800">
                            {f.cartao_nome ?? '-'}
                          </TableCell>
                          <TableCell className="text-sm text-slate-600">
                            {f.mes_referencia}
                          </TableCell>
                          <TableCell className="font-mono text-sm text-slate-700">
                            {formatBRL(f.valor_total)}
                          </TableCell>
                          <TableCell className="text-sm text-slate-600">
                            {f.lancamentos_classificados}/{f.total_lancamentos}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={f.status} />
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="sm">
                              Ver
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Import Dialog */}
      <ImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        cartoes={cartoes ?? []}
      />
    </div>
  )
}
