import { SalesSettingsManager } from "@/components/admin/sales-settings-manager";
import { PageTitle } from "@/components/layout/page-title";
import { getOrCreateSalesSettings } from "@/lib/sales-settings";

export default async function AdminSalesSettingsPage() {
  const settings = await getOrCreateSalesSettings();

  return (
    <div className="space-y-6">
      <PageTitle
        title="Admin - Configuracao de vendas"
        description="Defina o valor promocional do primeiro mes para aplicar nos novos registros."
      />
      <SalesSettingsManager
        initialSettings={{
          promotionalFirstMonthPrice: settings.promotionalFirstMonthPrice,
          updatedAt: settings.updatedAt.toISOString(),
        }}
      />
    </div>
  );
}
