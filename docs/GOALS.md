# Goals

> **Draft**, 29 December 2026. Every target is a suggestion until the owner removes its **Confirm**.
> "Not measured" means nobody has checked, not that it is broken.
> This repository is public: never write anyone's practice record here.

## Whole project

**For** a family keeping sankalps on their own phones: each person keeps the practice they promised, and the app remembers it correctly.

| | Measure | Now | Target | How to check |
|---|---|---|---|---|
| **Main** | Days kept out of days planned in the last 30 days, for each person | Kept in the app, not here | 27 of 30 by 31 January 2027 **Confirm** | Sadhanas → the month calendar for each active sankalp |
| Guardrail | Entries lost or counted twice | Not measured | 0 | Ask each person once a month; compare with memory or a paper mala count |
| Guardrail | Known mistakes in a text that are still live | Not measured | 0 | Read each text once against its printed source and note the date |

**Not goals:** comparing people or ranking them; a public app for strangers. **Confirm**

## Each part

| Part | Its job | Measure | Now | Target | How to check | Helps the main measure by |
|---|---|---|---|---|---|---|
| Sync | Bring every phone to the same record | Entries missing after going offline | Not measured | 0 of 20 | Airplane mode, log, reconnect, open on a second phone | Making the record trustworthy |
| Restart, extend and weekly rules | Judge each day correctly | Rules covered by a test: missed, excused, off day, changed target, series | 0 of 5; the logic in `index.html` has no tests | 5 of 5 | A test file beside `tests/jaap-core.test.js` | Never restarting someone by mistake |
| Sankalp reminders | Reach the person in time | Arrives within 6 minutes of the set time | The job ran all 2,016 times it was due in the week to 29 Dec. Arrival is not recorded | 7 of 7 days on each phone **Confirm** | Note arrivals for a week; job runs with the query below | Preventing forgotten days |
| Jaap reminders | The same, for Naam Jaap | Deliveries marked sent, out of those due | The job ran all 10,080 times it was due. Deliveries not measured | 95% **Confirm** | Count `delivery_status` in `jaap_delivery_logs` | Bringing people back to the mala |
| Jaap counter | Count and total correctly | Calculation tests passing | 21 of 21 on 29 Dec | All | `node --test tests/jaap-core.test.js` | Making the record trustworthy |
| Muhurta card | Show the right times for the day | Difference from a published panchang | Not measured, no test | 2 minutes or less on 5 dates **Confirm** | Compare tithi, sunrise and Rahu Kalam with astro.balendu.me | Helping people start on time |
| Reader | Show the text clearly | Places where the reader loses the page or the script breaks | Not measured | 0 in a full paath of each text | Read each one through on a phone | Making the practice easy to do in the app |
| Sign-in | Get back in on a new phone | Time from opening the link to seeing your sankalps | Not measured | Under 2 minutes **Confirm** | Try it in a private window | Not losing a day to a new phone |
| Updates and offline | Open anywhere, on the newest version | Opens in airplane mode; new version by the second open | Not measured | Both, on iPhone and Android | Settings shows the installed and latest versions | Being there when it is time to practise |

```sql
-- Did the two reminder jobs run? "succeeded" means the request was sent, not that a phone received it.
select j.jobname, d.status, count(*)
from cron.job_run_details d join cron.job j using (jobid)
where j.jobname in ('sankalp-tick', 'jaap-tick') and d.start_time > now() - interval '7 days'
group by 1, 2;
```

## Known gaps

- **Principle 1:** `flush` in `index.html` removes an entry from the queue if the server refuses it for any reason other than a lost connection. Only the browser console says so.
- **Principle 7:** the `sankalp` function marks a reminder as given even when no phone accepted it, so a failed reminder can't be seen.
