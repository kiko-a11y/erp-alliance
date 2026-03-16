// Client HTTP da API publica da Sympla
// Docs: https://developers.sympla.com.br/api-doc/

const BASE_URL = 'https://api.sympla.com.br/public/v1.5.1'

// ============================================================
// Tipos de resposta da API Sympla
// ============================================================

export interface SymplaApiEvent {
  id: string // hex string like "s1aac7"
  reference_id: number
  name: string
  title?: string
  start_date: string
  end_date: string
  detail: string
  address: { name: string; city: string; state: string } | null
  location?: { name: string; city: string; state: string } | null
  url: string
  image: string
  published: number
  status: string
}

export interface SymplaApiParticipant {
  id: string
  event_id: string
  order_id: string
  order_status: string // 'APPROVED', etc.
  order_date: string
  order_updated_date: string
  order_approved_date: string
  ticket_number: string
  ticket_num_qr_code: string
  ticket_name: string
  ticket_sale_price: number // 36 (reais, não centavos)
  checkin: { check_in: boolean; check_in_date: string | null }
  custom_form?: Array<{ id: number; name: string; value: string }>
}

export interface SymplaApiOrder {
  id: string
  event_id: string
  order_date: string
  order_status: string
  buyer_first_name: string
  buyer_last_name: string
  buyer_email: string
  order_total_sale_price: number
  invoice_info?: {
    doc_type?: string
    client_name?: string
  }
}

interface SymplaPaginatedResponse<T> {
  data: T[]
  pagination: {
    has_next: boolean
    has_prev: boolean
    quantity: number
    offset: number
    page: number
    page_size: number
    total_page: number
  }
  sort: { field_sort: string; sort: string }
}

// ============================================================
// Fetch genérico
// ============================================================

async function symplaFetch<T>(sToken: string, path: string): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { s_token: sToken },
  })
  if (!res.ok) {
    if (res.status === 401) throw new Error('Token Sympla invalido ou expirado')
    if (res.status === 404) throw new Error('Recurso nao encontrado na Sympla')
    throw new Error(`Sympla API erro: ${res.status}`)
  }
  return res.json()
}

// ============================================================
// Buscar todos os eventos (paginado automaticamente)
// ============================================================

export async function fetchSymplaEvents(sToken: string): Promise<SymplaApiEvent[]> {
  const allEvents: SymplaApiEvent[] = []
  let page = 1
  let hasNext = true

  while (hasNext) {
    const res = await symplaFetch<SymplaPaginatedResponse<SymplaApiEvent>>(
      sToken,
      `/events?page=${page}&page_size=200`
    )
    allEvents.push(...res.data)
    hasNext = res.pagination.has_next
    page++
  }

  return allEvents
}

// ============================================================
// Buscar todos os participantes de um evento (paginado)
// ============================================================

export async function fetchSymplaParticipants(
  sToken: string,
  eventId: string | number,
  onProgress?: (fetched: number, total: number) => void
): Promise<SymplaApiParticipant[]> {
  const allParticipants: SymplaApiParticipant[] = []
  let page = 1
  let hasNext = true
  let totalRecords = 0

  while (hasNext) {
    const res = await symplaFetch<SymplaPaginatedResponse<SymplaApiParticipant> & { pagination: { total_records?: number } }>(
      sToken,
      `/events/${eventId}/participants?page=${page}&page_size=200`
    )
    allParticipants.push(...res.data)
    hasNext = res.pagination.has_next
    if (res.pagination.total_records) {
      totalRecords = res.pagination.total_records
    }
    onProgress?.(allParticipants.length, totalRecords || allParticipants.length)
    page++
  }

  return allParticipants
}

// ============================================================
// Buscar todas as orders de um evento (para nome/email do comprador)
// ============================================================

export async function fetchSymplaOrders(
  sToken: string,
  eventId: string | number
): Promise<SymplaApiOrder[]> {
  const allOrders: SymplaApiOrder[] = []
  let page = 1
  let hasNext = true

  while (hasNext) {
    const res = await symplaFetch<SymplaPaginatedResponse<SymplaApiOrder>>(
      sToken,
      `/events/${eventId}/orders?page=${page}&page_size=200`
    )
    allOrders.push(...res.data)
    hasNext = res.pagination.has_next
    page++
  }

  return allOrders
}

// ============================================================
// Extração de campos customizados
// ============================================================

export function extractCustomField(
  participant: SymplaApiParticipant,
  fieldName: string
): string | undefined {
  const lower = fieldName.toLowerCase()
  const field = participant.custom_form?.find(
    (f) => f.name.toLowerCase().includes(lower)
  )
  return field?.value || undefined
}

export function normalizeCPF(value: string): string | null {
  const digits = value.replace(/\D/g, '')
  return digits.length === 11 ? digits : null
}

export function normalizeSexo(value: string): 'M' | 'F' | 'NI' {
  const lower = value.toLowerCase().trim()
  if (lower === 'masculino' || lower === 'm' || lower === 'male') return 'M'
  if (lower === 'feminino' || lower === 'f' || lower === 'female') return 'F'
  return 'NI'
}

export function parseTicketPrice(price: string | number): number {
  // Sympla retorna preço como número (36) ou string ("50.00")
  const parsed = typeof price === 'number' ? price : parseFloat(price || '0')
  return Math.round(parsed * 100) // converte para centavos
}
