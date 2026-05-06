import Link from "next/link";

import { requireAdminPage } from "@/lib/auth/session";

type LayoutProps = {
  children: React.ReactNode;
};

const links = [
  { href: "/admin/users", label: "Usuarios" },
  { href: "/admin/targets", label: "Metas" },
  { href: "/admin/sales-settings", label: "Config. vendas" },
  { href: "/admin/recovery-actions", label: "Acoes de recuperacao" },
];

export default async function AdminLayout({ children }: LayoutProps) {
  await requireAdminPage();

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="rounded-md border border-border/60 bg-secondary/20 px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-secondary/40 hover:text-foreground"
          >
            {link.label}
          </Link>
        ))}
      </div>
      {children}
    </div>
  );
}
