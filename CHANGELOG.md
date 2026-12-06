# Changelog

What changes for whoever runs jasmin: what to do around a deploy, and what
users will notice. One section per release tag (`vYYYY.MM.DD`, cut with `make
release`); work not yet released collects under `Unreleased`. Internal
refactors, tests and tooling stay in the commit log.

## Unreleased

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
