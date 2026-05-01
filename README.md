# English Pronunciation App - merged full version

This bundle merges the latest features you requested:

- Azure pronunciation scoring
- admin/user authentication with email + password
- role-based access (`USER`, `ADMIN`)
- admin-only folder and vocabulary management
- user home page to add folders to the user's account
- direct practice links per folder
- per-user attempts and folder summary history
- mobile-first practice flow
- summary history viewer

## Install

```bash
npm install
```

If auth packages were not installed yet:

```bash
npm install next-auth@beta bcryptjs zod
```

## Environment variables

Create `.env` from `.env.example`, then add:

```env
AUTH_SECRET="replace-with-a-long-random-secret"
ADMIN_EMAILS="admin@example.com"
AZURE_SPEECH_KEY="your-key"
AZURE_SPEECH_REGION="your-region"
DATABASE_URL="file:./dev.db"
APP_LOCALE="en-GB"
FFMPEG_PATH="C:\Users\Admin\AppData\Local\Microsoft\WinGet\Links\ffmpeg.exe"
```

## Database

```bash
npx prisma generate
npx prisma db push
npm run db:seed
```

## Promote an existing user to admin

```bash
npm run promote-admin -- your-admin-email@example.com
```

## Important notes

- Registering with an email inside `ADMIN_EMAILS` creates an admin immediately.
- Both `USER` and `ADMIN` sign in through the same email + password login page.
- Home page is now the place where each user adds folders to their own account before practising.
- Practice only shows folders already added to that user account.

## If you upgraded from the older auth patch

- keep `proxy.ts`
- remove any old `middleware.ts` file
