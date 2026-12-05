# DelivFlow Frontend

React, TypeScript, Vite, Tailwind CSS, and shadcn/ui frontend application.

## Development

```sh
npm install
npm run dev
```

Set `VITE_API_BASE_URL` in a local `.env` file when configuring the API client.
Google sign-in uses the Keycloak broker. Set `VITE_KEYCLOAK_URL`,
`VITE_KEYCLOAK_REALM`, `VITE_KEYCLOAK_CLIENT_ID`,
`VITE_KEYCLOAK_GOOGLE_IDP_ALIAS`, and `VITE_KEYCLOAK_REDIRECT_URI` as shown in
`.env.example`; the callback URI must match the backend's
`KEYCLOAK_GOOGLE_LOGIN_REDIRECT_URI` and the Keycloak client's allowed redirect
URI.
See `.env.example` for the expected variable. Environment files are ignored by
Git except for the example file.

## Checks

```sh
npm run typecheck
npm run lint
npm run build
```

The initial routes are `/`, `/login`, and `/register`; unknown paths display
the not-found page.
