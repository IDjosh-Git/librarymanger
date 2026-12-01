alter table public.library_books
  add column if not exists book_type text not null default 'Unknown',
  add column if not exists edition text,
  add column if not exists condition_status text not null default 'Unknown',
  add column if not exists acquisition_date date,
  add column if not exists acquisition_source text;

comment on column public.library_books.book_type is 'Broad AI-assisted classification: Fiction, Non-fiction, Reference, Children''s, Other, or Unknown.';
comment on column public.library_books.edition is 'Edition statement for the physical copy, when verified.';
comment on column public.library_books.condition_status is 'Condition of this physical copy; AI must leave Unknown unless the copy itself is visibly assessed.';
comment on column public.library_books.acquisition_date is 'Actual acquisition date when known; do not substitute catalogue or scan date.';
comment on column public.library_books.acquisition_source is 'Where this physical copy was acquired, when known; do not infer from scan or import source.';