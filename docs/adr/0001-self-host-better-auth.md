# Self-host Better Auth instead of using Neon's managed version

We run Better Auth ourselves in Expo Router API routes and store its tables in our Neon database. Neon offers a managed Better Auth that would save us running and upgrading it, but as of November 2026 its supported frameworks are web-only: Expo is not listed, and apps with a separate frontend and backend are not yet supported. Self-hosting also lets us use Better Auth's official Expo plugin.

## Consequences

We own the auth schema migrations, the secret, the OAuth credentials and all auth email.
