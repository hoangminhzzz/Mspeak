import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().email().trim().toLowerCase(),
  password: z.string().min(6).max(128)
});

function adminEmails() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = registerSchema.safeParse(json);

    if (!parsed.success) {
      return Response.json({ error: "Invalid signup data." }, { status: 400 });
    }

    const { name, email, password } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email } });

    if (existing) {
      return Response.json({ error: "Email is already registered." }, { status: 409 });
    }

    const passwordHash = await hashPassword(password);
    const isAdmin = adminEmails().includes(email);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: isAdmin ? "ADMIN" : "USER"
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true
      }
    });

    return Response.json(user, { status: 201 });
  } catch {
    return Response.json({ error: "Unable to create account." }, { status: 500 });
  }
}
