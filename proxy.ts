export { auth as proxy } from "@/auth";

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/practice/:path*",
    "/manage/:path*",
    "/api/folders/:path*",
    "/api/vocab/:path*",
    "/api/attempts/:path*",
    "/api/folder-summaries/:path*",
    "/api/my-folders/:path*"
  ]
};
