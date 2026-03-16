import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import {
  Settings,
  Kanban,
  ArrowRight,
  Search,
  Loader2,
  KeyRound,
} from 'lucide-react'
import { useMondayToken, useMondayBoards } from './useMonday'
import MondayConfigDialog from './MondayConfigDialog'

export default function MondayPage() {
  const navigate = useNavigate()
  const { token, setToken, clearToken } = useMondayToken()
  const { data: boards, isLoading, error } = useMondayBoards(token)
  const [configOpen, setConfigOpen] = useState(false)
  const [busca, setBusca] = useState('')

  // Filtrar boards por busca
  const boardsFiltrados = boards?.filter((b) =>
    b.name.toLowerCase().includes(busca.toLowerCase()),
  )

  // Agrupar por workspace
  const porWorkspace = boardsFiltrados?.reduce<Record<string, typeof boardsFiltrados>>((acc, b) => {
    const ws = b.workspace?.name || 'Principal'
    if (!acc[ws]) acc[ws] = []
    acc[ws].push(b)
    return acc
  }, {})

  // ---------- Sem token ----------
  if (!token) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Monday.com</h1>
          <p className="text-sm text-slate-500">Integre seus boards do Monday ao ERP</p>
        </div>

        <Card>
          <CardContent className="py-16 text-center">
            <KeyRound className="h-12 w-12 text-slate-300 mx-auto mb-4" />
            <h3 className="font-semibold text-slate-700 mb-2">Conecte sua conta do Monday</h3>
            <p className="text-sm text-slate-500 mb-6 max-w-md mx-auto">
              Para visualizar e gerenciar seus boards diretamente no ERP, conecte sua conta
              do Monday.com usando um API Token.
            </p>
            <Button onClick={() => setConfigOpen(true)}>
              <Settings className="h-4 w-4 mr-2" />
              Configurar Conexao
            </Button>
          </CardContent>
        </Card>

        <MondayConfigDialog
          open={configOpen}
          onOpenChange={setConfigOpen}
          currentToken={null}
          onSave={setToken}
          onDisconnect={clearToken}
        />
      </div>
    )
  }

  // ---------- Com token ----------
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Monday.com</h1>
          <p className="text-sm text-slate-500">Seus boards do Monday</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setConfigOpen(true)}>
          <Settings className="h-4 w-4 mr-1" />
          Configuracoes
        </Button>
      </div>

      {/* Busca */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          placeholder="Buscar board..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
          <span className="ml-3 text-slate-500">Carregando boards...</span>
        </div>
      )}

      {/* Erro */}
      {error && (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-sm text-red-600 mb-4">
              {(error as Error).message === 'TOKEN_INVALID'
                ? 'Token invalido ou expirado. Reconfigure a conexao.'
                : `Erro ao carregar boards: ${(error as Error).message}`}
            </p>
            <Button variant="outline" onClick={() => setConfigOpen(true)}>
              Reconfigurar
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Boards agrupados por workspace */}
      {porWorkspace && Object.entries(porWorkspace).map(([workspace, wsBoards]) => (
        <div key={workspace} className="space-y-3">
          {Object.keys(porWorkspace).length > 1 && (
            <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">
              {workspace}
            </h2>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {wsBoards.map((board) => (
              <Card
                key={board.id}
                className="group hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => navigate(`/monday/${board.id}`)}
              >
                <CardContent className="pt-5 pb-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50">
                      <Kanban className="h-5 w-5 text-indigo-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-slate-800 truncate">{board.name}</h3>
                      {board.description && (
                        <p className="text-xs text-slate-400 truncate mt-0.5">{board.description}</p>
                      )}
                      <span className="inline-block mt-1 text-[10px] uppercase tracking-wider text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                        {board.board_kind === 'public' ? 'Publico' : board.board_kind === 'private' ? 'Privado' : board.board_kind}
                      </span>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-indigo-500 transition-colors mt-1 shrink-0" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ))}

      {/* Sem resultados */}
      {boardsFiltrados && boardsFiltrados.length === 0 && !isLoading && (
        <div className="text-center py-8 text-sm text-slate-500">
          {busca ? `Nenhum board encontrado para "${busca}"` : 'Nenhum board encontrado no workspace'}
        </div>
      )}

      <MondayConfigDialog
        open={configOpen}
        onOpenChange={setConfigOpen}
        currentToken={token}
        onSave={setToken}
        onDisconnect={clearToken}
      />
    </div>
  )
}
