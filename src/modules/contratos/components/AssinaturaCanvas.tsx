import { useRef, useState } from 'react'
import SignatureCanvas from 'react-signature-canvas'
import { Button } from '@/components/ui/button'
import { Eraser, Check } from 'lucide-react'

interface AssinaturaCanvasProps {
  onSave: (blob: Blob) => void
  disabled?: boolean
}

export default function AssinaturaCanvas({ onSave, disabled }: AssinaturaCanvasProps) {
  const sigRef = useRef<SignatureCanvas | null>(null)
  const [isEmpty, setIsEmpty] = useState(true)

  const handleClear = () => {
    sigRef.current?.clear()
    setIsEmpty(true)
  }

  const handleConfirm = () => {
    if (!sigRef.current || sigRef.current.isEmpty()) return

    const canvas = sigRef.current.getCanvas()
    canvas.toBlob((blob) => {
      if (blob) onSave(blob)
    }, 'image/png')
  }

  return (
    <div className="space-y-3">
      <div className="relative rounded-lg border-2 border-dashed border-slate-300 bg-slate-50">
        {/* Placeholder text */}
        {isEmpty && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="text-sm text-slate-400">Assine aqui</span>
          </div>
        )}

        <SignatureCanvas
          ref={sigRef}
          penColor="black"
          canvasProps={{
            className: 'w-full rounded-lg',
            style: { minHeight: 200, height: 200, touchAction: 'none' },
          }}
          onBegin={() => setIsEmpty(false)}
          clearOnResize={false}
        />
      </div>

      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleClear}
          disabled={disabled || isEmpty}
        >
          <Eraser className="mr-1.5 h-4 w-4" />
          Limpar
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={handleConfirm}
          disabled={disabled || isEmpty}
        >
          <Check className="mr-1.5 h-4 w-4" />
          Confirmar Assinatura
        </Button>
      </div>
    </div>
  )
}
