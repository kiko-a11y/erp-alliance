/**
 * Cliente GraphQL para a API do Monday.com
 *
 * Endpoint: https://api.monday.com/v2
 * Auth: Header `Authorization: TOKEN`
 */

const MONDAY_API = 'https://api.monday.com/v2'

// ============================================================
// Tipos
// ============================================================

export interface MondayBoard {
  id: string
  name: string
  description: string | null
  board_kind: string
  state: string
  workspace: { id: string; name: string } | null
}

export interface MondayGroup {
  id: string
  title: string
  color: string
}

export interface MondayColumn {
  id: string
  title: string
  type: string
  settings_str: string
}

export interface MondayColumnValue {
  id: string
  type: string
  text: string | null
  value: string | null
}

export interface MondaySubitem {
  id: string
  name: string
  column_values: MondayColumnValue[]
}

export interface MondayItem {
  id: string
  name: string
  created_at: string
  updated_at: string
  group: { id: string; title: string }
  column_values: MondayColumnValue[]
  subitems: MondaySubitem[]
}

export interface MondayBoardData {
  id: string
  name: string
  groups: MondayGroup[]
  columns: MondayColumn[]
  items: MondayItem[]
  cursor: string | null
}

export interface MondayUser {
  id: string
  name: string
  email: string
  photo_thumb: string | null
}

export interface MondayMe {
  name: string
  email: string
  account?: { slug: string }
}

// ============================================================
// Cliente GraphQL base
// ============================================================

async function mondayGql<T>(
  token: string,
  query: string,
  variables?: Record<string, unknown>,
  retries = 2,
): Promise<T> {
  const res = await fetch(MONDAY_API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: token,
    },
    body: JSON.stringify({ query, variables }),
  })

  // Rate limit — retry com backoff
  if (res.status === 429 && retries > 0) {
    const wait = (3 - retries) * 2000 + 1000
    await new Promise((r) => setTimeout(r, wait))
    return mondayGql<T>(token, query, variables, retries - 1)
  }

  if (res.status === 401 || res.status === 403) {
    throw new Error('TOKEN_INVALID')
  }

  if (!res.ok) {
    throw new Error(`Monday API error: ${res.status} ${res.statusText}`)
  }

  const json = await res.json()

  if (json.errors?.length) {
    throw new Error(json.errors[0].message || 'Monday GraphQL error')
  }

  return json.data as T
}

// ============================================================
// Queries
// ============================================================

/** Testa conexão e retorna info do usuário */
export async function testConnection(token: string): Promise<MondayMe> {
  const data = await mondayGql<{ me: MondayMe }>(
    token,
    `query { me { name email account { slug } } }`,
  )
  return data.me
}

/** Lista todos os boards de todos os workspaces */
export async function fetchBoards(token: string): Promise<MondayBoard[]> {
  // Primeiro busca todos os workspaces
  const wsData = await mondayGql<{ workspaces: Array<{ id: string; name: string }> }>(
    token,
    `query { workspaces { id name } }`,
  )

  const boardQuery = `query($wsIds: [ID!]) {
    boards(limit: 200, order_by: created_at, workspace_ids: $wsIds) {
      id
      name
      description
      board_kind
      state
      workspace { id name }
    }
  }`

  // Busca boards de todos os workspaces em batches de 3 para evitar rate limit
  const allWsIds: (string | null)[] = [null, ...wsData.workspaces.map((ws) => ws.id)]
  const results: { boards: MondayBoard[] }[] = []
  const BATCH_SIZE = 3

  for (let i = 0; i < allWsIds.length; i += BATCH_SIZE) {
    const batch = allWsIds.slice(i, i + BATCH_SIZE)
    const batchResults = await Promise.all(
      batch.map((wsId) =>
        mondayGql<{ boards: MondayBoard[] }>(token, boardQuery, {
          wsIds: wsId ? [wsId] : null,
        }),
      ),
    )
    results.push(...batchResults)
  }

  // Deduplica por id
  const seen = new Set<string>()
  const allBoards: MondayBoard[] = []
  for (const result of results) {
    for (const b of result.boards) {
      if (!seen.has(b.id)) {
        allBoards.push(b)
        seen.add(b.id)
      }
    }
  }

  // Filtra boards ativos
  return allBoards.filter((b) => b.state === 'active')
}

/** Busca dados completos de um board (grupos, colunas, itens) */
export async function fetchBoardData(
  token: string,
  boardId: string,
): Promise<MondayBoardData> {
  const data = await mondayGql<{ boards: Array<{
    id: string
    name: string
    groups: MondayGroup[]
    columns: MondayColumn[]
    items_page: { cursor: string | null; items: MondayItem[] }
  }> }>(
    token,
    `query($ids: [ID!]!) {
      boards(ids: $ids) {
        id
        name
        groups { id title color }
        columns { id title type settings_str }
        items_page(limit: 200) {
          cursor
          items {
            id
            name
            created_at
            updated_at
            group { id title }
            column_values { id type text value }
            subitems {
              id
              name
              column_values { id type text value }
            }
          }
        }
      }
    }`,
    { ids: [boardId] },
  )

  const board = data.boards[0]
  if (!board) throw new Error('Board não encontrado')

  return {
    id: board.id,
    name: board.name,
    groups: board.groups,
    columns: board.columns,
    items: board.items_page.items,
    cursor: board.items_page.cursor,
  }
}

/** Busca mais itens (paginação por cursor) */
export async function fetchMoreItems(
  token: string,
  cursor: string,
): Promise<{ items: MondayItem[]; cursor: string | null }> {
  const data = await mondayGql<{
    next_items_page: { cursor: string | null; items: MondayItem[] }
  }>(
    token,
    `query($cursor: String!) {
      next_items_page(cursor: $cursor, limit: 200) {
        cursor
        items {
          id
          name
          created_at
          updated_at
          group { id title }
          column_values { id type text value }
          subitems {
            id
            name
            column_values { id type text value }
          }
        }
      }
    }`,
    { cursor },
  )

  return {
    items: data.next_items_page.items,
    cursor: data.next_items_page.cursor,
  }
}

/** Lista usuários do workspace */
export async function fetchUsers(token: string): Promise<MondayUser[]> {
  const data = await mondayGql<{ users: MondayUser[] }>(
    token,
    `query {
      users(limit: 200) {
        id
        name
        email
        photo_thumb
      }
    }`,
  )
  return data.users
}

// ============================================================
// Mutations
// ============================================================

/** Atualiza o valor de uma coluna de um item */
export async function updateColumnValue(
  token: string,
  boardId: string,
  itemId: string,
  columnId: string,
  value: string,
): Promise<void> {
  await mondayGql(
    token,
    `mutation($boardId: ID!, $itemId: ID!, $columnId: String!, $value: JSON!) {
      change_simple_column_value(board_id: $boardId, item_id: $itemId, column_id: $columnId, value: $value) {
        id
      }
    }`,
    { boardId, itemId, columnId, value },
  )
}

/** Atualiza o nome de um item */
export async function updateItemName(
  token: string,
  boardId: string,
  itemId: string,
  name: string,
): Promise<void> {
  await mondayGql(
    token,
    `mutation($boardId: ID!, $itemId: ID!, $columnId: String!, $value: String!) {
      change_simple_column_value(board_id: $boardId, item_id: $itemId, column_id: $columnId, value: $value) {
        id
      }
    }`,
    { boardId, itemId, columnId: 'name', value: name },
  )
}

/** Cria um novo item em um grupo */
export async function createItem(
  token: string,
  boardId: string,
  groupId: string,
  itemName: string,
): Promise<{ id: string; name: string }> {
  const data = await mondayGql<{
    create_item: { id: string; name: string }
  }>(
    token,
    `mutation($boardId: ID!, $groupId: String!, $itemName: String!) {
      create_item(board_id: $boardId, group_id: $groupId, item_name: $itemName) {
        id
        name
      }
    }`,
    { boardId, groupId, itemName },
  )
  return data.create_item
}

// ============================================================
// Helpers para parsear column values
// ============================================================

export interface StatusOption {
  index: number
  label: string
  color: string
}

/** Parseia as opções de status de uma coluna tipo status */
export function parseStatusSettings(settingsStr: string): StatusOption[] {
  try {
    const settings = JSON.parse(settingsStr)
    const labels: Record<string, string> = settings.labels || {}
    const colors: Record<string, { color: string; border: string; var_name: string }> =
      settings.labels_colors || {}

    return Object.entries(labels)
      .filter(([, label]) => label && label.trim() !== '')
      .map(([idx, label]) => ({
        index: Number(idx),
        label: label as string,
        color: colors[idx]?.color || '#c4c4c4',
      }))
  } catch {
    return []
  }
}

/** Parseia o valor de uma coluna de status */
export function parseStatusValue(valueStr: string | null): { index: number; label?: string } | null {
  if (!valueStr) return null
  try {
    const val = JSON.parse(valueStr)
    return { index: val.index, label: val.label?.text || val.label }
  } catch {
    return null
  }
}

/** Parseia valor de person para array de IDs */
export function parsePersonValue(valueStr: string | null): string[] {
  if (!valueStr) return []
  try {
    const val = JSON.parse(valueStr)
    if (val.personsAndTeams) {
      return val.personsAndTeams
        .filter((p: { kind: string }) => p.kind === 'person')
        .map((p: { id: number }) => String(p.id))
    }
    return []
  } catch {
    return []
  }
}

/** Parseia valor de date */
export function parseDateValue(valueStr: string | null): string | null {
  if (!valueStr) return null
  try {
    const val = JSON.parse(valueStr)
    return val.date || null
  } catch {
    return null
  }
}

/** Parseia timeline (from/to) */
export function parseTimelineValue(valueStr: string | null): { from: string; to: string } | null {
  if (!valueStr) return null
  try {
    const val = JSON.parse(valueStr)
    if (val.from && val.to) return { from: val.from, to: val.to }
    return null
  } catch {
    return null
  }
}
