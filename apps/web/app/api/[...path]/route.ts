import { NextRequest, NextResponse } from 'next/server'

/**
 * Same-origin proxy for the tenant APIs (/api/businesses, /api/reports/*, …).
 *
 * Why this exists: the Better Auth session cookie is issued on THIS origin
 * (auth runs through app/api/auth/[...path]/route.ts → backend). Browsers do
 * not send that cookie on cross-site requests to the backend origin, so the
 * client must call the tenant APIs on its own origin and let the server
 * forward them — exactly like auth. lib/api.ts therefore uses relative
 * same-origin URLs in the browser.
 *
 * Route precedence: app/api/auth/[...path] is more specific than this
 * catch-all, so /api/auth/* keeps going through the dedicated auth proxy.
 * This handler adds an `x-gashisab-proxy: tenant` response header so the
 * two paths are distinguishable.
 *
 * Backend base URL resolution mirrors lib/api.ts's server-side order:
 * NEXT_PUBLIC_API_URL, then NEXT_PUBLIC_AUTH_URL, then the local default.
 */
const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_AUTH_URL ||
  'http://localhost:3001'
).replace(/\/+$/, '')

// Hop-by-hop / framing headers that must never be forwarded verbatim.
const BLOCKED_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'content-length',
  'transfer-encoding',
  'keep-alive',
  'proxy-authorization',
  'proxy-connection',
  'te',
  'trailer',
  'upgrade',
])

// Response headers worth forwarding to the browser (JSON APIs + downloads).
const ALLOWED_RESPONSE_HEADERS = new Set([
  'content-type',
  'cache-control',
  'etag',
  'vary',
  'content-disposition',
])

export async function GET(request: NextRequest) {
  return proxyRequest(request)
}

export async function POST(request: NextRequest) {
  return proxyRequest(request)
}

export async function PUT(request: NextRequest) {
  return proxyRequest(request)
}

export async function PATCH(request: NextRequest) {
  return proxyRequest(request)
}

export async function DELETE(request: NextRequest) {
  return proxyRequest(request)
}

export async function OPTIONS(request: NextRequest) {
  return proxyRequest(request)
}

export async function HEAD(request: NextRequest) {
  return proxyRequest(request)
}

async function proxyRequest(request: NextRequest): Promise<NextResponse> {
  // Build backend URL preserving path and query
  const backendUrl = new URL(request.nextUrl.pathname + request.nextUrl.search, API_BASE)

  // Forward request headers (tenant APIs need cookie + x-business-id, so —
  // unlike the auth proxy's allow-list — everything except hop-by-hop
  // framing headers goes through).
  const backendHeaders = new Headers()
  for (const [name, value] of request.headers) {
    if (!BLOCKED_REQUEST_HEADERS.has(name.toLowerCase())) {
      backendHeaders.set(name, value)
    }
  }

  // Forward Cookie header explicitly so the backend can read the session
  // (header iteration does not surface it in every runtime).
  const cookieHeader = request.headers.get('cookie')
  if (cookieHeader) {
    backendHeaders.set('cookie', cookieHeader)
  }

  // Forward request body for non-GET/HEAD methods
  const body = ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer()

  // Make proxied request to backend
  const backendResponse = await fetch(backendUrl, {
    method: request.method,
    headers: backendHeaders,
    body,
    redirect: 'manual', // Don't follow redirects automatically
  })

  // Build response headers for client
  const responseHeaders = new Headers()
  for (const [name, value] of backendResponse.headers) {
    if (ALLOWED_RESPONSE_HEADERS.has(name.toLowerCase())) {
      responseHeaders.set(name, value)
    }
  }

  // Forward Set-Cookie headers exactly as received, one per header line.
  const setCookieArray = backendResponse.headers.getSetCookie?.()
  for (const cookie of setCookieArray ?? []) {
    responseHeaders.append('set-cookie', cookie)
  }

  // Preserve backend redirects. Never forward a 3xx without Location.
  if (backendResponse.status >= 300 && backendResponse.status < 400) {
    const location = backendResponse.headers.get('location')
    if (location) responseHeaders.set('location', location)
  }

  // Marker distinguishing this tenant proxy from the dedicated auth proxy.
  responseHeaders.set('x-gashisab-proxy', 'tenant')

  return new NextResponse(backendResponse.body, {
    status: backendResponse.status,
    statusText: backendResponse.statusText,
    headers: responseHeaders,
  })
}
