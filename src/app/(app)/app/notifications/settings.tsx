'use client';

import { useEffect, useState, useTransition } from 'react';
import { Switch } from '@/components/ui/controls';
import { toast } from '@/components/ui/toast';
import {
  removePushAction,
  savePushAction,
  setAnnouncementEmailsAction,
} from '@/server/actions/notifications';

const toKey = (b64: string) => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/** FR-APP-016: push on this device; FR-NOTIF-013: announcement emails on/off. */
export function NotificationSettings({
  vapidKey,
  announcementEmails,
}: {
  vapidKey: string | null;
  announcementEmails: boolean;
}) {
  const [push, setPush] = useState<'unsupported' | 'denied' | 'on' | 'off'>('off');
  const [emails, setEmails] = useState(announcementEmails);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!vapidKey || !('serviceWorker' in navigator) || !('PushManager' in window))
      return setPush('unsupported');
    if (Notification.permission === 'denied') return setPush('denied');
    navigator.serviceWorker.ready
      .then((r) => r.pushManager.getSubscription())
      .then((s) => setPush(s ? 'on' : 'off'))
      .catch(() => {});
  }, [vapidKey]);

  const togglePush = (on: boolean) =>
    start(async () => {
      try {
        const reg = await navigator.serviceWorker.ready;
        if (on) {
          if ((await Notification.requestPermission()) !== 'granted') return setPush('denied');
          const sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: toKey(vapidKey ?? ''),
          });
          const res = await savePushAction(sub.toJSON());
          if (!res.ok) throw new Error(res.error);
          setPush('on');
          toast('Notifications are on for this device.');
        } else {
          const sub = await reg.pushManager.getSubscription();
          if (sub) {
            await removePushAction(sub.endpoint);
            await sub.unsubscribe();
          }
          setPush('off');
        }
      } catch {
        toast('Couldn’t change notifications on this device.', 'error');
      }
    });

  return (
    <div className="flex flex-col gap-3">
      <Switch
        id="push-on"
        label="Notifications on this device"
        description={
          push === 'unsupported'
            ? 'This browser can’t show notifications. On iPhone, add the app to your home screen first.'
            : push === 'denied'
              ? 'Blocked in your browser settings. Allow notifications for this site there, then come back.'
              : 'New enquiries, approvals and LT updates, even when the app is closed.'
        }
        checked={push === 'on'}
        disabled={pending || push === 'unsupported' || push === 'denied'}
        onChange={(e) => togglePush(e.target.checked)}
      />
      <Switch
        id="ann-emails"
        label="Announcement emails"
        description="Chapter announcements by email. Enquiry, membership and security emails always arrive."
        checked={emails}
        onChange={(e) => {
          const on = e.target.checked;
          setEmails(on);
          start(async () => {
            if (!(await setAnnouncementEmailsAction(on)).ok) setEmails(!on);
          });
        }}
      />
    </div>
  );
}
