import { Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useBusinessUnits, useAssignBU, useRemoveBU, type ConfigUser } from '../useConfiguracoes'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: ConfigUser | null
}

export default function UserBUDialog({ open, onOpenChange, user }: Props) {
  const { data: allBUs } = useBusinessUnits()
  const assignMut = useAssignBU()
  const removeMut = useRemoveBU()

  if (!user) return null

  const userBUIds = new Set(user.business_units.map((b) => b.id))
  const isBusy = assignMut.isPending || removeMut.isPending

  async function toggle(buId: string) {
    if (!user) return
    if (userBUIds.has(buId)) {
      await removeMut.mutateAsync({ userId: user.id, buId })
    } else {
      await assignMut.mutateAsync({ userId: user.id, buId })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-base">BUs de {user.nome}</DialogTitle>
        </DialogHeader>

        <div className="space-y-2 py-2">
          {allBUs?.map((bu) => {
            const isAssigned = userBUIds.has(bu.id)
            return (
              <label
                key={bu.id}
                className="flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm cursor-pointer hover:bg-slate-50 transition-colors"
              >
                <input
                  type="checkbox"
                  checked={isAssigned}
                  onChange={() => toggle(bu.id)}
                  disabled={isBusy}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                <span className="flex-1 text-slate-700">{bu.nome}</span>
                {isBusy && <Loader2 className="h-3 w-3 animate-spin text-slate-400" />}
              </label>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
}
