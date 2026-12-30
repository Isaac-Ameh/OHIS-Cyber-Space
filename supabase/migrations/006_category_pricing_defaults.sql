-- Optional migration to persist category-level pricing defaults inside service_categories
ALTER TABLE IF EXISTS public.service_categories
ADD COLUMN IF NOT EXISTS pricing_defaults JSONB;
