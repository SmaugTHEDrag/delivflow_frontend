export const googleLoginStorageKeys = {
  state: 'delivflow.google.state',
  nonce: 'delivflow.google.nonce',
  verifier: 'delivflow.google.verifier',
} as const

function base64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function randomUrlSafeValue(): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)))
}

export interface GoogleLoginConfiguration {
  keycloakUrl: string
  realm: string
  clientId: string
  identityProviderAlias: string
  redirectUri: string
}

export function buildGoogleAuthorizationUrl(
  config: GoogleLoginConfiguration,
  values: { state: string; nonce: string; challenge: string },
): string {
  const authorizationUrl = new URL(
    `${config.keycloakUrl.replace(/\/+$/, '')}/realms/${encodeURIComponent(config.realm)}/protocol/openid-connect/auth`,
  )

  authorizationUrl.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state: values.state,
    nonce: values.nonce,
    code_challenge: values.challenge,
    code_challenge_method: 'S256',
    kc_idp_hint: config.identityProviderAlias,
  }).toString()

  return authorizationUrl.toString()
}

async function createCodeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(verifier),
  )
  return base64Url(new Uint8Array(digest))
}

export async function beginGoogleLogin(): Promise<void> {
  const state = randomUrlSafeValue()
  const nonce = randomUrlSafeValue()
  const verifier = randomUrlSafeValue()
  const challenge = await createCodeChallenge(verifier)
  const redirectUri =
    import.meta.env.VITE_KEYCLOAK_REDIRECT_URI ||
    `${window.location.origin}/auth/google/callback`
  const authorizationUrl = buildGoogleAuthorizationUrl({
    keycloakUrl: import.meta.env.VITE_KEYCLOAK_URL || 'http://localhost:8180',
    realm: import.meta.env.VITE_KEYCLOAK_REALM || 'delivflow',
    clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID || 'delivflow-backend',
    identityProviderAlias: import.meta.env.VITE_KEYCLOAK_GOOGLE_IDP_ALIAS || 'google',
    redirectUri,
  }, { state, nonce, challenge })

  sessionStorage.setItem(googleLoginStorageKeys.state, state)
  sessionStorage.setItem(googleLoginStorageKeys.nonce, nonce)
  sessionStorage.setItem(googleLoginStorageKeys.verifier, verifier)
  window.location.assign(authorizationUrl)
}
