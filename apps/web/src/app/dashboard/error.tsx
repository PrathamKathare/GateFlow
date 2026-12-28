'use client';

import { Button } from '@/components/ui/button';

export default function DashboardError({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="card space-y-3">
      <p>This page could not be loaded. The management API may be unavailable.</p>
      <Button size="sm" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
