import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchBoards,
  fetchBoardData,
  fetchMoreItems,
  fetchUsers,
  testConnection,
  updateColumnValue,
  updateItemName,
  createItem,
  type MondayBoard,
  type MondayBoardData,
  type MondayUser,
  type MondayMe,
  type MondayItem,
} from './mondayApi'

const TOKEN_KEY = 'erp-nasala-monday-token'
const SLUG_KEY = 'erp-nasala-monday-slug'

// ============================================================
// Token management
// ============================================================

export function useMondayToken() {
  const [token, setTokenState] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY))
  const [accountSlug, setAccountSlugState] = useState<string | null>(() => localStorage.getItem(SLUG_KEY))

  const setToken = useCallback((t: string, slug?: string) => {
    localStorage.setItem(TOKEN_KEY, t)
    setTokenState(t)
    if (slug) {
      localStorage.setItem(SLUG_KEY, slug)
      setAccountSlugState(slug)
    }
  }, [])

  const clearToken = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(SLUG_KEY)
    setTokenState(null)
    setAccountSlugState(null)
  }, [])

  return { token, accountSlug, setToken, clearToken }
}

// ============================================================
// Queries
// ============================================================

export function useTestConnection(token: string | null) {
  return useQuery<MondayMe>({
    queryKey: ['monday', 'me', token],
    queryFn: () => testConnection(token!),
    enabled: !!token,
    retry: false,
    staleTime: Infinity,
  })
}

export function useMondayBoards(token: string | null) {
  return useQuery<MondayBoard[]>({
    queryKey: ['monday', 'boards'],
    queryFn: () => fetchBoards(token!),
    enabled: !!token,
    staleTime: 5 * 60 * 1000, // 5 min
  })
}

export function useMondayBoard(token: string | null, boardId: string | undefined) {
  return useQuery<MondayBoardData>({
    queryKey: ['monday', 'board', boardId],
    queryFn: () => fetchBoardData(token!, boardId!),
    enabled: !!token && !!boardId,
    staleTime: 2 * 60 * 1000, // 2 min
  })
}

export function useMondayUsers(token: string | null) {
  return useQuery<MondayUser[]>({
    queryKey: ['monday', 'users'],
    queryFn: () => fetchUsers(token!),
    enabled: !!token,
    staleTime: 10 * 60 * 1000, // 10 min
  })
}

// ============================================================
// Load more items (pagination)
// ============================================================

export function useLoadMoreItems(token: string | null, boardId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (cursor: string) => fetchMoreItems(token!, cursor),
    onSuccess: (data) => {
      // Append itens ao board data existente
      queryClient.setQueryData<MondayBoardData>(
        ['monday', 'board', boardId],
        (old) => {
          if (!old) return old
          return {
            ...old,
            items: [...old.items, ...data.items],
            cursor: data.cursor,
          }
        },
      )
    },
  })
}

// ============================================================
// Mutations
// ============================================================

export function useUpdateMondayColumn(token: string | null, boardId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (params: { itemId: string; columnId: string; value: string; displayText?: string }) =>
      updateColumnValue(token!, boardId!, params.itemId, params.columnId, params.value),
    onMutate: async (params) => {
      // Optimistic update
      await queryClient.cancelQueries({ queryKey: ['monday', 'board', boardId] })
      const prev = queryClient.getQueryData<MondayBoardData>(['monday', 'board', boardId])

      queryClient.setQueryData<MondayBoardData>(
        ['monday', 'board', boardId],
        (old) => {
          if (!old) return old
          return {
            ...old,
            items: old.items.map((item) => {
              if (item.id !== params.itemId) return item
              return {
                ...item,
                column_values: item.column_values.map((cv) => {
                  if (cv.id !== params.columnId) return cv
                  return { ...cv, value: params.value, text: params.displayText ?? cv.text }
                }),
              }
            }),
          }
        },
      )

      return { prev }
    },
    onError: (_err, _vars, ctx) => {
      // Rollback
      if (ctx?.prev) {
        queryClient.setQueryData(['monday', 'board', boardId], ctx.prev)
      }
    },
    onSettled: () => {
      // Refetch para garantir sync
      queryClient.invalidateQueries({ queryKey: ['monday', 'board', boardId] })
    },
  })
}

export function useUpdateMondayItemName(token: string | null, boardId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (params: { itemId: string; name: string }) =>
      updateItemName(token!, boardId!, params.itemId, params.name),
    onMutate: async (params) => {
      await queryClient.cancelQueries({ queryKey: ['monday', 'board', boardId] })
      const prev = queryClient.getQueryData<MondayBoardData>(['monday', 'board', boardId])
      queryClient.setQueryData<MondayBoardData>(
        ['monday', 'board', boardId],
        (old) => {
          if (!old) return old
          return {
            ...old,
            items: old.items.map((item) =>
              item.id === params.itemId ? { ...item, name: params.name } : item,
            ),
          }
        },
      )
      return { prev }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['monday', 'board', boardId], ctx.prev)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['monday', 'board', boardId] })
    },
  })
}

export function useCreateMondayItem(token: string | null, boardId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (params: { groupId: string; itemName: string }) =>
      createItem(token!, boardId!, params.groupId, params.itemName),
    onSuccess: (newItem, params) => {
      // Adiciona item ao cache
      queryClient.setQueryData<MondayBoardData>(
        ['monday', 'board', boardId],
        (old) => {
          if (!old) return old
          const item: MondayItem = {
            id: newItem.id,
            name: newItem.name,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            group: { id: params.groupId, title: old.groups.find((g) => g.id === params.groupId)?.title || '' },
            column_values: [],
            subitems: [],
          }
          return { ...old, items: [...old.items, item] }
        },
      )
      // Refetch para pegar column_values completos
      queryClient.invalidateQueries({ queryKey: ['monday', 'board', boardId] })
    },
  })
}
