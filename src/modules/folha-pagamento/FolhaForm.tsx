import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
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
import { useAuth } from '@/contexts/AuthContext'
import { useCreateFolha } from './useFolhaPagamento'
import { supabase } from '@/lib/supabase'

interface BU {
  id: string
  nome: string
}

export default function FolhaForm() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const createMutation = useCreateFolha()

  const [competencia, setCompetencia] = useState('')
  const [buId, setBuId] = useState('')
  const [busAdicionais, setBusAdicionais] = useState<string[]>([])
  const [bus, setBus] = useState<BU[]>([])
  const [loadingBus, setLoadingBus] = useState(true)

  useEffect(() => {
    async function fetchBUs() {
      setLoadingBus(true)
      const { data } = await supabase
        .from('business_units')
        .select('id, nome')
        .order('nome')
      setBus(data ?? [])
      setLoadingBus(false)
    }
    fetchBUs()
  }, [])

  // Quando muda a BU principal, limpa as adicionais
  function handleBuChange(value: string) {
    setBuId(value)
    setBusAdicionais([])
  }

  function toggleBuAdicional(id: string) {
    setBusAdicionais((prev) =>
      prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id]
    )
  }

  // BUs disponíveis para consolidar (todas exceto a selecionada)
  const busDisponiveis = bus.filter((b) => b.id !== buId)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!competencia || !buId || !user) return

    const allBuIds = [buId, ...busAdicionais]

    const folhaId = await createMutation.mutateAsync({
      competencia,
      bu_id: buId,
      bu_ids: allBuIds.length > 1 ? allBuIds : undefined,
      userId: user.id,
    })

    if (folhaId) {
      navigate(`/folha-pagamento/${folhaId}`)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate('/folha-pagamento')}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Voltar
        </Button>
        <h1 className="text-2xl font-bold text-slate-900">Nova Folha de Pagamento</h1>
      </div>

      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle>Criar Folha</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="competencia">Competência</Label>
              <Input
                id="competencia"
                type="month"
                value={competencia}
                onChange={(e) => setCompetencia(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="bu">Business Unit Principal</Label>
              {loadingBus ? (
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Carregando...
                </div>
              ) : (
                <Select value={buId} onValueChange={handleBuChange} required>
                  <SelectTrigger id="bu">
                    <SelectValue placeholder="Selecione uma BU" />
                  </SelectTrigger>
                  <SelectContent>
                    {bus.map((bu) => (
                      <SelectItem key={bu.id} value={bu.id}>{bu.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {buId && busDisponiveis.length > 0 && (
              <div className="space-y-2">
                <Label>Consolidar com outras BUs (opcional)</Label>
                <p className="text-xs text-slate-500">
                  Marque BUs adicionais para gerar uma folha consolidada (ex: nSco BH + SP)
                </p>
                <div className="space-y-1 rounded-lg border border-slate-200 p-3">
                  {busDisponiveis.map((bu) => (
                    <label key={bu.id} className="flex items-center gap-2 cursor-pointer text-sm py-1">
                      <input
                        type="checkbox"
                        checked={busAdicionais.includes(bu.id)}
                        onChange={() => toggleBuAdicional(bu.id)}
                        className="rounded border-slate-300"
                      />
                      {bu.nome}
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700">
              {busAdicionais.length > 0 ? (
                <>
                  Folha consolidada: funcionários de{' '}
                  <strong>
                    {[buId, ...busAdicionais]
                      .map((id) => bus.find((b) => b.id === id)?.nome)
                      .filter(Boolean)
                      .join(' + ')}
                  </strong>
                  {' '}serão incluídos, além dos funcionários naSala com rateio para essas BUs.
                </>
              ) : (
                <>
                  Ao criar a folha, todos os funcionários ativos da BU serão incluídos automaticamente,
                  além dos funcionários naSala com rateio para esta BU.
                </>
              )}
            </div>

            <Button
              type="submit"
              disabled={!competencia || !buId || createMutation.isPending}
              className="w-full"
            >
              {createMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Criar Folha
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
