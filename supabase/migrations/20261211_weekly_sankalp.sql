-- Weekly sankalps: the weekdays a sadhana is kept on (0 = Sunday … 6 = Saturday). null = every day.
-- When set, total_days counts sittings and other days are off (never missed).
alter table public.sk_sadhanas add column if not exists weekdays smallint[];
