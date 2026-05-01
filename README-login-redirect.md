# Login redirect fix for direct folder links

This patch ensures:

- If a user opens `/practice?folderId=...` while logged out,
- they are redirected to `/login?callbackUrl=...`
- after login they return to the exact folder link
- after register they also return to the exact folder link

## Replace these files
- `auth.ts`
- `components/auth/LoginForm.tsx`
- `components/auth/RegisterForm.tsx`
- `app/login/page.tsx`
- `app/register/page.tsx`

## Notes
- Keep `proxy.ts` in your project
- Delete old `middleware.ts` if it still exists
- This assumes you already use `next-auth@beta`
