# Commands inside the production (Openship) container

Production runs `docker-compose.prod.yml` with two services:

- **`www`**: the Next.js app, working directory `/app`
- **`mysql`**: MySQL 8.4

The app container gets its database settings (`DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) as environment variables, so no `.env` file is needed inside it.

## Open a shell

Use the terminal for the `www` service in the Openship dashboard, or on the server:

```bash
docker compose -f docker-compose.prod.yml exec www sh
# or, if the compose project name differs:
docker ps | grep www
docker exec -it <container> sh
```

Every command below is run from `/app` inside that shell. `pnpm` is not installed in the runtime image, so the commands call the binaries in `node_modules/.bin` directly.

Only the scripts copied in the `Dockerfile` (`scripts/seed.ts`, `scripts/db-env.ts`, `scripts/clean-orphans.ts`) exist in the container. To add one, add it to that `COPY` line and redeploy.

## Database migrations

Migrations run automatically every time the container starts. To run them by hand:

```bash
./node_modules/.bin/drizzle-kit migrate
```

## Seed content: `scripts/seed.ts`

Fills the database from the committed content snapshot (`src/data/snapshot`) and copies its photos into the media volume.

| Command | What it does |
| --- | --- |
| `./node_modules/.bin/tsx scripts/seed.ts` | Safe mode: adds missing rows only; existing rows are left alone. |
| `./node_modules/.bin/tsx scripts/seed.ts --force` | **Overwrites** existing rows with the snapshot's versions. Admin edits made in production are lost. |
| `./node_modules/.bin/tsx scripts/seed.ts --users` | Seeds traveller accounts only. |
| `./node_modules/.bin/tsx scripts/seed.ts --demo` | Snapshot content plus demo bookings, enquiries and users. Not for a live site. |
| `./node_modules/.bin/tsx scripts/seed.ts --starter` | Ignores the snapshot and loads the built-in starter content plus sample activity (downloads photos). |

Flags can be combined, for example `--force --demo`.

## Clean orphaned data: `scripts/clean-orphans.ts`

Removes rows left behind by packages that were hard-deleted before package deletes became soft deletes:

- Departure dates whose package no longer exists
- Unpaid booking requests whose package no longer exists, along with their admin notes. Their payment records are unlinked from the booking, not deleted.
- Saved-trip rows and discount links to packages that no longer exist

Paid bookings are never deleted. They are listed so you can refund or reconcile them, and the dates they use are kept.

```bash
# Dry run: lists what would be deleted, changes nothing
./node_modules/.bin/tsx scripts/clean-orphans.ts

# Delete (one transaction)
./node_modules/.bin/tsx scripts/clean-orphans.ts --apply
```

Always read the dry run before using `--apply`.

## MySQL shell

From the server (not the `www` shell):

```bash
docker compose -f docker-compose.prod.yml exec mysql sh -c 'mysql -u "$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"'
```

Backup before anything destructive:

```bash
docker compose -f docker-compose.prod.yml exec mysql sh -c 'mysqldump -u "$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' > backup-$(date +%F).sql
```

## Logs and health

```bash
docker compose -f docker-compose.prod.yml logs -f www   # app logs (account email links appear here when email is not configured)
node -e "fetch('http://127.0.0.1:3000/api/health').then(r => console.log(r.status))"   # inside the www container (no curl there)
```

## Not available in the container

`scripts/snapshot.ts` (`pnpm db:snapshot`) and `scripts/import-cover-photos.ts` are development-only: run them locally. The snapshot exports content into `src/data/snapshot` to be committed.
