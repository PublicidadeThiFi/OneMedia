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
import { Building2, CreditCard, Handshake, User, Users } from 'lucide-react';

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

  const groups: Array<{ label: string; items: Array<{ value: string; label: string; hint: string; icon: typeof User; tour?: string }> }> = [
    { label: 'Conta', items: [{ value: 'profile', label: 'Minha conta', hint: 'Seus dados, senha e segurança', icon: User, tour: 'settings-profile' }] },
    {
      label: 'Empresa',
      items: [
        { value: 'company', label: 'Empresa', hint: 'Dados, marca e proprietárias', icon: Building2, tour: 'settings-company' },
        { value: 'revenda', label: 'Revenda', hint: 'Parceiros que vendem seus pontos', icon: Handshake },
      ],
    },
    { label: 'Equipe', items: [{ value: 'users', label: 'Usuários e acessos', hint: 'Convites e permissões', icon: Users, tour: 'settings-users-tab' }] },
    { label: 'Plano', items: [{ value: 'subscription', label: 'Plano e pagamento', hint: 'Assinatura, adicionais e faturas', icon: CreditCard, tour: 'settings-subscription' }] },
  ];
  const changeTab = (value: string) => {
    setActiveTab(value);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', value);
      window.history.replaceState(window.history.state, '', url.toString());
    } catch {
      // ignora
    }
  };
  return (
    <div className="space-y-6" data-tour="settings-preferences" style={{ padding: '4px 32px 24px' }}>
      <div data-tour="settings-users" className="om-ph">
        <div className="om-ph-txt">
          <h1>Configurações</h1>
          <p className="om-ph-desc">Sua conta, a empresa, a equipe e o plano, cada um no seu lugar.</p>
        </div>
      </div>
          <Tabs value={activeTab} onValueChange={changeTab} orientation="vertical" className="om-set">
            <TabsList className="om-set-nav" aria-label="Seções das configurações">
              {groups.map((g) => (
                <div key={g.label} className="om-set-group">
                  <div className="om-set-label">{g.label}</div>
                  {g.items.map((it) => {
                    const Icon = it.icon;
                    return (
                      <TabsTrigger key={it.value} value={it.value} className="om-set-item" data-tour={it.tour}>
                        <Icon className="om-set-ic" aria-hidden="true" />
                        <span className="om-set-txt">
                          <span className="om-set-name">{it.label}</span>
                          <span className="om-set-hint">{it.hint}</span>
                        </span>
                      </TabsTrigger>
                    );
                  })}
                </div>
              ))}
            </TabsList>

            <div className="om-set-body">
            <TabsContent value="company" className="mt-0">
              <div className="space-y-6">
                <CompanyEntitySettings company={company} onUpdateCompany={updateCompanyData} onRefreshCompany={refreshCompanyData} />
              </div>
            </TabsContent>

            <TabsContent value="subscription" className="mt-0">
              <SubscriptionSettings
                company={company}
                subscription={subscription}
                pointsUsed={pointsUsed}
                pricingCatalog={pricingCatalog}
                pricingCatalogLoading={pricingCatalogLoading}
                pricingCatalogError={pricingCatalogError}
              />
            </TabsContent>

            <TabsContent value="users" className="mt-0">
              <UsersSettings />
            </TabsContent>

            <TabsContent value="profile" className="mt-0">
              <UserProfileSettings />
            </TabsContent>

            <TabsContent value="revenda" className="mt-0">
              <ResellerNetworkTab />
            </TabsContent>
            </div>
          </Tabs>
    </div>
  );
}
