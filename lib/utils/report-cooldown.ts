export const REPORT_COOLDOWN_MS = 10 * 60 * 1000

type ReportStorage = Pick<Storage, 'getItem' | 'setItem'>

const storageKey = (assetId: string) => `reporte-enviado:${assetId}`

export function isReportCoolingDown(lastSentAt: number | null, now: number, cooldownMs: number = REPORT_COOLDOWN_MS): boolean {
  return lastSentAt !== null && now >= lastSentAt && now - lastSentAt < cooldownMs
}

export function readLastReportAt(storage: ReportStorage, assetId: string): number | null {
  const raw = storage.getItem(storageKey(assetId))
  const value = raw === null ? NaN : Number(raw)
  return Number.isFinite(value) ? value : null
}

export function markReportSent(storage: ReportStorage, assetId: string, now: number): void {
  storage.setItem(storageKey(assetId), String(now))
}
