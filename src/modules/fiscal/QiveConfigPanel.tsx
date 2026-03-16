// ============================================================
// QiveConfigPanel — Painel de configuração e sync da Qive
// Exibe: form de credenciais, botão sync manual, logs, status
// ============================================================

import { useState, useEffect } from 'react'
import {
  RefreshCw,
  Settings2,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  Zap,
  Info,
  RotateCcw,
  Eye,
  EyeOff,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import {
  useQiveConfig,
  useSaveQiveConfig,
  useToggleQiveSync,
  useQiveSync,
  useQiveSyncLogs,
  useResetQiveCursors,
  type QiveConfigInput,
} from './useQiveSync'
import { useAuth } from '@/contexts/AuthContext'

// ---------- Helpers ----------

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return 'Nunca'
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Agora'
  if (mins < 60) return `${mins}min atrás`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h atrás`
  const days = Math.floor(hours / 24)
  return `${days}d atrás`
}

function formatDateTime(dateStr: string | null): string {
  if (!dateStr) return '-'
  return new Date(dateStr).toLocaleString('pt-BR')
}

// ---------- Component ----------

export function QiveConfigPanel() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'diretoria' || user?.role === 'gerente'

  const { data: config, isLoading: loadingConfig } = useQiveConfig()
  const saveMutation = useSaveQiveConfig()
  const toggleMutation = useToggleQiveSync()
  const syncMutation = useQiveSync()
  const resetMutation = useResetQiveCursors()
  const { data: logs } = useQiveSyncLogs(5)

  // Form state
  const [formOpen, setFormOpen] = useState(false)
  const [apiId, setApiId] = useState('')
  const [apiSecret, setApiSecret] = useState('')
  const [cnpjEmpresa, setCnpjEmpresa] = useState('')
  const [isSandbox, setIsSandbox] = useState(true)
  const [showSecret, setShowSecret] = useState(false)

  // Preencher form quando config carrega
  useEffect(() => {
    if (config) {
      setApiId(config.api_id)
      setApiSecret(config.api_secret)
      setCnpjEmpresa(config.cnpj_empresa)
      setIsSandbox(
        (config.base_url || '').includes('sandbox')
      )
    }
  }, [config])

  function handleSave() {
    if (!apiId.trim() || !apiSecret.trim() || !cnpjEmpresa.trim()) return

    const input: QiveConfigInput = {
      api_id: apiId.trim(),
      api_secret: apiSecret.trim(),
      cnpj_empresa: cnpjEmpresa.trim(),
      base_url: isSandbox
        ? 'https://sandbox-api.arquivei.com.br'
        : 'https://api.arquivei.com.br',
    }

    saveMutation.mutate(input, {
      onSuccess: () => setFormOpen(false),
    })
  }

  function handleSync(tipo: 'nfe' | 'nfse' | 'all' = 'all') {
    syncMutation.mutate(tipo)
  }

  const isConfigured = !!config?.api_id
  const isSyncing = syncMutation.isPending

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-50">
            <Zap className="h-5 w-5 text-violet-600" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-800">
              Qive — Captura Automática
            </h3>
            <p className="text-xs text-slate-500">
              Importa NFs emitidas contra a naSala direto da SEFAZ
              {isConfigured && config?.base_url?.includes('sandbox') && (
                <Badge variant="secondary" className="ml-2 text-[9px] bg-amber-50 text-amber-600 border-amber-200">
                  SANDBOX
                </Badge>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isConfigured && (
            <>
              <div className="flex items-center gap-2 mr-2">
                <Switch
                  checked={config?.sync_enabled ?? false}
                  onCheckedChange={(checked) => toggleMutation.mutate(checked)}
                  disabled={toggleMutation.isPending}
                />
                <span className="text-xs text-slate-500">
                  {config?.sync_enabled ? 'Ativo' : 'Pausado'}
                </span>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => handleSync('all')}
                disabled={isSyncing}
              >
                {isSyncing ? (
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4 mr-1" />
                )}
                {isSyncing ? 'Sincronizando...' : 'Sincronizar Agora'}
              </Button>
            </>
          )}

          {isAdmin && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setFormOpen(!formOpen)}
            >
              <Settings2 className="h-4 w-4 mr-1" />
              {isConfigured ? 'Editar' : 'Configurar'}
            </Button>
          )}
        </div>
      </div>

      {/* Status Cards */}
      {isConfigured && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          {/* Status */}
          <Card>
            <CardContent className="p-3">
              <p className="text-[10px] font-medium text-slate-400 uppercase mb-1">
                Status
              </p>
              <div className="flex items-center gap-1.5">
                {config.last_sync_status === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                ) : config.last_sync_status === 'error' ? (
                  <XCircle className="h-4 w-4 text-red-500" />
                ) : (
                  <Clock className="h-4 w-4 text-slate-400" />
                )}
                <span className="text-sm font-medium">
                  {config.last_sync_status === 'success'
                    ? 'OK'
                    : config.last_sync_status === 'error'
                      ? 'Erro'
                      : 'Nunca executou'}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Última sync */}
          <Card>
            <CardContent className="p-3">
              <p className="text-[10px] font-medium text-slate-400 uppercase mb-1">
                Última Sync
              </p>
              <p className="text-sm font-medium text-slate-700">
                {timeAgo(config.last_sync_at)}
              </p>
            </CardContent>
          </Card>

          {/* NFs encontradas */}
          <Card>
            <CardContent className="p-3">
              <p className="text-[10px] font-medium text-slate-400 uppercase mb-1">
                Encontradas (última)
              </p>
              <p className="text-sm font-medium text-blue-600">
                {config.last_sync_nfs_found ?? 0}
              </p>
            </CardContent>
          </Card>

          {/* NFs importadas */}
          <Card>
            <CardContent className="p-3">
              <p className="text-[10px] font-medium text-slate-400 uppercase mb-1">
                Importadas (última)
              </p>
              <p className="text-sm font-medium text-emerald-600">
                {config.last_sync_nfs_imported ?? 0}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Resultado do sync atual */}
      {syncMutation.isSuccess && syncMutation.data && (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="p-3">
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <span className="text-sm font-medium text-green-800">
                Sincronização concluída!
              </span>
            </div>
            <p className="text-xs text-green-700">
              {syncMutation.data.nfs_found} NFs encontradas •{' '}
              {syncMutation.data.nfs_imported} importadas •{' '}
              {syncMutation.data.nfs_duplicated} duplicadas
              {syncMutation.data.nfs_errors > 0 && (
                <span className="text-red-600">
                  {' '}
                  • {syncMutation.data.nfs_errors} erros
                </span>
              )}
            </p>
          </CardContent>
        </Card>
      )}

      {syncMutation.isError && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-3">
            <div className="flex items-center gap-2">
              <XCircle className="h-4 w-4 text-red-600" />
              <span className="text-sm font-medium text-red-800">
                Erro na sincronização
              </span>
            </div>
            <p className="text-xs text-red-600 mt-1">
              {syncMutation.error instanceof Error
                ? syncMutation.error.message
                : 'Erro desconhecido'}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Not configured banner */}
      {!isConfigured && !loadingConfig && (
        <Card className="border-blue-200 bg-blue-50">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <Info className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-blue-800 mb-1">
                  Qive não configurada
                </p>
                <p className="text-xs text-blue-700 mb-3">
                  Para ativar a captura automática de NFs, cadastre as
                  credenciais da API Qive. Você precisa de uma conta ativa no{' '}
                  <a
                    href="https://qive.com.br"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-medium"
                  >
                    qive.com.br
                  </a>
                </p>
                {isAdmin && (
                  <Button size="sm" onClick={() => setFormOpen(true)}>
                    <Settings2 className="h-4 w-4 mr-1" />
                    Configurar Agora
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Config Form */}
      {formOpen && isAdmin && (
        <>
          <Separator />
          <div className="space-y-4 bg-slate-50 rounded-lg p-4 border">
            <h4 className="text-sm font-semibold text-slate-700">
              Credenciais da API Qive
            </h4>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="qive-api-id" className="text-xs">
                  API ID
                </Label>
                <Input
                  id="qive-api-id"
                  value={apiId}
                  onChange={(e) => setApiId(e.target.value)}
                  placeholder="Seu API ID da Qive"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="qive-api-secret" className="text-xs">
                  API Secret
                </Label>
                <div className="relative">
                  <Input
                    id="qive-api-secret"
                    type={showSecret ? 'text' : 'password'}
                    value={apiSecret}
                    onChange={(e) => setApiSecret(e.target.value)}
                    placeholder="Sua chave secreta"
                    className="pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                    onClick={() => setShowSecret(!showSecret)}
                  >
                    {showSecret ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="qive-cnpj" className="text-xs">
                  CNPJ da Empresa (naSala)
                </Label>
                <Input
                  id="qive-cnpj"
                  value={cnpjEmpresa}
                  onChange={(e) => setCnpjEmpresa(e.target.value)}
                  placeholder="00.000.000/0000-00"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Ambiente</Label>
                <div className="flex items-center gap-3 h-9">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={!isSandbox}
                      onCheckedChange={(checked) => setIsSandbox(!checked)}
                    />
                    <span className="text-sm">
                      {isSandbox ? (
                        <Badge variant="secondary" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200">
                          Sandbox (teste)
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[10px] bg-green-50 text-green-700 border-green-200">
                          Produção
                        </Badge>
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                onClick={handleSave}
                disabled={
                  saveMutation.isPending ||
                  !apiId.trim() ||
                  !apiSecret.trim() ||
                  !cnpjEmpresa.trim()
                }
              >
                {saveMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                ) : null}
                Salvar Credenciais
              </Button>
              <Button variant="ghost" onClick={() => setFormOpen(false)}>
                Cancelar
              </Button>

              {isConfigured && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-auto text-amber-600 hover:text-amber-700"
                  onClick={() => {
                    if (
                      confirm(
                        'Resetar cursors vai re-importar NFs desde o início. NFs duplicadas serão ignoradas. Continuar?'
                      )
                    ) {
                      resetMutation.mutate()
                    }
                  }}
                  disabled={resetMutation.isPending}
                >
                  <RotateCcw className="h-3.5 w-3.5 mr-1" />
                  Resetar Cursors
                </Button>
              )}
            </div>
          </div>
        </>
      )}

      {/* Sync Logs */}
      {isConfigured && logs && logs.length > 0 && (
        <>
          <Separator />
          <div>
            <h4 className="text-xs font-semibold text-slate-500 uppercase mb-2">
              Histórico de Sincronizações
            </h4>
            <div className="space-y-1.5">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between bg-white border rounded-md px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    {log.status === 'success' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                    ) : log.status === 'error' ? (
                      <XCircle className="h-3.5 w-3.5 text-red-500" />
                    ) : (
                      <Loader2 className="h-3.5 w-3.5 text-blue-500 animate-spin" />
                    )}
                    <span className="text-slate-600">
                      {formatDateTime(log.started_at)}
                    </span>
                    <Badge
                      variant={
                        log.tipo === 'all'
                          ? 'default'
                          : 'secondary'
                      }
                      className="text-[10px]"
                    >
                      {log.tipo === 'all'
                        ? 'Completo'
                        : log.tipo.toUpperCase()}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-3 text-slate-500">
                    <span>
                      {log.nfs_found} encontradas
                    </span>
                    <span className="text-emerald-600 font-medium">
                      +{log.nfs_imported} novas
                    </span>
                    {log.nfs_duplicated > 0 && (
                      <span className="text-slate-400">
                        {log.nfs_duplicated} dup.
                      </span>
                    )}
                    {log.nfs_errors > 0 && (
                      <span className="text-red-500">
                        {log.nfs_errors} erros
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
