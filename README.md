# Mizani

Kenyan travel & experience marketplace: 15-second verified video discovery, resident/non-resident pricing, M-Pesa checkout with group split-pay and chama booking, offline Trip Wallet, and the Thursday Weekend Drop.

Full spec: [docs/SPEC.md](docs/SPEC.md) · Progress: [HANDOFF.md](HANDOFF.md)

## Layout
```
docs/        spec and decisions
supabase/    migrations (schema, booking functions, RLS), seed, edge functions
mobile/      Flutter Android app (step 3)
web/         Next.js: split/chama pay page, merchant + corporate portals, PWA scanner, admin (step 4)
```

## Run the database locally
```bash
npm i -g supabase        # or brew install supabase/tap/supabase
supabase start           # needs Docker
supabase db reset        # applies migrations + seed.sql
```

## Deploy to your Supabase project
```bash
supabase login
supabase link --project-ref <your-ref>
supabase db push
```
Then enable **pg_cron** (Database → Extensions) and run:
```sql
select cron.schedule('expire-holds', '* * * * *', $$select expire_holds()$$);
```
