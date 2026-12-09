import { EmailNotificationsCard } from './EmailNotificationsCard';
import { PrivacyCard } from './PrivacyCard';

export function UserProfileSettings() {
  return (
    <div className="space-y-4">
      <div className="text-sm font-medium text-gray-800">Perfil do usuário</div>
      <EmailNotificationsCard />
      <PrivacyCard />
    </div>
  );
}
