# Changelog

What changes for whoever runs jasmin: what to do around a deploy, and what
users will notice. One section per release tag (`vYYYY.MM.DD`, cut with `make
release`); work not yet released collects under `Unreleased`. Internal
refactors, tests and tooling stay in the commit log.

## Unreleased

### Behaviour changes

- Where jasmin runs inside a host application, Configuration › Delivery days
  explains how a pickup location's delivery day follows from its pickup times:
  the first day of the week (Monday to Sunday) with pickup times; further
  pickup days belong to the same delivery and aren't commissioned separately.
  The station notices page says that a station with several pickup days is
  listed only under that delivery day.

## v2026.12.07.2

### Before or after deploying

- A new migration adds the farm's chosen terms to the tenant settings; it
  only adds two empty columns.
- Where jasmin runs inside a host application, update the host's sync before
  an office starts a share delivery day anew (see below): the sync must
  reopen an ended delivery day only when no later row of its weekday exists,
  and reopen a station day only while its delivery day is open. Otherwise
  the host's next sync fails for the weeks before the new start.

### Behaviour changes

- Configuration › App has a new card, "Begriffe": the farm picks what the
  German texts call the places members collect their shares (Verteilstation,
  Abholort or Depot) and its share types and sizes (Anteilstyp and Größe, or
  Produktanteil and Anteilsgröße). The texts, the printed lists and the
  registration follow the choice; the English texts keep their words. A farm
  that picks nothing keeps today's words; when jasmin runs inside a host
  application, it gets the host's (Abholort, Produktanteil, Anteilsgröße).
  Some German texts are worded a little differently so they read right with
  every choice, the short
  "Station" is now the full word, and the older "Anteilsart", "Variante" and
  "Ernte-Anteil" follow the choice too.
- Share terms are the same throughout, in German and English. In English a
  share type's sizes are called sizes everywhere, never "variations"; the
  German texts use the farm's word (by default "Anteilsvariante"). The English
  sold-out and waiting-list messages now say a size is sold out, not the whole
  share type, since capacity is per size. Share options (such as the harvest shares) are
  called share options ("Anteilsoption"). The registration and the members'
  own pages simply say "share" ("Anteil") instead of "vegetable share",
  "harvest share" or "share variation".
- When jasmin runs inside a host application, a share type the host syncs in
  can arrive without a share option. Configuration › Sizes then asks at the
  top to pick one for each, and until then the share type shows on no
  planning page; a banner on the planning pages points this out. A share
  type's share option can't change anymore once contents are planned for its
  sizes. Share types synced in before keep their share option.
- Configuration › Sizes shows a card for each share option that has share
  types, open instead of folded; the "active" mark on the headings is gone,
  each row keeps its own status. Another share option is started with the
  picker above the cards.
- When jasmin runs inside a host application, Configuration › Delivery days
  can start a share delivery day anew from a later Monday, on a weekday the
  host already delivers on, to change its harvesting, packing, washing and
  cleaning days for good; the weeks before keep the old days. It keeps the
  number of tours of the day it follows.

- Hints that used to appear when hovering over a column heading, a button, a
  joker checkbox, a planned amount, an email's status, an email template's
  variable or the default offer group's lock now sit behind an info icon next
  to it. The email log's purpose column no longer shows the internal purpose
  code on hover.
- When jasmin runs inside a host application, the configuration's "General"
  page (the farm's name, contact, address, fiscal year and logo) is gone: the
  host syncs these details into jasmin.
- The VAT ID and the email for orders moved from Configuration › General to
  Configuration › Reseller documents, so a farm that runs jasmin inside a host
  application and sells to resellers can still set them; a farm that sells to
  no reseller keeps the VAT ID on General. The organic documentation switch has a card of its own under
  Configuration › App, which now also holds the organic control number and
  the organic logo.
- The share planning can plan per week: one amount per size for the whole
  week, written to every delivery station on every delivery day. It is
  offered for weeks with more than one delivery day, and can be the farm's
  default under Configuration › Commissioning. "Plan by days" is now called
  "Plan per day". The default stays per day. "Plan by tours" is offered only
  for weeks where a delivery day has more than one tour; before, it showed
  greyed out.
- The delivery notes' "Send delivery note to reseller" button shows only its
  icon; the info icon beside it says what it does.
- Configuration › Delivery days uses the same "Hide inactive" switch as the
  lists, on by default: delivery days that have ended are hidden, while days
  that start later stay visible (the old "only active days" switch hid them
  too).
- The share planning's article column has the office's open-article arrow
  too.
- The storage log has left the commissioning sidebar; a link at the bottom of
  the current stock page opens it.
- The share planning's backup is planned the way the page plans: per week,
  per day, per tour or per delivery station. Where a row's backup amounts
  already differ below the page's mode, it opens in the finer one, so saving
  doesn't level them.
- A share type's "Additional share" checkbox stays editable until
  subscriptions hold its sizes; before, its first size locked it. Where a
  host application syncs the sizes into jasmin, it can now be set at all.

## v2026.12.07

### Before or after deploying

- The one-shot command `recompute_donation_joker_shares` is gone. If it hasn't
  run on your installation yet, run it before deploying this release.
- Public self-registration now has a rate limit of its own (see below). Where
  you raised a tenant's member or user creation limit for a sign-up campaign,
  raise its "Public registration" limit the same way in the super-admin
  platform after deploying.

### Behaviour changes

- Cancelling a base share now cancels the member's additional shares from the
  same date, unless another base share still covers them; an additional share
  that would only start later is ended before it starts.
- An additional share can only be confirmed once confirmed base shares cover
  its whole term, so confirm the base share first.
- An additional share may now run across a base share's renewal, when the
  base share and its renewal cover it together.
- Whether a share type is an additional share can't be changed anymore once
  subscriptions hold its sizes.
- The forgot-password, reset-password and set-password pages have the
  language switcher, and a language picked before signing in is saved to the
  profile at sign-in.
- The share articles' price export leaves out extras.
- Public self-registration has its own rate limit (300 a week, 10 a minute),
  shown and adjustable on the tenant in the super-admin platform. It no longer
  counts against the office's member and user creation limits.
- The offer PDF and the PDF of the resellers' commissioning list can be created
  again; since v2026.12.06 they failed with an error.
- For the office, a small arrow after a supplier, reseller, delivery station or
  article in a table opens its edit form right there; after a member it opens
  the member's page, and after a subscription's share type variation the
  variations of that share type. The reseller form has the invoice settings a
  click away, the delivery station form its delivery days, member info and fee.
- The share article form groups its fields under headings (use, weight and
  count, packing, harvest, resellers, purchase) and leaves out the fields of
  columns the farm has hidden.
- A purchase's organic status now comes from its article and can't be set per
  purchase. Where the supplier holds no certificate for the week, the status
  shows in red instead of the save being refused.
- Share contents planned from now on keep the piece weight they were created
  with, so changing an article's piece weights later doesn't change their
  statistics; older share contents still follow the article.
- A reseller order line added by hand and finalized from now on keeps its
  packaging-unit size when the article's default changes later.
- When the harvest planning is recomputed, a harvest's crate and amount per
  packaging unit stay as the gardeners set them instead of going back to the
  article's defaults.
- An article's name, unit, bought-in flag and organic status can't be changed
  once it is in use, share contents included; an article price that has ended
  can't be changed, and one that has begun can't be deleted.

## v2026.12.06

### Before or after deploying

- `scripts/deploy.sh` now runs the new release's migrations on a copy of the
  live database before it starts the release, in a throwaway postgres
  container. A migration that fails there stops the deploy with the running
  release untouched. Docker's storage needs room for one more copy of the
  database while it runs.
- The frontend builds on Node 24; `deploy.sh` picks the new image up by itself.
  Building the frontend outside Docker needs Node 24 too.

### Behaviour changes

- Logging out ends that sign-in for good, also when a copy of its session
  token is in other hands: the copy stops working within 15 minutes. Signing in
  again in a browser whose session was taken over ends the other party's copy
  the same way.
- The share planning's stock column, now "Stock of the week", also adds the
  purchases entered for the current and future weeks and subtracts the waste
  entered for them. Planned purchases count once they are entered.
- A farm that hasn't uploaded its own app icon now gets a white jasmine flower
  on green instead of the "J" placeholder. An installed app shows it once the
  phone refreshes the app's icon, which it does on its own schedule.
- The app icon and the app's home-screen name moved from Configuration › General
  to Configuration › App, into a card of their own, "Installed app".

## v2026.12.05

### Before or after deploying

- `docker-compose.yml` now passes `TWO_FACTOR_REQUIRED_ROLES` to the backend
  and the worker. If your `.env` sets it, two-factor authentication becomes
  mandatory for those roles with this deploy.
- Sign-in emails (codes, password resets) are now sent by the Huey worker. Make
  sure the `huey` service is running, or these emails stay queued.
- Reload browser tabs left open across the deploy: an old tab counts the week's
  harvest twice in the share planning's "still free" figure until it is
  reloaded.

### Behaviour changes

**Sign-in and sessions**

- A session ends 30 days after sign-in, however often it is refreshed.
- On tenant logins, a refresh token reused more than 60 seconds after it was
  rotated or logged out ends that sign-in, on whichever device holds it; the
  user's other sign-ins go on. A browser that lost the response to a refresh
  counts as reusing it too, and has to sign in again.
- For roles that require two-factor authentication, a refresh ends sessions
  that were signed in with a password only.
- Setting up two-factor authentication from a running session asks for the
  password again and ends the user's other sessions; setting it up at sign-in,
  where a role requires it, ends every existing session.
- Token refresh and logout are rate-limited to 120 requests a minute per IP;
  starting and confirming two-factor setup share the login's 20 a minute; the
  waiting-list offer links get 20 a minute.
- Super-admin tokens are checked more strictly.

**Share planning and stock**

- The share planning's stock column is now "Stock + harvest": for the current
  and future weeks it adds the harvests already entered for the week, so a
  harvest recorded on Monday can be planned with on Monday. Past weeks keep the
  stock at the start of the week.
- "Still free" counts the entered harvest against the forecast instead of
  adding both.
- The stock is taken per storage: a counted balance where there is one, the
  calculated one elsewhere.
- "Available by current stock" adds a packing day's harvest storage by
  storage: a planned harvest counts only in a storage whose harvest of that day
  is entered.
- An entered harvest of an article without a plan for the week gets its own
  row; editing such a row fills in the standard amounts.
- Confirming the expected stock or finalizing the stock records a negative
  balance as 0.
