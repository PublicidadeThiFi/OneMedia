import { EmailNotificationsCard } from './EmailNotificationsCard';
import { PrivacyCard } from './PrivacyCard';
import { TwoFactorCard } from './TwoFactorCard';
import { CompanyClosureCard } from './CompanyClosureCard';
import { WhatsappAssistantCard } from './WhatsappAssistantCard';

export function UserProfileSettings() {
  return (
    <div className="space-y-4">
      <div className="text-sm text-gray-600">Segurança do seu login, assistente no WhatsApp, avisos por e-mail e privacidade dos seus dados.</div>
      <TwoFactorCard />
      <WhatsappAssistantCard />
      <EmailNotificationsCard />
      <PrivacyCard />
      {/* Só aparece para administradores: encerra a empresa inteira, não só o usuário. */}
      <CompanyClosureCard />
    </div>
  );
}
