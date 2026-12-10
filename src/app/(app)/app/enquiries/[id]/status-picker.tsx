'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { SegmentedControl } from '@/components/ui/controls';
import { toast } from '@/components/ui/toast';
import { setLeadStatusAction } from '@/server/actions/enquiries';

export function StatusPicker({ id, status }: { id: number; status: 'new' | 'contacted' | 'converted' }) {
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [, start] = useTransition();
  return (
    <SegmentedControl
      label="Lead status"
      value={value}
      block
      onChange={(next) => {
        const prev = value;
        setValue(next);
        start(async () => {
          const res = await setLeadStatusAction(id, next);
          if (res.ok) router.refresh();
          else {
            setValue(prev);
            toast(res.error ?? 'Couldn’t save', 'error');
          }
        });
      }}
      options={[
        { value: 'new', label: 'New' },
        { value: 'contacted', label: 'Contacted' },
        { value: 'converted', label: 'Converted' },
      ]}
    />
  );
}
