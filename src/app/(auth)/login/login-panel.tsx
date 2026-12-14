'use client';

import { useState } from 'react';
import { SegmentedControl } from '@/components/ui/controls';
import { CodeForm } from './code-form';
import { LoginForm } from './login-form';

/** Email (or mobile) + password (FR-AUTH-001), or a code by email (FR-AUTH-002, restored D100). */
export function LoginPanel({ next }: { next?: string }) {
  const [mode, setMode] = useState<'password' | 'code'>('password');
  return (
    <div className="flex flex-col gap-6">
      <SegmentedControl
        label="How to log in"
        block
        value={mode}
        onChange={setMode}
        options={[
          { value: 'password', label: 'Password' },
          { value: 'code', label: 'Email me a code' },
        ]}
      />
      {mode === 'password' ? <LoginForm next={next} /> : <CodeForm next={next} />}
    </div>
  );
}
