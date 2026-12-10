// Thin fetch wrapper for the Smriti API. The Vite dev server proxies /api to the server (see vite.config.js),
// and the session lives in an httpOnly cookie, so no tokens are handled in JavaScript.
export class ApiError extends Error {
  constructor(message, status, field, code) {
    super(message)
    this.status = status
    this.field = field
    this.code = code // machine-readable reason, e.g. 'reset_link_invalid'
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(`/api/v1${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError('Cannot reach the server. Please check that it is running and try again.', 0)
  }
  if (res.status === 204) return null
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data.error || 'Something went wrong. Please try again.', res.status, data.field, data.code)
  return data
}
