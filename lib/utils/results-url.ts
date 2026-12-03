const STORAGE_KEY = 'lastResultsUrl'
const RESULTS_PATH = '/buscar'

function isResultsUrl(value: string | null): value is string {
  return value !== null && (value === RESULTS_PATH || value.startsWith(`${RESULTS_PATH}?`))
}

export function saveResultsUrl(url: string): void {
  if (!isResultsUrl(url)) return
  try {
    window.sessionStorage.setItem(STORAGE_KEY, url)
  } catch {
    return
  }
}

export function readResultsUrl(): string {
  try {
    const stored = window.sessionStorage.getItem(STORAGE_KEY)
    return isResultsUrl(stored) ? stored : RESULTS_PATH
  } catch {
    return RESULTS_PATH
  }
}
