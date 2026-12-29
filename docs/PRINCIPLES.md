# Principles

> **Draft**, inferred from the code, README and commit history on 29 December 2026. Lines marked **Confirm** are
> guesses about intent. How we measure success is in [GOALS.md](GOALS.md).

1. **A practice once logged is never lost.** A tap is saved on the phone first and sent when there is a connection. Counts are sent as totals, so sending twice never counts twice.
   *Seen in:* `queue` and `flush` in `index.html`; `jaap_events` in the Naam Jaap migration.
2. **The traditional rule is the default; a gentler one is a choice.** A missed day restarts a sankalp unless the person chose to extend it. A day done but not logged can be put right.
   *Seen in:* `strictHtml`, `autoRestart` and the "I did it, just forgot to log" button.
3. **Sacred text matches its named source exactly.** Each text names its edition or tradition. Meanings and instructions are kept apart from the text, and a correction cites the source.
   *Seen in:* the Gita Press and Taittiriya notes beside the texts in `index.html`; the Budha correction of 1 December.
4. **Past days keep the rule they were kept under.** Changing a target or goal starts today. Off days and excused days are never missed days.
   *Seen in:* `target_history`, `jaap_goals.effective_until`, `weekdays`, `excused_dates`.
5. **Sankalps are shared with the family; jaap is private.** Anything new says which of the two it is before it is built, and starts private when unsure. **Confirm** the last part.
   *Seen in:* the access rules on the `sk_` and `jaap_` tables.
6. **Today is a checklist.** It shows what is left to do now. Notices wait in Settings, and detail is one tap away.
   *Seen in:* the day line of 29 December, and notices kept off Today since November.
7. **Reminders help and never pile up.** One reminder, then one evening nudge only if the day is still open. Never the same one twice, and everything in Naam Jaap can be paused.
   *Seen in:* `tick` in the `sankalp` function; `dedupe_key` and `paused_until` in Naam Jaap.

## Using these

Name the principle that settles a choice. If a request goes against one, say so before building. Only the owner confirms, changes or removes a principle.
