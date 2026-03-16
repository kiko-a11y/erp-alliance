import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { CheckCircle2, Loader2, AlertCircle, Unplug } from 'lucide-react'
import { testConnection } from './mondayApi'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentToken: string | null
  onSave: (token: string, slug?: string) => void
  onDisconnect: () => void
}

export default function MondayConfigDialog({ open, onOpenChange, currentToken, onSave, onDisconnect }: Props) {
  const [inputToken, setInputToken] = useState('')
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ ok: boolean; name?: string; slug?: string; error?: string } | null>(null)

  async function testarConexao() {
    const token = inputToken.trim()
    if (!token) return
    setTesting(true)
    setTestResult(null)
    try {
      const me = await testConnection(token)
      setTestResult({ ok: true, name: me.name, slug: me.account?.slug })
    } catch (err) {
      setTestResult({ ok: false, error: err instanceof Error ? err.message : 'Erro desconhecido' })
    } finally {
      setTesting(false)
    }
  }

  function salvar() {
    const token = inputToken.trim()
    if (!token) return
    onSave(token, testResult?.slug)
    setInputToken('')
    setTestResult(null)
    onOpenChange(false)
  }

  function desconectar() {
    onDisconnect()
    setInputToken('')
    setTestResult(null)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Configurar Monday.com</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-slate-700">Como obter o API Token:</h4>
            <ol className="list-decimal list-inside space-y-1.5 text-sm text-slate-600">
              <li>No Monday, clique no seu <strong>avatar</strong> (canto superior direito)</li>
              <li>Clique em <strong>&quot;Developers&quot;</strong></li>
              <li>Na nova aba, clique em <strong>&quot;My Access Tokens&quot;</strong></li>
              <li>Copie o token e cole abaixo</li>
            </ol>
          </div>

          <div className="space-y-2">
            <Label htmlFor="monday-token">API Token</Label>
            <Input
              id="monday-token"
              type="password"
              placeholder="eyJhbGciOiJIUzI1NiJ9..."
              value={inputToken}
              onChange={(e) => { setInputToken(e.target.value); setTestResult(null) }}
              onKeyDown={(e) => e.key === 'Enter' && testarConexao()}
            />
          </div>

          {testResult && (
            <div className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm ${
              testResult.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
            }`}>
              {testResult.ok ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Conectado como <strong>{testResult.name}</strong>
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4" />
                  {testResult.error === 'TOKEN_INVALID' ? 'Token invalido. Verifique e tente novamente.' : testResult.error}
                </>
              )}
            </div>
          )}

          {currentToken && (
            <div className="pt-2 border-t">
              <Button variant="outline" size="sm" className="text-red-600 hover:text-red-700" onClick={desconectar}>
                <Unplug className="h-4 w-4 mr-1" />
                Desconectar Monday
              </Button>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            variant="outline"
            onClick={testarConexao}
            disabled={!inputToken.trim() || testing}
          >
            {testing && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
            Testar Conexao
          </Button>
          <Button
            onClick={salvar}
            disabled={!testResult?.ok}
          >
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
