import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";

const loginSchema = z.object({
  email: z.string().email().trim().toLowerCase(),
  password: z.string().min(6)
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login"
  },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      authorize: async (rawCredentials) => {
        const parsed = loginSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;
        const user = await prisma.user.findUnique({
          where: { email }
        });

        if (!user) return null;

        const ok = await verifyPassword(password, user.passwordHash);
        if (!ok) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role
        };
      }
    })
  ],
  callbacks: {
    authorized({ auth, request }) {
      const pathname = request.nextUrl.pathname;

      if (
        pathname.startsWith("/login") ||
        pathname.startsWith("/register") ||
        pathname.startsWith("/api/auth")
      ) {
        return true;
      }

      if (pathname.startsWith("/manage")) {
        return auth?.user?.role === "ADMIN";
      }

      if (
        pathname.startsWith("/practice") ||
        pathname.startsWith("/dashboard") ||
        pathname.startsWith("/api/folders") ||
        pathname.startsWith("/api/vocab") ||
        pathname.startsWith("/api/attempts") ||
        pathname.startsWith("/api/folder-summaries") ||
        pathname.startsWith("/api/my-folders")
      ) {
        return !!auth?.user;
      }

      return true;
    },
    jwt({ token, user }) {
      if (user) {
        token.sub = user.id as string;
        token.email = user.email;
        token.name = user.name;
        token.role = (user as { role?: string }).role ?? "USER";
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.email = typeof token.email === "string" ? token.email : null;
        session.user.name = typeof token.name === "string" ? token.name : null;
        session.user.role = typeof token.role === "string" ? token.role : "USER";
      }
      return session;
    }
  }
});
