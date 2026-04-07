import bcrypt from "bcryptjs";
import { PrismaClient, UserRole } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? "admin@academia.local").toLowerCase();
  const plainPassword = process.env.ADMIN_PASSWORD ?? "admin123";
  const adminName = process.env.ADMIN_NAME ?? "Administrador";

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existing) {
    console.log(`Admin ja existe (${email}). Seed nao alterou senha.`);
    return;
  }

  const passwordHash = await bcrypt.hash(plainPassword, 10);

  await prisma.user.create({
    data: {
      name: adminName,
      email,
      passwordHash,
      role: UserRole.ADMIN,
    },
  });

  console.log(`Seed concluido: ${email} / senha definida em ADMIN_PASSWORD`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
