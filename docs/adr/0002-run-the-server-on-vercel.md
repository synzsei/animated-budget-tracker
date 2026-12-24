# Run the server on Vercel instead of Expo Hosting

The API routes run on Vercel, through the adapter in `expo-server`. The first ticket deployed them to Expo Hosting, but its free plan allows 10 ms of processor time and 10 outgoing requests per request (pricing page, December 2026). Hashing a password with Better Auth's settings took about 86 ms when we measured it, and confirming a new address makes 21 database calls. We didn't try it on Expo Hosting itself. Expo's Starter plan has room for both, but costs $19 a month. Weaker password hashing would have been the other way to stay.

## Consequences

Expo calls its Vercel adapter unofficial and doesn't test it continuously, so check the deployed server after every SDK upgrade. The routes stay ordinary Expo Router API routes, so moving back needs no rewrite.
