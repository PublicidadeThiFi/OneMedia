import { EmailNotificationsCard } from './EmailNotificationsCard';

export function UserProfileSettings() {
  return (
    <div className="space-y-4">
      <div className="text-sm font-medium text-gray-800">Perfil do usuário</div>
      <EmailNotificationsCard />
    </div>
  );
}
