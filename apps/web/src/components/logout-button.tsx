'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { send } from '@/lib/api';

export function LogoutButton() {
  const router = useRouter();
  const [error, setError] = useState('');

  async function logout() {
    const result = await send('POST', '/auth/logout');
    if (!result.ok) {
      setError(result.message);
      return;
    }
    router.replace('/login');
    router.refresh();
  }

  return (
    <div className="flex items-center gap-3">
      <span role="alert" className="text-sm text-red-300">
        {error}
      </span>
      <Button variant="outline" size="sm" onClick={() => void logout()}>
        Sign out
      </Button>
    </div>
  );
}
