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
