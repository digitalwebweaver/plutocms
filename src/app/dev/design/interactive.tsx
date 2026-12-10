'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/controls';
import { Field, Input } from '@/components/ui/field';
import { BottomSheet, Dialog } from '@/components/ui/overlay';
import { Toaster, toast } from '@/components/ui/toast';

export function InteractiveDemo() {
  const [period, setPeriod] = useState<'7' | '30' | '90'>('30');
  const [sheet, setSheet] = useState(false);
  const [dialog, setDialog] = useState(false);
  return (
    <div className="flex flex-col gap-5">
      <SegmentedControl
        label="Period"
        value={period}
        onChange={setPeriod}
        options={[
          { value: '7', label: '7 days' },
          { value: '30', label: '30 days' },
          { value: '90', label: '90 days' },
        ]}
      />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setSheet(true)}>
          Open bottom sheet
        </Button>
        <Button variant="secondary" onClick={() => setDialog(true)}>
          Open dialog
        </Button>
        <Button variant="ghost" onClick={() => toast('Changes saved')}>
          Success toast
        </Button>
        <Button variant="ghost" onClick={() => toast('Could not save. Try again.', 'error')}>
          Error toast
        </Button>
      </div>

      <BottomSheet
        open={sheet}
        onClose={() => setSheet(false)}
        title="Add a service"
        description="Shown as a card on your page."
        footer={
          <Button block onClick={() => (setSheet(false), toast('Service added'))}>
            Add service
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <Field id="svc-title" label="Service name">
            <Input id="svc-title" placeholder="e.g. Office interiors" />
          </Field>
          <Field id="svc-price" label="Price" optional hint="Leave empty to show “Price on request”.">
            <Input id="svc-price" inputMode="numeric" placeholder="₹" />
          </Field>
        </div>
      </BottomSheet>

      <Dialog
        open={dialog}
        onClose={() => setDialog(false)}
        title="Publish your page?"
        description="Your changes go live at lvbpluto.com/shah-interiors."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(false)}>
              Cancel
            </Button>
            <Button onClick={() => (setDialog(false), toast('Page published'))}>Publish</Button>
          </>
        }
      >
        <p className="text-sm text-muted">You can restore any of your last 10 versions later.</p>
      </Dialog>
      <Toaster />
    </div>
  );
}
