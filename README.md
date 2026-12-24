# Sundown

An animated personal budget tracker for Android and iOS. Vocabulary is in [`GLOSSARY.md`](GLOSSARY.md) and lasting decisions are in [`docs/adr/`](docs/adr).

The phone app and its server live in this one Expo project:

| Path             | What it holds                                                                  |
| ---------------- | ------------------------------------------------------------------------------ |
| `src/app/`       | Screens, and the server's API routes (`+api.ts` files)                         |
| `src/ui/`        | What screens share: controls, wording, session state, the confirmation step    |
| `src/data/`      | The phone data layer, the only thing screens talk to                           |
| `src/server/`    | Database, sign-in and email. Import it only from API routes, never a screen    |
| `api/`           | The entry point through which Vercel runs the API routes                       |
| `drizzle/`       | Database migrations, applied in order                                          |
| `tests/data/`    | Tests that use the phone data layer as a screen would                          |
| `tests/server/`  | Tests that call the server API directly                                        |
| `tests/support/` | The test server (real API routes, throwaway Postgres), and phones to use it    |

## Run the app

You need Node 22.13 or later (Node 24 needs 24.3), and Expo Go for SDK 58 on an Android phone, an Android emulator or the iPhone simulator (which needs a Mac).

```bash
npm install
```

```bash
cp .env.example .env.local
```

Fill in `.env.local`:

- To use the **deployed server**, set `EXPO_PUBLIC_SERVER_URL` to `https://sundown-budget.vercel.app`. You don't need the others.
- To use a **development server** on your computer, leave `EXPO_PUBLIC_SERVER_URL` empty and fill in the four server settings. `.env.example` says what each one is.

```bash
npm start
```

Then scan the QR code, or press `a` for Android or `i` for the iPhone simulator. Restart `npm start` after changing `.env.local`.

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

The tests need no database or account: each test file starts its own Postgres in memory. All three commands also run on every pull request.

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

## Deploy the server

The server runs on Vercel at `https://sundown-budget.vercel.app` and reads the Neon project `sundown`. Both are in Singapore. [ADR 0002](docs/adr/0002-run-the-server-on-vercel.md) says why it isn't on Expo Hosting.

Merging to `main` deploys it, after applying any waiting migrations. Every other branch that is pushed gets a preview deployment, which doesn't migrate. Only people signed in to the Vercel team can open a preview.

The Vercel project `sundown` holds these settings, for production and preview. A changed setting takes effect with the next deployment.

| Setting              | What it is                                                          |
| -------------------- | ------------------------------------------------------------------- |
| `DATABASE_URL`       | The Neon connection string                                          |
| `BETTER_AUTH_SECRET` | A long random text. Changing it signs everyone out                  |
| `RESEND_API_KEY`     | A Resend key that may send from the domain in `EMAIL_FROM`          |
| `EMAIL_FROM`         | The sender, such as `Sundown <name@example.com>`                    |

## Secrets

Secrets belong in `.env.local`, which git ignores, and in the Vercel project's environment variables. Anything named `EXPO_PUBLIC_…` is built into the app where anyone can read it, so never use that prefix for a secret.
