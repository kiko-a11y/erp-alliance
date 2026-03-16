import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Patch para evitar erros de DOM causados por extensões do navegador
// (tradutores, Grammarly, etc.) que modificam o DOM fora do React
const origRemoveChild = Node.prototype.removeChild
Node.prototype.removeChild = function <T extends Node>(child: T): T {
  if (child.parentNode !== this) {
    return child
  }
  return origRemoveChild.call(this, child) as T
}

const origInsertBefore = Node.prototype.insertBefore
Node.prototype.insertBefore = function <T extends Node>(newNode: T, ref: Node | null): T {
  if (ref && ref.parentNode !== this) {
    return newNode
  }
  return origInsertBefore.call(this, newNode, ref) as T
}

createRoot(document.getElementById('root')!).render(<App />)
