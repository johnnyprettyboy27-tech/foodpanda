-- Do not disclose order references through public review reads.
-- The moderation predicate still filters unapproved rows; column grants keep
-- the linked order ID private even for moderated reviews.
revoke select on public.reviews from anon, authenticated;
grant select (id, restaurant_id, author_name, rating, text, created_at)
  on public.reviews to anon, authenticated;
