-- Account holders may edit contact details. Clinical roles are assigned by administrators.
revoke update on public.profiles from public, anon, authenticated;
grant update (full_name, phone, avatar_url) on public.profiles to authenticated;

drop policy if exists recommendations_access on public.recommendations;
create policy recommendations_read on public.recommendations for select to authenticated
  using (public.can_access_client(client_id));
create policy recommendations_add on public.recommendations for insert to authenticated
  with check (created_by = auth.uid() and public.is_staff_or_dietitian() and exists (
    select 1 from public.dietitian_clients dc where dc.client_id = recommendations.client_id
    and dc.dietitian_id = auth.uid() and dc.status = 'active'
  ));
create policy recommendations_edit on public.recommendations for update to authenticated
  using (created_by = auth.uid() and public.is_staff_or_dietitian() and public.can_access_client(client_id))
  with check (created_by = auth.uid() and public.is_staff_or_dietitian() and public.can_access_client(client_id));
