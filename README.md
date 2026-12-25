# Sundown

An animated personal budget tracker for Android and iOS. Vocabulary is in [`GLOSSARY.md`](GLOSSARY.md) and lasting decisions are in [`docs/adr/`](docs/adr).

The phone app and its server live in this one Expo project:

| Path             | What it holds                                                                  |
| ---------------- | ------------------------------------------------------------------------------ |
| `src/app/`       | Screens, and the server's API routes (`+api.ts` files)                         |
| `src/ui/`        | What screens are built from: buttons, fields, messages                         |
| `src/account-…`  | Who is signed in, for screens, and the rules for passwords and codes           |
| `src/data/`      | The phone data layer, the only thing screens talk to                           |
| `api/`           | Where Vercel hands requests to the server. New API routes don't go here        |
| `src/server/`    | Database, accounts and email. Import it only from API routes, never a screen   |
| `drizzle/`       | Database migrations, applied in order                                          |
| `tests/data/`    | Tests that use the phone data layer as a screen would                          |
| `tests/server/`  | Tests that call the server API directly                                        |
| `tests/support/` | The test server: the real API routes in front of a throwaway Postgres          |

## Run the app

You need Node 22.13 or later (Node 24 needs 24.3), and Expo Go for SDK 58 on an Android phone, an Android emulator or the iPhone simulator (which needs a Mac).

```bash
npm install
```

```bash
cp .env.example .env.local
```

Fill in `.env.local`:

- To use the **deployed server**, set `EXPO_PUBLIC_SERVER_URL` to `https://sundown-six-kappa.vercel.app`. You don't need anything else.
- To use a **development server** on your computer, set `DATABASE_URL` to a Neon connection string, set `BETTER_AUTH_SECRET`, `RESEND_API_KEY` and `EMAIL_FROM` as `.env.example` describes, and leave `EXPO_PUBLIC_SERVER_URL` and `BETTER_AUTH_URL` empty.

```bash
npm start
```

Then scan the QR code, or press `a` for Android or `i` for the iPhone simulator. The bottom of the screen names the server in use. Restart `npm start` after changing `.env.local`.

To try the app without a phone or a Mac, build standalone apps on Expo. They talk to the deployed server and can be opened on [Expo's cloud simulators](https://docs.expo.dev/eas/simulators/introduction/). Builds count towards the Expo plan's monthly limit.

```bash
npx eas-cli@latest build --profile simulator --platform all
```

## Check the code

```bash
npm test
```

```bash
npm run typecheck
```

```bash
npm run lint
```

The tests need no database or account: each test file starts its own Postgres in memory, and emails are collected instead of sent. All three commands also run on every pull request.

## Change the database

Edit `src/server/schema.ts`, then create a migration and commit it:

```bash
npm run db:generate
```

The tests pick it up straight away. To apply waiting migrations to the database in `DATABASE_URL`:

```bash
npm run db:migrate
```

Migrations that already ran are skipped, so running it twice is safe.

## Accounts

[Better Auth](https://better-auth.com) runs in `src/app/api/auth/` and is set up in `src/server/auth.ts`. Its tables are in `src/server/schema.ts`; after upgrading Better Auth, check whether they need new columns.

- Wrap every API route that serves someone's data in `signedIn` from `src/server/signed-in.ts`. It refuses requests without a valid session and hands the route the user.
- An address is confirmed with the emailed code **and** the password. The code alone isn't enough, because somebody else may have signed up with that address first.
- The app stays signed in for 90 days after it was last opened.

## Deploy the server

The server runs on Vercel at `https://sundown-six-kappa.vercel.app`, in Singapore, next to the Neon project `sundown` that it reads. [`docs/adr/0002-run-the-server-on-vercel.md`](docs/adr/0002-run-the-server-on-vercel.md) says why it isn't on Expo Hosting. `vercel.json` holds the build settings, and `api/index.js` passes every request on to Expo Router. The Vercel project `sundown` holds what `.env.example` lists for production, except `EXPO_PUBLIC_SERVER_URL`. There, `BETTER_AUTH_URL` is `https://sundown-six-kappa.vercel.app`.

Once per computer, sign in to Vercel and choose the existing project `sundown`:

```bash
npx vercel@latest login
```

```bash
npx vercel@latest link
```

For each deployment, set `DATABASE_URL` in `.env.local` to the deployed server's database and apply the migrations with `npm run db:migrate`. Then:

```bash
npm run deploy
```

Pushing to GitHub doesn't deploy anything, because migrations have to run first.

To add one of those variables, store it and deploy again. The command asks for the value, so it stays out of your shell history.

```bash
npx vercel@latest env add RESEND_API_KEY production --sensitive
```

In a Claude Code cloud session, set `NODE_USE_ENV_PROXY=1` when migrating.

## Secrets

Secrets belong in `.env.local`, which git ignores, and in Vercel's environment variables. Changing `BETTER_AUTH_SECRET` signs everyone out. Anything named `EXPO_PUBLIC_…` is built into the app where anyone can read it, so never use that prefix for a secret.
