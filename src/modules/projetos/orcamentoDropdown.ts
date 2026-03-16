/**
 * Sistema global para fechar todos os dropdowns da planilha.
 * Previne estado "preso" quando mutations causam re-renders.
 */

type Listener = () => void

const listeners = new Set<Listener>()

/** Inscreve um callback que sera chamado quando closeAllDropdowns() rodar */
export function subscribeDropdownClose(fn: Listener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Fecha TODOS os dropdowns abertos na planilha */
export function closeAllDropdowns() {
  listeners.forEach((fn) => fn())
}
