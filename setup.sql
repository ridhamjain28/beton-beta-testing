-- ============================================================================
-- BETON — Supabase schema, Row Level Security, and seed settings.
--
-- HOW TO APPLY: paste this whole file into the Supabase Dashboard →
-- SQL Editor → New query → Run. It is written to be safely re-runnable.
--
-- SECURITY MODEL (read before editing any policy):
--   * The site ships a public anon key in `src/supabase-client.js`. Everyone
--     can read that key. RLS is therefore the ONLY thing protecting data.
--   * Public visitors (anon): may READ products and visible documents, and may
--     INSERT an enquiry. They may NOT update, delete, or read enquiries.
--   * The admin (an authenticated Supabase Auth user) may write everything.
--   * Never add a policy with `FOR ALL USING (true)` — that is an open write
--     path for anyone holding the public key.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Enquiries
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inquiries (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  name text NOT NULL,
  email text NOT NULL,
  subject text,
  message text NOT NULL,
  type text DEFAULT 'contact'
);

ALTER TABLE inquiries ENABLE ROW LEVEL SECURITY;

-- Anyone may submit an enquiry from the public site.
DROP POLICY IF EXISTS "Allow public insert" ON inquiries;
CREATE POLICY "Allow public insert" ON inquiries
  FOR INSERT TO anon, authenticated WITH CHECK (true);

-- Only a signed-in admin may read, change, or remove enquiries.
DROP POLICY IF EXISTS "Allow admin read" ON inquiries;
CREATE POLICY "Allow admin read" ON inquiries
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Allow admin update inquiries" ON inquiries;
CREATE POLICY "Allow admin update inquiries" ON inquiries
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow admin delete inquiries" ON inquiries;
CREATE POLICY "Allow admin delete inquiries" ON inquiries
  FOR DELETE TO authenticated USING (true);

-- ---------------------------------------------------------------------------
-- Products
--
-- NOTE: placeholder seed rows were removed from this file. Products are real
-- catalogue data and must be entered through the admin interface, never
-- fabricated in a migration.
-- ---------------------------------------------------------------------------
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

-- The public site reads the catalogue.
DROP POLICY IF EXISTS "Allow public read products" ON products;
CREATE POLICY "Allow public read products" ON products
  FOR SELECT TO anon, authenticated USING (true);

-- Only a signed-in admin may change the catalogue.
DROP POLICY IF EXISTS "Allow admin write products" ON products;
CREATE POLICY "Allow admin write products" ON products
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Allow admin update products" ON products;
CREATE POLICY "Allow admin update products" ON products
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow admin delete products" ON products
CREATE POLICY "Allow admin delete products" ON products
  FOR DELETE TO authenticated USING (true);

-- ---------------------------------------------------------------------------
-- Projects
-- ---------------------------------------------------------------------------
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read projects" ON projects;
CREATE POLICY "Allow public read projects" ON projects
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Allow admin write projects" ON projects;
CREATE POLICY "Allow admin write projects" ON projects
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Allow admin update projects" ON projects;
CREATE POLICY "Allow admin update projects" ON projects
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow admin delete projects" ON projects;
CREATE POLICY "Allow admin delete projects" ON projects
  FOR DELETE TO authenticated USING (true);

-- ---------------------------------------------------------------------------
-- Documents (catalogues, brand books, and the price list)
--
-- `is_visible = false` means the document is drafted/hidden: the public site
-- must not list it, and the public API must not return it. This is also the
-- switch that keeps the price list offline until the owner enables it.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS documents (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  title text NOT NULL,
  file_url text NOT NULL,
  category text DEFAULT 'Catalogue',
  pages_count integer DEFAULT 0,
  is_visible boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE documents ENABLE ROW LEVEL SECURITY;

-- Retire the historical open-write policy if it exists in this project.
DROP POLICY IF EXISTS "Allow public all documents" ON documents;
DROP POLICY IF EXISTS "Allow public select documents" ON documents;
DROP POLICY IF EXISTS "Allow admin manage documents" ON documents;

-- Public visitors may read published documents only.
DROP POLICY IF EXISTS "Allow public read visible documents" ON documents;
CREATE POLICY "Allow public read visible documents" ON documents
  FOR SELECT TO anon, authenticated USING (is_visible = true);

-- The admin sees and manages everything, including drafts.
DROP POLICY IF EXISTS "Allow admin read all documents" ON documents;
CREATE POLICY "Allow admin read all documents" ON documents
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Allow admin write documents" ON documents;
CREATE POLICY "Allow admin write documents" ON documents
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Allow admin update documents" ON documents;
CREATE POLICY "Allow admin update documents" ON documents
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow admin delete documents" ON documents;
CREATE POLICY "Allow admin delete documents" ON documents
  FOR DELETE TO authenticated USING (true);

-- ---------------------------------------------------------------------------
-- Site settings — feature switches the owner can flip without a code change.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS site_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read site settings" ON site_settings;
CREATE POLICY "Allow public read site settings" ON site_settings
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Allow admin write site settings" ON site_settings;
CREATE POLICY "Allow admin write site settings" ON site_settings
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Allow admin update site settings" ON site_settings;
CREATE POLICY "Allow admin update site settings" ON site_settings
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- Price list is OFF by default. Flip `price_list_public` to `true` in the
-- admin Settings tab to publish it again — no deploy required.
INSERT INTO site_settings (key, value)
VALUES ('price_list_public', 'false'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Documents seed — published reference documents only. No price list row is
-- inserted: the price list is managed through the admin and stays private
-- until the owner switches it on.
-- ---------------------------------------------------------------------------
INSERT INTO documents (title, file_url, category, is_visible)
SELECT 'BETON Product Catalogue', 'assets/docs/BETON_Catalogue.pdf', 'Catalogue', true
WHERE NOT EXISTS (
  SELECT 1 FROM documents WHERE title = 'BETON Product Catalogue'
);
