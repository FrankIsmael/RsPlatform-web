'use server'

import { unsubscribeWithToken, type UnsubscribeResult } from '@/lib/api/saved-searches-remote'

export async function unsubscribe(token: string): Promise<UnsubscribeResult> {
  return unsubscribeWithToken(token)
}
