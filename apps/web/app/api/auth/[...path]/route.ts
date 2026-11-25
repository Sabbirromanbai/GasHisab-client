import { NextRequest, NextResponse } from 'next/server'

// Backend auth URL from env (e.g., http://localhost:3001 or https://api.gashisab.com)
const AUTH_API_URL = process.env.NEXT_PUBLIC_AUTH_URL!

// Allow-listed safe headers to forward to backend.
// Origin/Referer are required so the backend's Better Auth CSRF + origin
// checks can validate requests that carry a session cookie.
const ALLOWED_REQUEST_HEADERS = new Set([
  'content-type',
  'accept',
  'authorization',
  'origin',
  'referer',
  'sec-fetch-site',
  'sec-fetch-mode',
  'sec-fetch-dest',
])

// Allow-listed safe response headers to forward to client
const ALLOWED_RESPONSE_HEADERS = new Set([
  'content-type',
  'cache-control',
  'etag',
  'vary',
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
  const backendUrl = new URL(request.nextUrl.pathname + request.nextUrl.search, AUTH_API_URL)

  // Prepare headers to forward to backend
  const backendHeaders = new Headers()

  // Forward allowed headers only (security: discard custom x-*, cookie handled separately)
  for (const [name, value] of request.headers) {
    const lower = name.toLowerCase()
    if (ALLOWED_REQUEST_HEADERS.has(lower)) {
      backendHeaders.set(name, value)
    }
  }

  // Forward Cookie header so backend can read session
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

  // Forward allowed response headers
  for (const [name, value] of backendResponse.headers) {
    const lower = name.toLowerCase()
    if (ALLOWED_RESPONSE_HEADERS.has(lower)) {
      responseHeaders.set(name, value)
    }
  }

  // CRITICAL: Forward Set-Cookie headers exactly as received.
  // Append each cookie separately — joining them into one comma-separated
  // value is not spec compliant and can corrupt cookies containing dates.
  const setCookieArray = backendResponse.headers.getSetCookie?.()
  for (const cookie of setCookieArray ?? []) {
    responseHeaders.append('set-cookie', cookie)
  }

  // Preserve backend redirects (Better Auth normally returns 200 JSON, but
  // some auth flows respond with 3xx). Never forward a 3xx without Location.
  if (backendResponse.status >= 300 && backendResponse.status < 400) {
    const location = backendResponse.headers.get('location')
    if (location) responseHeaders.set('location', location)
  }

  // Return response with body, status, and headers (including Set-Cookie)
  return new NextResponse(backendResponse.body, {
    status: backendResponse.status,
    statusText: backendResponse.statusText,
    headers: responseHeaders,
  })
}