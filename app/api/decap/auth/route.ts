import { createHash, randomBytes } from 'node:crypto'

const cookie = '__Host-decap'
const random = () => randomBytes(32).toString('base64url')
const cookieAttrs = 'Path=/; HttpOnly; Secure; SameSite=Lax'

export async function GET(request: Request) {
  const { CMS_ORIGIN, CMS_GITHUB_CLIENT_ID, CMS_GITHUB_CLIENT_SECRET } = process.env
  const url = new URL(request.url)
  const headers = new Headers({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' })
  const fail = (message: string, status: number) => new Response(message, { status, headers })
  if (!CMS_ORIGIN || !CMS_GITHUB_CLIENT_ID || !CMS_GITHUB_CLIENT_SECRET) {
    return fail('Configure CMS_ORIGIN and GitHub OAuth credentials in Vercel, then redeploy.', 503)
  }
  if (url.origin !== CMS_ORIGIN || url.protocol !== 'https:') {
    return fail('Open /admin on the configured production domain.', 403)
  }

  const redirect_uri = CMS_ORIGIN + url.pathname
  const client_id = CMS_GITHUB_CLIENT_ID
  const params = url.searchParams
  if (params.get('provider') === 'github') {
    const state = random()
    const verifier = random()
    const query = new URLSearchParams({
      client_id, redirect_uri, state, scope: 'public_repo',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
    })
    headers.set('Set-Cookie', `${cookie}=${state}.${verifier}; Max-Age=600; ${cookieAttrs}`)
    headers.set('Location', 'https://github.com/login/oauth/authorize?' + query)
    return new Response(null, { status: 302, headers })
  }

  const session = request.headers.get('cookie')?.split(/; */).find(c => c.startsWith(cookie + '='))
  const [state, verifier] = session?.slice(cookie.length + 1).split('.') ?? []
  const code = params.get('code')
  if (!state || !verifier || state !== params.get('state') || !code) {
    return fail('Login cancelled or expired. Close this window and try again.', 400)
  }
  headers.set('Set-Cookie', `${cookie}=; Max-Age=0; ${cookieAttrs}`)
  const result = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST', headers: { Accept: 'application/json' }, cache: 'no-store',
    body: new URLSearchParams({
      client_id, client_secret: CMS_GITHUB_CLIENT_SECRET, redirect_uri, code, code_verifier: verifier,
    }),
  }).then(res => res.ok ? res.json() : null).catch(() => null)
  if (!result?.access_token) return fail('GitHub login failed. Check the OAuth app settings and retry.', 502)

  // Decap acknowledges the popup before receiving a token.
  const nonce = random()
  headers.set('Content-Type', 'text/html; charset=utf-8')
  headers.set('Content-Security-Policy', `default-src 'none'; script-src 'nonce-${nonce}'; frame-ancestors 'none'`)
  const payload = JSON.stringify({ token: result.access_token, provider: 'github' })
  const message = JSON.stringify('authorization:github:success:' + payload).replace(/</g, '\\u003c')
  return new Response(`<!doctype html><title>GitHub login</title>Completing login…
    <script nonce="${nonce}">
      const hello = 'authorizing:github'
      window.addEventListener('message', function receive(event) {
        if (event.origin !== location.origin || event.source !== opener || event.data !== hello) return
        window.removeEventListener('message', receive)
        opener.postMessage(${message}, location.origin)
        window.close()
      })
      opener.postMessage(hello, location.origin)
    </script>`, { headers })
}
