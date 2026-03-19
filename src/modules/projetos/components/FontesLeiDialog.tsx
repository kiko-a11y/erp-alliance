import { useState, useEffect, useMemo } from 'react'
import { Loader2, Scale } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useAuth } from '@/contexts/AuthContext'
import { formatBRL, parseBRL } from '@/lib/formatters'
import { useSaveFontesLei, useProjetosLeiDoProjeto } from '../useFontesLei'
import type { ItemOrcamentoFonteLei } from '@/types'

function maskBRL(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  const num = parseInt(digits, 10) / 100
  return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  itemId: string
  projetoId: string
  itemTotal: number // centavos — valor realizado total do item
  fontesAtuais?: ItemOrcamentoFonteLei[]
}

interface FonteForm {
  projeto_lei_id: string
  nome: string
  modalidade: string
  valor_captado: number
  valor: string // BRL masked
}

export default function FontesLeiDialog({
  open,
  onOpenChange,
  itemId,
  projetoId,
  itemTotal,
  fontesAtuais,
}: Props) {
  const { user } = useAuth()
  const saveMut = useSaveFontesLei()
  const { data: leisDoProjeto } = useProjetosLeiDoProjeto(projetoId)

  const [fontes, setFontes] = useState<FonteForm[]>([])

  // Inicializar form quando dialog abre
  useEffect(() => {
    if (!open || !leisDoProjeto) return

    const forms: FonteForm[] = leisDoProjeto.map((lei) => {
      const existente = fontesAtuais?.find((f) => f.projeto_lei_id === lei.id)
      return {
        projeto_lei_id: lei.id,
        nome: lei.nome,
        modalidade: lei.modalidade,
        valor_captado: lei.valor_captado,
        valor: existente && existente.valor > 0 ? maskBRL(String(existente.valor)) : '',
      }
    })
    setFontes(forms)
  }, [open, leisDoProjeto, fontesAtuais])

  const totalLei = useMemo(
    () => fontes.reduce((s, f) => s + parseBRL(f.valor), 0),
    [fontes]
  )

  const nasalaProprio = Math.max(0, itemTotal - totalLei)

  const handleSave = async () => {
    if (!user) return
    try {
      await saveMut.mutateAsync({
        itemId,
        fontes: fontes
          .filter((f) => parseBRL(f.valor) > 0)
          .map((f) => ({
            projeto_lei_id: f.projeto_lei_id,
            valor: parseBRL(f.valor),
          })),
        userId: user.id,
      })
      onOpenChange(false)
    } catch (err: any) {
      alert(`Erro ao salvar fontes: ${err?.message || 'Erro desconhecido'}`)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Scale className="h-4 w-4" />
            Fontes de Lei por Item
          </DialogTitle>
        </DialogHeader>

        {!leisDoProjeto || leisDoProjeto.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            Nenhum projeto de lei vinculado a este projeto.
            Vincule projetos de lei em Cadastros → Lei de Incentivo.
          </p>
        ) : (
          <div className="space-y-3">
            {fontes.map((fonte, idx) => (
              <div
                key={fonte.projeto_lei_id}
                className="flex items-center gap-3 rounded-lg border p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{fonte.nome}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Badge variant="outline" className="text-[10px]">
                      {fonte.modalidade}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      Captado: {formatBRL(fonte.valor_captado)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0 w-36">
                  <span className="text-xs text-muted-foreground">R$</span>
                  <input
                    value={fonte.valor}
                    onChange={(e) => {
                      const newFontes = [...fontes]
                      newFontes[idx] = { ...newFontes[idx], valor: maskBRL(e.target.value) }
                      setFontes(newFontes)
                    }}
                    placeholder="0,00"
                    className="w-full rounded-md border px-2 py-1.5 text-sm text-right font-mono"
                  />
                </div>
              </div>
            ))}

            {/* Resumo */}
            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 p-3 space-y-1.5">
              <div className="flex justify-between text-sm">
                <span>Total Lei de Incentivo</span>
                <span className="font-mono font-medium">{formatBRL(totalLei)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>naSala (proprio)</span>
                <span className="font-mono font-medium">{formatBRL(nasalaProprio)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold border-t pt-1.5">
                <span>Total do Item</span>
                <span className="font-mono">{formatBRL(itemTotal)}</span>
              </div>
              {totalLei > itemTotal && (
                <p className="text-xs text-amber-600 mt-1">
                  ⚠ Total de leis excede o valor do item
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button size="sm" onClick={handleSave} disabled={saveMut.isPending}>
                {saveMut.isPending && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
                Salvar
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
