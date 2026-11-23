-- Optional date on a note: a deadline, an appointment, or the day something happened.
alter table notes add column note_date date;
create index notes_date_idx on notes (user_id, note_date) where note_date is not null and not archived;
