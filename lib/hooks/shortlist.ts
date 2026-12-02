'use client'

import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { useQueries } from '@tanstack/react-query'
import { getAsset } from '../api/inventory.api.ts'
import { track } from '../analytics.ts'
import { createShortlistStore, resolveShare, type AddResult, type Shortlist, type SharedShortlist } from '../shortlist/shortlist.ts'
import { assetKeys } from '../query-keys.ts'

const CHANGE_EVENT = 'rsp-shortlist-change'
const SERVER_SNAPSHOT = ''

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange)
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}

// El snapshot es el texto guardado: así useSyncExternalStore compara por valor y no entra en bucle.
const snapshotOf = (key: string) => () => window.localStorage.getItem(key) ?? ''

export function useShortlist(userId: string | null) {
  const key = `rsp:shortlist:${userId ?? ''}`
  const raw = useSyncExternalStore(subscribe, snapshotOf(key), () => SERVER_SNAPSHOT)
  const store = useMemo(() => (userId ? createShortlistStore(window.localStorage, userId) : null), [userId])
  // `raw` entra como dependencia a propósito: cambia cuando cambia la lista guardada.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const list: Shortlist = useMemo(() => store?.get() ?? { assetIds: [], shareToken: null }, [store, raw])
  const notify = () => window.dispatchEvent(new Event(CHANGE_EVENT))

  const add = useCallback(
    (assetId: string): AddResult | null => {
      const result = store?.add(assetId) ?? null
      if (result?.ok) track('match_saved', { assetId })
      notify()
      return result
    },
    [store],
  )
  const remove = useCallback((assetId: string) => { store?.remove(assetId); notify() }, [store])
  const share = useCallback(() => { const token = store?.share() ?? null; notify(); return token }, [store])
  const revoke = useCallback(() => { store?.revoke(); notify() }, [store])
  return { list, add, remove, share, revoke }
}

// Liga compartida: sólo lectura. null = no existe o fue revocada.
export function useSharedShortlist(token: string): SharedShortlist | null {
  const key = `rsp:shortlist-share:${token}`
  const raw = useSyncExternalStore(subscribe, snapshotOf(key), () => SERVER_SNAPSHOT)
  return useMemo(() => (raw ? resolveShare(window.localStorage, token) : null), [token, raw])
}

export function useShortlistAssets(assetIds: string[]) {
  const results = useQueries({
    queries: assetIds.map((id) => ({ queryKey: assetKeys.detail(id), queryFn: () => getAsset(id) })),
  })
  return {
    isLoading: results.some((r) => r.isLoading),
    isError: results.some((r) => r.isError),
    assets: results.flatMap((r) => (r.data ? [r.data] : [])),
  }
}
