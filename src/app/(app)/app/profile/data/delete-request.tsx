'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Dialog } from '@/components/ui/overlay';
import { toast } from '@/components/ui/toast';
import { requestDeletionAction } from '@/server/actions/members';

export function DeleteRequest() {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();
  if (sent)
    return (
      <p role="status" className="rounded-input bg-success-soft px-4 py-3 text-sm font-semibold text-success">
        Request sent. The chapter admin will contact you before anything is deleted.
      </p>
    );
  return (
    <>
      <Button variant="secondary" className="self-start text-danger" onClick={() => setOpen(true)}>
        <Icon name="trash" /> Ask to delete my data
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Ask to delete your data?"
        description="The chapter admin is told and will confirm with you. Your page stays up until then."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={pending}
              onClick={() =>
                start(async () => {
                  const res = await requestDeletionAction();
                  setOpen(false);
                  if (res.ok) setSent(true);
                  else toast(res.error ?? 'Something went wrong', 'error');
                })
              }
            >
              Send request
            </Button>
          </>
        }
      />
    </>
  );
}
