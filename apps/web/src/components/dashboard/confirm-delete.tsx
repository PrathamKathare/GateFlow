'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/** Deleting cannot be undone, so the user types the name first. */
export function ConfirmDelete({
  name,
  pending,
  onConfirm,
}: {
  name: string;
  pending: boolean;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');

  if (!open) {
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        Delete
      </Button>
    );
  }
  return (
    <div className="w-full space-y-2 rounded-xl border border-red-400/40 p-3">
      <label className="block text-sm">
        This cannot be undone. Type <strong>{name}</strong> to confirm.
        <Input className="mt-2" value={typed} onChange={(e) => setTyped(e.target.value)} />
      </label>
      <div className="flex gap-2">
        <Button size="sm" disabled={pending || typed !== name} onClick={onConfirm}>
          Delete permanently
        </Button>
        <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
