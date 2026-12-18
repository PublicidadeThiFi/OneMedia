import { PageHeader } from './om/PageHeader';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { FinancialCharges } from './financial/FinancialCharges';
import { CashFlow } from './financial/CashFlow';
import { FinancialReports } from './financial/FinancialReports';
import { PointResults } from './financial/PointResults';

export function Financial() {
  return (
    <div className="p-4 md:p-8">
      <PageHeader
        title="Financeiro"
        description="Cobranças, recebimentos, fluxo de caixa e resultado de cada ponto"
        dataTour="financial-overview"
      />

      <Tabs defaultValue="charges" className="space-y-6">
        <TabsList data-tour="financial-tabs">
          <TabsTrigger value="charges" data-tour="financial-transactions">Cobranças</TabsTrigger>
          <TabsTrigger value="cashflow" data-tour="financial-payments">Fluxo de Caixa</TabsTrigger>
          <TabsTrigger value="points">Resultado por ponto</TabsTrigger>
          <TabsTrigger value="reports" data-tour="financial-indicators">Relatórios</TabsTrigger>
        </TabsList>

        <TabsContent value="charges">
          <FinancialCharges />
        </TabsContent>

        <TabsContent value="cashflow">
          <CashFlow />
        </TabsContent>

        <TabsContent value="points">
          <PointResults />
        </TabsContent>

        <TabsContent value="reports">
          <FinancialReports />
        </TabsContent>
      </Tabs>
    </div>
  );
}
