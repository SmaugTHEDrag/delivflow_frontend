import { describe, expect, it } from 'vitest'
import { buildGoogleAuthorizationUrl } from './googleLogin'

describe('buildGoogleAuthorizationUrl', () => {
  it('starts a Google-brokered Keycloak authorization-code flow with PKCE', () => {
    const url = new URL(buildGoogleAuthorizationUrl({
      keycloakUrl: 'https://identity.example.test/',
      realm: 'delivflow',
      clientId: 'delivflow-backend',
      identityProviderAlias: 'google',
      redirectUri: 'https://app.example.test/auth/google/callback',
    }, {
      state: 'state-value',
      nonce: 'nonce-value',
      challenge: 'pkce-challenge',
    }))

    expect(url.origin).toBe('https://identity.example.test')
    expect(url.pathname).toBe('/realms/delivflow/protocol/openid-connect/auth')
    expect(url.searchParams.get('client_id')).toBe('delivflow-backend')
    expect(url.searchParams.get('redirect_uri')).toBe(
      'https://app.example.test/auth/google/callback',
    )
    expect(url.searchParams.get('response_type')).toBe('code')
    expect(url.searchParams.get('scope')).toBe('openid email profile')
    expect(url.searchParams.get('kc_idp_hint')).toBe('google')
    expect(url.searchParams.get('state')).toBe('state-value')
    expect(url.searchParams.get('nonce')).toBe('nonce-value')
    expect(url.searchParams.get('code_challenge')).toBe('pkce-challenge')
    expect(url.searchParams.get('code_challenge_method')).toBe('S256')
  })
})
