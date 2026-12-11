import { useEffect, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { useCompany } from '../contexts/CompanyContext';
import { CompanyEntitySettings } from './settings/CompanyEntitySettings';
import { SubscriptionSettings } from './settings/SubscriptionSettings';
import { UserProfileSettings } from './settings/UserProfileSettings';
import { ResellerNetworkTab } from './settings/ResellerNetworkTab';
import { UsersSettings } from './settings/UsersSettings';
import { usePublicPricingCatalog } from '../hooks/usePublicPricingCatalog';

const getInitialTab = () => {
  if (typeof window === 'undefined') return 'company';
  const tab = new URLSearchParams(window.location.search).get('tab');
  if (tab === 'subscription' || tab === 'company' || tab === 'profile' || tab === 'users' || tab === 'revenda') return tab;
  return 'company';
};

export function Settings() {
  const { company, subscription, pointsUsed, updateCompanyData, refreshCompanyData, isLoading } = useCompany();
  const { catalog: pricingCatalog, loading: pricingCatalogLoading, error: pricingCatalogError } = usePublicPricingCatalog();
  const [activeTab, setActiveTab] = useState(getInitialTab);
  const currentSearch = typeof window === 'undefined' ? '' : window.location.search;

  useEffect(() => {
    const tab = new URLSearchParams(currentSearch).get('tab');
    if (tab === 'subscription' || tab === 'company' || tab === 'profile' || tab === 'users' || tab === 'revenda') {
      setActiveTab(tab);
    }
  }, [currentSearch]);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-gray-500">
          Carregando configurações...
        </CardContent>
      </Card>
    );
  }

  if (!company || !subscription) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-gray-500">
          Não foi possível carregar os dados da empresa.
        </CardContent>
      </Card>
    );
  }

  const tabStyle = { flex: '1 1 140px' } as const;
  return (
    <div className="space-y-6" data-tour="settings-preferences" style={{ padding: '4px 8px' }}>
      <div data-tour="settings-users">
        <h1 className="text-2xl font-semibold text-gray-900">Configurações</h1>
        <p className="text-sm text-gray-500 mt-1">Dados da empresa, equipe, plano e sua conta, cada um na sua aba.</p>
      </div>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="w-full" style={{ display: 'flex', flexWrap: 'wrap', height: 'auto', gap: 4 }}>
              <TabsTrigger style={tabStyle} value="company" data-tour="settings-company">Empresa</TabsTrigger>
              <TabsTrigger style={tabStyle} value="users" data-tour="settings-users-tab">Usuários e acessos</TabsTrigger>
              <TabsTrigger style={tabStyle} value="subscription" data-tour="settings-subscription">Plano e pagamento</TabsTrigger>
              <TabsTrigger style={tabStyle} value="revenda">Revenda</TabsTrigger>
              <TabsTrigger style={tabStyle} value="profile" data-tour="settings-profile">Minha conta</TabsTrigger>
            </TabsList>

            <TabsContent value="company" className="mt-6">
              <div className="space-y-6">
                <CompanyEntitySettings company={company} onUpdateCompany={updateCompanyData} onRefreshCompany={refreshCompanyData} />
              </div>
            </TabsContent>

            <TabsContent value="subscription" className="mt-6">
              <SubscriptionSettings
                company={company}
                subscription={subscription}
                pointsUsed={pointsUsed}
                pricingCatalog={pricingCatalog}
                pricingCatalogLoading={pricingCatalogLoading}
                pricingCatalogError={pricingCatalogError}
              />
            </TabsContent>

            <TabsContent value="users" className="mt-6">
              <UsersSettings />
            </TabsContent>

            <TabsContent value="profile" className="mt-6">
              <UserProfileSettings />
            </TabsContent>

            <TabsContent value="revenda" className="mt-6">
              <ResellerNetworkTab />
            </TabsContent>
          </Tabs>
    </div>
  );
}
