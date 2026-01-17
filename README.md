# SVGM Physics Department Hub

A full-stack portal for the SVGM Physics Department with secure admin updates.

## Stack
- Next.js (frontend)
- Supabase Auth, Database, Storage (backend)

## Setup (free tier)
1. Create a Supabase project.
2. Enable Email auth.
3. Create a single admin user in Supabase Auth.
4. Create a `docs` Storage bucket (public).
5. Create a `items` table using the SQL below.
6. Copy `.env.example` to `.env.local` and fill in Supabase keys and admin email.

## Local dev
```
npm install
npm run dev
```

## Database SQL
Run in Supabase SQL editor (replace `ADMIN_EMAIL`):

```
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  section text not null,
  title text not null,
  description text not null,
  date date not null,
  tag text,
  link text,
  fileName text,
  created_at timestamptz default now()
);

alter table public.items enable row level security;

create policy "public read" on public.items
  for select using (true);

create policy "admin write" on public.items
  for all using (auth.email() = 'ADMIN_EMAIL')
  with check (auth.email() = 'ADMIN_EMAIL');
```

## Storage policies (docs bucket)
```
create policy "docs read" on storage.objects
  for select using (bucket_id = 'docs');

create policy "docs write" on storage.objects
  for insert with check (
    bucket_id = 'docs' and auth.email() = 'ADMIN_EMAIL'
  );
```

## Hosting (free)
- Vercel: connect repo, add env vars, deploy

## Legacy files
The previous static files are stored in `legacy/`.
