import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { forbidden, notFound, unauthorized } from "@/lib/api";
import { hashPassword } from "@/lib/auth/password";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { updateUserSchema } from "@/lib/schemas/user";

type Params = {
  params: Promise<{ id: string }>;
};

async function ensureAdmin() {
  const session = await getSessionUser();
  if (!session) return { session: null, error: unauthorized() };
  if (session.role !== UserRole.ADMIN) return { session, error: forbidden() };
  return { session, error: null };
}

export async function PUT(request: Request, { params }: Params) {
  const guard = await ensureAdmin();
  if (guard.error) return guard.error;

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados invalidos." },
      { status: 400 },
    );
  }

  const targetUser = await db.user.findUnique({
    where: { id },
    select: { id: true, role: true },
  });
  if (!targetUser) return notFound("Usuario nao encontrado.");

  const data = parsed.data;
  if (data.email) {
    const existing = await db.user.findUnique({
      where: { email: data.email.toLowerCase() },
      select: { id: true },
    });

    if (existing && existing.id !== id) {
      return NextResponse.json({ error: "Email ja cadastrado." }, { status: 409 });
    }
  }

  if (targetUser.role === UserRole.ADMIN && data.role === UserRole.COLLABORATOR) {
    const adminCount = await db.user.count({
      where: { role: UserRole.ADMIN },
    });

    if (adminCount <= 1) {
      return NextResponse.json(
        { error: "Deve existir ao menos um usuario admin." },
        { status: 400 },
      );
    }
  }

  const updated = await db.user.update({
    where: { id },
    data: {
      ...(data.name ? { name: data.name } : {}),
      ...(data.email ? { email: data.email.toLowerCase() } : {}),
      ...(data.role ? { role: data.role } : {}),
      ...(data.password ? { passwordHash: await hashPassword(data.password) } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ user: updated });
}

export async function DELETE(_: Request, { params }: Params) {
  const guard = await ensureAdmin();
  if (guard.error) return guard.error;

  const { id } = await params;
  if (guard.session?.id === id) {
    return NextResponse.json(
      { error: "Nao e permitido remover o proprio usuario logado." },
      { status: 400 },
    );
  }

  const targetUser = await db.user.findUnique({
    where: { id },
    select: { id: true, role: true },
  });

  if (!targetUser) return notFound("Usuario nao encontrado.");

  if (targetUser.role === UserRole.ADMIN) {
    const adminCount = await db.user.count({ where: { role: UserRole.ADMIN } });
    if (adminCount <= 1) {
      return NextResponse.json(
        { error: "Deve existir ao menos um usuario admin." },
        { status: 400 },
      );
    }
  }

  await db.user.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
