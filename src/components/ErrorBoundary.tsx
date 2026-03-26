import { Component, type ReactNode, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Props {
  children: ReactNode
  fallback?: ReactNode
  onReset?: () => void
}

interface State {
  hasError: boolean
  error: Error | null
}

class ErrorBoundaryInner extends Component<Props & { resetKey: string }, State> {
  constructor(props: Props & { resetKey: string }) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo)
  }

  componentDidUpdate(prevProps: Props & { resetKey: string }) {
    // Reset automatico quando a rota muda (resetKey muda)
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null })
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null })
    this.props.onReset?.()
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback

      return (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50">
            <AlertTriangle className="h-7 w-7 text-red-500" />
          </div>
          <h3 className="text-lg font-semibold text-slate-800">Algo deu errado</h3>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            {this.state.error?.message || 'Ocorreu um erro inesperado.'}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4 gap-2"
            onClick={this.handleReset}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Tentar novamente
          </Button>
        </div>
      )
    }

    return this.props.children
  }
}

// Wrapper funcional que injeta a location como resetKey
export default function ErrorBoundary({ children, fallback, onReset }: Props) {
  const location = useLocation()
  const prevPathRef = useRef(location.pathname)

  useEffect(() => {
    prevPathRef.current = location.pathname
  }, [location.pathname])

  return (
    <ErrorBoundaryInner resetKey={location.pathname} fallback={fallback} onReset={onReset}>
      {children}
    </ErrorBoundaryInner>
  )
}
