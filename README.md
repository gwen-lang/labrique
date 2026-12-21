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

Next phase: AI generator, 3D viewer, credits (Stripe), accounts (Supabase), kit fulfilment through the BuyMeBricks partner API.

## Generator prototype (`/fr/create`, `/en/create`)

1. `src/lib/generate.ts` asks Claude (`claude-opus-5-5`, structured output) for a voxel model from a prompt and/or photo, restricted to colours that are in stock.
2. `src/lib/bricks.ts` merges voxels into real bricks, layer by layer, using only parts marked available.
3. `src/lib/buymebricks.ts` checks availability and prices against the BuyMeBricks partner API (`POST /api/v1/prices`), or falls back to catalogue estimates when no token is set.
4. `src/components/IsoBricks.tsx` renders the result as an isometric picture with a rotate button.

Environment variables (set in Netlify, never committed):
- `ANTHROPIC_API_KEY`: required for generation.
- `BUYMEBRICKS_API_TOKEN`: partner token; without it prices are estimates and every catalogue part counts as available.

`src/lib/catalog.ts` holds SAMPLE part ids; replace them with real BuyMeBricks ids from the partner portal.
