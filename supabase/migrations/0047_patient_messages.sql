-- Log of messages sent to patients. For now one kind: an appointment
-- reminder opened in WhatsApp from Dentra (a wa.me link the receptionist
-- sends from her own phone), so the team can see who was already reminded.
-- The Meta WhatsApp API will add a channel later, without changing this.
--
-- No message text is stored: it's rebuilt from the appointment, and
-- keeping it would be one more copy of personal data to erase.

create table public.patient_messages (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics (id) on delete restrict,
  patient_id uuid not null references public.patients (id) on delete cascade,
  appointment_id uuid references public.appointments (id) on delete cascade,
  kind text not null check (kind in ('appointment_reminder')),
  channel text not null check (channel in ('whatsapp_link')),
  sent_by uuid references public.staff_profiles (id) on delete set null,
  sent_at timestamptz not null default now()
);

create index patient_messages_appointment_idx on public.patient_messages (appointment_id, sent_at desc);
create index patient_messages_patient_idx on public.patient_messages (patient_id, sent_at desc);
create index patient_messages_clinic_id_idx on public.patient_messages (clinic_id);

alter table public.patient_messages enable row level security;

create policy "clinic staff with appointments.view can read patient messages"
  on public.patient_messages for select
  to authenticated
  using (
    clinic_id = (select private.current_clinic_id())
    and (select private.has_permission('appointments.view'))
  );

-- Logging a reminder needs appointments.view (reception sends them) and
-- must be about an appointment of that patient in the same clinic. A
-- patient who withdrew consent to messages can't be messaged.
create policy "clinic staff can log messages they send"
  on public.patient_messages for insert
  to authenticated
  with check (
    clinic_id = (select private.current_clinic_id())
    and (select private.has_permission('appointments.view'))
    and sent_by = (select auth.uid())
    and exists (
      select 1 from public.appointments a
      where a.id = appointment_id and a.patient_id = patient_messages.patient_id and a.clinic_id = patient_messages.clinic_id
    )
    and coalesce((
      select c.granted from public.patient_consents c
      where c.patient_id = patient_messages.patient_id and c.kind = 'messages'
      order by c.recorded_at desc limit 1
    ), true)
  );
