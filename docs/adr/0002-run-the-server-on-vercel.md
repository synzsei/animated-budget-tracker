# Run the server on Vercel instead of Expo Hosting

The server's API routes stay in this Expo project but are deployed to Vercel. Expo Hosting failed every request that made more than 10 outgoing requests of its own (measured in December 2026; Expo doesn't document it). Each database query is one, and Better Auth needs at least 11 to confirm an email address. Sending all queries over one connection might have avoided the limit, but every later feature would still have had to stay under it.

## Consequences

Expo still builds the app and runs its simulators, so there are two services to look after. The server's secrets live in Vercel, and its functions run in Singapore, next to the database.
