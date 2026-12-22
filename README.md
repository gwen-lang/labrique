# La Brique

Custom brick sets from a sentence or a photo. Phase 1: French/English landing page with a waitlist.

- Next.js (App Router), Tailwind CSS v4, routes under `src/app/[lang]` (`fr` default, `en`).
- `src/proxy.ts` sends `/` to `/fr` or `/en` from the browser language.
- Copy lives in `src/app/[lang]/dictionaries/{fr,en}.json`.
- Waitlist uses Netlify Forms (`public/__forms.html` is the detection stub). Sign-ups show in Netlify under Forms → waitlist.

```
npm install
npm run dev
```


## Generator prototype (`/fr/create`, `/en/create`)

1. `src/lib/generate.ts` asks Claude (`claude-opus-5-5`, structured output) for a voxel model from a prompt and/or photo, restricted to colours that are in stock.
2. `src/lib/bricks.ts` merges voxels into real bricks, layer by layer, using only parts marked available.
3. `src/lib/buymebricks.ts` checks availability and prices against the BuyMeBricks partner API (`POST /api/v1/prices`), or falls back to catalogue estimates when no token is set.
4. `src/components/IsoBricks.tsx` renders the result as an isometric picture with a rotate button.

Environment variables (set in Netlify, never committed):
- `ANTHROPIC_API_KEY`: required for generation.
- `BUYMEBRICKS_API_TOKEN`: partner token; without it prices are estimates and every catalogue part counts as available.

`src/lib/catalog.ts` holds SAMPLE part ids; replace them with real BuyMeBricks ids from the partner portal.

## Accounts (`/fr/login`, `/fr/account`)

- Sign-in is Netlify Identity (`@netlify/identity`). It must be enabled in Netlify under Identity, with email confirmation left on. Links in its emails open the live site's home page; `AccountLink` sends them on to the sign-in page.
- `src/lib/auth.ts` answers "who is signed in" and "is this the admin" on the server. It reads the account from Identity on each request, so a role change or a deleted account counts at once.
- Creations: `src/lib/creations.ts` keeps one small record per model in Netlify Blobs (`creations`, by month), next to the large job in `generate-jobs`. `user-index` lists each customer's creations and orders. Pictures are drawn on the server (`src/lib/thumb.ts`) and kept in `thumbs`.
- Models and orders made before signing in are remembered in the browser and moved to the account at sign-in.
- Previews and the live site share the same Blobs and Identity accounts.

## Admin dashboard (`/fr/admin`)

Orders, creations, customers, Claude tokens and cost. Only for Identity users with the role `admin`, which is set in Netlify: Identity > Users > the user > Roles. Every admin page and API route checks it before reading data.
