import { useState, useEffect } from 'react'
import {
  Plus,
  Trash2,
  RefreshCw,
  Loader2,
  Download,
  Key,
  Calendar,
  MapPin,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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
  DialogTrigger,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Checkbox } from '@/components/ui/checkbox'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import {
  useSymplaConfigs,
  useCreateSymplaConfig,
  useDeleteSymplaConfig,
  useSymplaEventos,
  useSyncEventos,
  useAllImportacoes,
  useImportarParticipantes,
} from './useSympla'

function formatDateBR(dateStr: string | null | undefined): string {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function formatDateTimeBR(dateStr: string | null | undefined): string {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function maskToken(token: string): string {
  if (!token || token.length < 4) return '****'
  return `****${token.slice(-4)}`
}

function statusBadge(status: string) {
  switch (status) {
    case 'em_andamento':
      return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">Em andamento</Badge>
    case 'concluido':
      return <Badge className="bg-green-100 text-green-800 border-green-200">Concluido</Badge>
    case 'erro':
      return <Badge className="bg-red-100 text-red-800 border-red-200">Erro</Badge>
    default:
      return <Badge variant="outline">{status}</Badge>
  }
}

export default function SymplaConfigPage() {
  const { user } = useAuth()

  // BU loading
  const [bus, setBus] = useState<{ id: string; nome: string }[]>([])
  useEffect(() => {
    async function fetchBUs() {
      const { data } = await supabase
        .from('business_units')
        .select('id, nome')
        .order('nome')
      setBus((data ?? []) as { id: string; nome: string }[])
    }
    fetchBUs()
  }, [])

  // ---- Config tab state ----
  const { data: configs, isLoading: loadingConfigs } = useSymplaConfigs()
  const createConfig = useCreateSymplaConfig()
  const deleteConfig = useDeleteSymplaConfig()
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [newBuId, setNewBuId] = useState('')
  const [newToken, setNewToken] = useState('')
  const [newLabel, setNewLabel] = useState('')

  function handleCreateConfig() {
    if (!newBuId || !newToken) return
    createConfig.mutate(
      { bu_id: newBuId, s_token: newToken, label: newLabel || null },
      {
        onSuccess: () => {
          setAddDialogOpen(false)
          setNewBuId('')
          setNewToken('')
          setNewLabel('')
        },
      }
    )
  }

  // ---- Eventos tab state ----
  const [selectedConfigId, setSelectedConfigId] = useState('')
  const selectedConfig = configs?.find((c: any) => c.id === selectedConfigId)
  const { data: eventos, isLoading: loadingEventos } = useSymplaEventos(selectedConfigId || undefined)
  const syncEventos = useSyncEventos()
  const [selectedEventIds, setSelectedEventIds] = useState<Set<string>>(new Set())

  // Import progress state
  const [importDialogOpen, setImportDialogOpen] = useState(false)
  const [importingEventName, setImportingEventName] = useState('')
  const [importProgress, setImportProgress] = useState({ fetched: 0, total: 0 })
  const [importSummary, setImportSummary] = useState<{
    total: number
    novos: number
    atualizados: number
    ignorados: number
  } | null>(null)
  const [importRunning, setImportRunning] = useState(false)
  const importarParticipantes = useImportarParticipantes()

  function toggleEvent(eventId: string) {
    setSelectedEventIds((prev) => {
      const next = new Set(prev)
      if (next.has(eventId)) {
        next.delete(eventId)
      } else {
        next.add(eventId)
      }
      return next
    })
  }

  function toggleAllEvents() {
    if (!eventos) return
    if (selectedEventIds.size === eventos.length) {
      setSelectedEventIds(new Set())
    } else {
      setSelectedEventIds(new Set(eventos.map((e: any) => e.id)))
    }
  }

  async function handleImportSelected() {
    if (!selectedConfig || selectedEventIds.size === 0 || !user) return
    const eventsToImport = eventos?.filter((e: any) => selectedEventIds.has(e.id)) ?? []
    if (eventsToImport.length === 0) return

    setImportDialogOpen(true)
    setImportRunning(true)
    setImportSummary(null)

    let totalNovos = 0
    let totalAtualizados = 0
    let totalIgnorados = 0

    for (const evento of eventsToImport) {
      setImportingEventName(evento.nome)
      setImportProgress({ fetched: 0, total: 0 })

      try {
        const result = await importarParticipantes.mutateAsync({
          eventoInternoId: evento.id,
          symplaEventId: evento.sympla_event_id,
          sToken: selectedConfig.s_token,
          userId: user.id,
          onProgress: (fetched: number, total: number) => {
            setImportProgress({ fetched, total })
          },
        })

        totalNovos += result.novos
        totalAtualizados += result.atualizados
        totalIgnorados += result.ignorados
      } catch (err) {
        console.error('[SYMPLA IMPORT] Error importing event:', evento.nome, err)
      }
    }

    setImportRunning(false)
    setImportSummary({
      total: totalNovos + totalAtualizados + totalIgnorados,
      novos: totalNovos,
      atualizados: totalAtualizados,
      ignorados: totalIgnorados,
    })
    setSelectedEventIds(new Set())
  }

  // ---- Historico tab ----
  const { data: importacoes, isLoading: loadingImportacoes } = useAllImportacoes()

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sympla</h1>
          <p className="text-sm text-slate-500">
            Configuracao de API e importacao de participantes
          </p>
        </div>
      </div>

      <Tabs defaultValue="config">
        <TabsList>
          <TabsTrigger value="config">Configuracao</TabsTrigger>
          <TabsTrigger value="eventos">Eventos</TabsTrigger>
          <TabsTrigger value="historico">Historico</TabsTrigger>
        </TabsList>

        {/* ===================== TAB CONFIGURACAO ===================== */}
        <TabsContent value="config" className="space-y-4">
          <div className="flex justify-end">
            <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Adicionar Token
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Adicionar Token Sympla</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-2">
                  <div className="space-y-2">
                    <Label>Unidade de Negocio</Label>
                    <Select value={newBuId} onValueChange={setNewBuId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione a BU" />
                      </SelectTrigger>
                      <SelectContent>
                        {bus.map((bu) => (
                          <SelectItem key={bu.id} value={bu.id}>
                            {bu.nome}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Token da API</Label>
                    <Input
                      type="text"
                      placeholder="Cole o token da API Sympla"
                      value={newToken}
                      onChange={(e) => setNewToken(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Label (opcional)</Label>
                    <Input
                      placeholder="Ex: nS Eventos - Producao"
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                    />
                  </div>
                  <Button
                    className="w-full"
                    onClick={handleCreateConfig}
                    disabled={!newBuId || !newToken || createConfig.isPending}
                  >
                    {createConfig.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : null}
                    Salvar
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {loadingConfigs ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
            </div>
          ) : !configs || configs.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              Nenhuma configuracao cadastrada. Adicione um token para comecar.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {configs.map((config: any) => (
                <Card key={config.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <CardTitle className="text-base">
                        {config.business_units?.nome || 'BU'}
                      </CardTitle>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-500 hover:text-red-700 hover:bg-red-50 -mt-1 -mr-2"
                        onClick={() => deleteConfig.mutate(config.id)}
                        disabled={deleteConfig.isPending}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    {config.label && (
                      <div className="text-slate-600">{config.label}</div>
                    )}
                    <div className="flex items-center gap-2 text-slate-500">
                      <Key className="h-3.5 w-3.5" />
                      <span className="font-mono">{maskToken(config.s_token)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-500">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>
                        Ultima sinc:{' '}
                        {config.last_sync_at
                          ? formatDateTimeBR(config.last_sync_at)
                          : 'Nunca'}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ===================== TAB EVENTOS ===================== */}
        <TabsContent value="eventos" className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="w-80">
              <Select value={selectedConfigId} onValueChange={(v) => { setSelectedConfigId(v); setSelectedEventIds(new Set()) }}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione uma configuracao" />
                </SelectTrigger>
                <SelectContent>
                  {(configs ?? []).map((c: any) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.business_units?.nome || 'BU'}
                      {c.label ? ` - ${c.label}` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              variant="outline"
              disabled={!selectedConfig || syncEventos.isPending}
              onClick={() => {
                if (!selectedConfig) return
                syncEventos.mutate({
                  configId: selectedConfig.id,
                  sToken: selectedConfig.s_token,
                  buId: selectedConfig.bu_id,
                })
              }}
            >
              {syncEventos.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 h-4 w-4" />
              )}
              Sincronizar Eventos
            </Button>
          </div>

          {!selectedConfigId ? (
            <div className="text-center py-12 text-slate-500">
              Selecione uma configuracao para ver os eventos.
            </div>
          ) : loadingEventos ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
            </div>
          ) : !eventos || eventos.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              Nenhum evento encontrado. Clique em &quot;Sincronizar Eventos&quot; para buscar.
            </div>
          ) : (
            <>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">
                        <Checkbox
                          checked={selectedEventIds.size === eventos.length && eventos.length > 0}
                          onCheckedChange={toggleAllEvents}
                        />
                      </TableHead>
                      <TableHead>Evento</TableHead>
                      <TableHead>Data Inicio</TableHead>
                      <TableHead>Local</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Participantes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {eventos.map((evento: any) => (
                      <TableRow key={evento.id}>
                        <TableCell>
                          <Checkbox
                            checked={selectedEventIds.has(evento.id)}
                            onCheckedChange={() => toggleEvent(evento.id)}
                          />
                        </TableCell>
                        <TableCell className="font-medium">{evento.nome}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5 text-slate-600">
                            <Calendar className="h-3.5 w-3.5" />
                            {formatDateBR(evento.start_date)}
                          </div>
                        </TableCell>
                        <TableCell>
                          {evento.location ? (
                            <div className="flex items-center gap-1.5 text-slate-600">
                              <MapPin className="h-3.5 w-3.5" />
                              {evento.location}
                            </div>
                          ) : (
                            '-'
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{evento.status || '-'}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5 text-slate-600">
                            <Users className="h-3.5 w-3.5" />
                            {evento.total_participantes ?? 0}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex justify-end">
                <Button
                  disabled={selectedEventIds.size === 0 || importRunning}
                  onClick={handleImportSelected}
                >
                  <Download className="mr-2 h-4 w-4" />
                  Importar Selecionados ({selectedEventIds.size})
                </Button>
              </div>
            </>
          )}

          {/* Import progress dialog */}
          <Dialog open={importDialogOpen} onOpenChange={(open) => { if (!importRunning) setImportDialogOpen(open) }}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {importRunning ? 'Importando Participantes' : 'Importacao Concluida'}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                {importRunning ? (
                  <>
                    <div className="text-sm text-slate-700 font-medium">
                      {importingEventName}
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2.5">
                      <div
                        className="bg-blue-600 h-2.5 rounded-full transition-all duration-300"
                        style={{
                          width: `${importProgress.total > 0 ? Math.round((importProgress.fetched / importProgress.total) * 100) : 0}%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Importando... {importProgress.fetched} de {importProgress.total} participantes
                    </div>
                  </>
                ) : importSummary ? (
                  <>
                    <div className="text-sm text-slate-700">
                      Importacao concluida! {importSummary.novos} novos, {importSummary.atualizados} atualizados, {importSummary.ignorados} ignorados
                    </div>
                    <Button
                      className="w-full"
                      onClick={() => {
                        setImportDialogOpen(false)
                        setImportSummary(null)
                      }}
                    >
                      Fechar
                    </Button>
                  </>
                ) : null}
              </div>
            </DialogContent>
          </Dialog>
        </TabsContent>

        {/* ===================== TAB HISTORICO ===================== */}
        <TabsContent value="historico" className="space-y-4">
          {loadingImportacoes ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
            </div>
          ) : !importacoes || importacoes.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              Nenhuma importacao realizada ainda.
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Evento</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Novos</TableHead>
                    <TableHead className="text-right">Atualizados</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {importacoes.map((imp: any) => (
                    <TableRow key={imp.id}>
                      <TableCell className="font-medium">
                        {imp.sympla_eventos?.nome || '-'}
                      </TableCell>
                      <TableCell>{formatDateTimeBR(imp.created_at)}</TableCell>
                      <TableCell className="text-right">{imp.total_participantes ?? 0}</TableCell>
                      <TableCell className="text-right">{imp.total_novos ?? 0}</TableCell>
                      <TableCell className="text-right">{imp.total_atualizados ?? 0}</TableCell>
                      <TableCell>{statusBadge(imp.status)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
