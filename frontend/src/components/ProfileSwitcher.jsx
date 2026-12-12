import { User as UserIcon } from 'lucide-react';
import { useUser } from './UserContext.jsx';

const roleLabels = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  teacher: 'Teacher',
};

export function ProfileSwitcher() {
  const { currentUser } = useUser();

  if (!currentUser) return null;

  return (
    <div className="flex items-center gap-2 lg:gap-3 px-2 lg:px-4 py-2 bg-white border-2 border-gray-300 rounded-lg">
      <div className="size-8 lg:size-9 bg-red-600 rounded-full flex items-center justify-center flex-shrink-0">
        <UserIcon className="size-4 lg:size-5 text-white" />
      </div>
      <div className="text-left hidden sm:block">
        <div className="text-sm text-black">{currentUser.full_name || currentUser.name || 'User'}</div>
        <div className="text-xs text-gray-500">{roleLabels[currentUser.role] || currentUser.role}</div>
      </div>
    </div>
  );
}