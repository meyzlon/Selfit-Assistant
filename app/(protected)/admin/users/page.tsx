import { UsersManager } from "@/components/admin/users-manager";
import { PageTitle } from "@/components/layout/page-title";
import { db } from "@/lib/db";

export default async function AdminUsersPage() {
  const users = await db.user.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
  });

  return (
    <div className="space-y-6">
      <PageTitle
        title="Admin - Usuarios"
        description="CRUD basico de colaboradores e administradores."
      />
      <UsersManager
        initialUsers={users.map((user) => ({
          ...user,
          createdAt: user.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
