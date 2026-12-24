# Sundown

An animated personal budget tracker for Android and iOS. Vocabulary is in [`GLOSSARY.md`](GLOSSARY.md) and lasting decisions are in [`docs/adr/`](docs/adr).

The phone app and its server live in this one Expo project:

| Path             | What it holds                                                                  |
| ---------------- | ------------------------------------------------------------------------------ |
| `src/app/`       | Screens, and the server's API routes (`+api.ts` files)                         |
| `src/data/`      | The phone data layer, the only thing screens talk to                           |
| `src/server/`    | Database schema and connection. Import it only from API routes, never a screen |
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

- To use the **deployed server**, set `EXPO_PUBLIC_SERVER_URL` to its address. You don't need `DATABASE_URL`.
- To use a **development server** on your computer, set `DATABASE_URL` to a Neon connection string and leave `EXPO_PUBLIC_SERVER_URL` empty.

```bash
npm start
```

Then scan the QR code, or press `a` for Android or `i` for the iPhone simulator. The bottom of the screen names the server in use. Restart `npm start` after changing `.env.local`.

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

The server runs on Expo Hosting. Set it up once:

1. Sign in with `npx eas-cli@latest login`, then link the project with `npx eas-cli@latest init`. Commit the project ID it adds to `app.json`.
2. Store the Neon connection string for the deployed server. The command asks for the value, so it stays out of your shell history. Use `sensitive`, because Expo Hosting can't read variables marked `secret`.

   ```bash
   npx eas-cli@latest env:set production --name DATABASE_URL --visibility sensitive
   ```

For each deployment, set `DATABASE_URL` in `.env.local` to the deployed server's database and apply the migrations with `npm run db:migrate`. Then:

```bash
npm run deploy
```

It prints the server's address. The first time, put that address in `EXPO_PUBLIC_SERVER_URL`.

## Secrets

Secrets belong in `.env.local`, which git ignores, and in Expo's environment variables. Anything named `EXPO_PUBLIC_…` is built into the app where anyone can read it, so never use that prefix for a secret.
