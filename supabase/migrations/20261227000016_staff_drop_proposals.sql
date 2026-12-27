-- Venue staff (aal2) can see drops that haven't ended, so they can offer items for them.
-- Items they add still go through the existing "staff propose drop items" insert policy
-- (own venue's passes only); admins review and can remove items before release.
drop policy if exists "staff read upcoming drops" on flash_drops;
create policy "staff read upcoming drops" on flash_drops for select
  using (ends_at > now()
         and coalesce(auth.jwt()->>'aal', 'aal1') = 'aal2'
         and exists (select 1 from venue_staff s where s.user_id = auth.uid()));

-- Admins remove items from a drop.
drop policy if exists "admin manage drop items" on flash_drop_items;
create policy "admin manage drop items" on flash_drop_items for delete using (is_admin());
