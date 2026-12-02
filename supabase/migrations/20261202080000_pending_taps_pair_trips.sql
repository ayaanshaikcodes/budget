-- Fold a tap-in and tap-out (same card, within 90 minutes) into one "fare to add".
alter table public.pending_taps add column if not exists taps int not null default 1;
-- record_pending_tap: see live definition; adds a 20 s double-fire guard and a 90-minute pairing window
-- (update taps = taps + 1 on the recent single-tap entry instead of inserting a new one).
