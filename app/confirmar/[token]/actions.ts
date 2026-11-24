'use server'

import { submitRemoteConfirmation, type RemoteSubmit } from '@/lib/api/confirm-remote'

export async function submitAvailability(token: string, outcome: string, newPrice: string | null): Promise<RemoteSubmit> {
  return submitRemoteConfirmation(token, outcome, newPrice)
}
