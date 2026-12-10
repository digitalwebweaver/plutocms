'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/controls';
import { Field, Input, Select } from '@/components/ui/field';
import type { ActionState } from '@/server/actions/members';

export type MemberFormValues = {
  name: string;
  businessName: string;
  email: string;
  mobile: string;
  categoryId: number | null;
  city: string;
  registeredOn: string;
};

/** Create and edit a member (FR-MEM-001). One calm column on phones, two from 640px. */
export function MemberForm({
  action,
  categories,
  values,
  submitLabel,
  showInvite,
  emailLocked,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  categories: { id: number; name: string }[];
  values?: Partial<MemberFormValues>;
  submitLabel: string;
  showInvite?: boolean;
  emailLocked?: boolean;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      {state.error && (
        <p role="alert" className="rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
          {state.error}
        </p>
      )}
      {state.ok && state.message && (
        <p
          role="status"
          className="rounded-input bg-success-soft px-4 py-3 text-sm font-semibold text-success"
        >
          {state.message}
        </p>
      )}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field id="m-name" label="Full name" error={fe.name}>
          <Input
            id="m-name"
            name="name"
            icon="user"
            autoComplete="off"
            defaultValue={values?.name}
            invalid={!!fe.name}
          />
        </Field>
        <Field id="m-business" label="Business name" error={fe.businessName}>
          <Input
            id="m-business"
            name="businessName"
            icon="briefcase"
            defaultValue={values?.businessName}
            invalid={!!fe.businessName}
          />
        </Field>
        <Field
          id="m-email"
          label="Email"
          error={fe.email}
          hint={
            emailLocked
              ? 'The member changes their login email from their Security page.'
              : 'The invite and login go to this address.'
          }
        >
          <Input
            id="m-email"
            name="email"
            type="email"
            icon="mail"
            autoComplete="off"
            defaultValue={values?.email}
            readOnly={emailLocked}
            invalid={!!fe.email}
          />
        </Field>
        <Field id="m-mobile" label="Mobile" optional error={fe.mobile} hint="Can also be used to log in.">
          <Input
            id="m-mobile"
            name="mobile"
            type="tel"
            inputMode="tel"
            icon="phone"
            placeholder="+91"
            defaultValue={values?.mobile}
            invalid={!!fe.mobile}
          />
        </Field>
        <Field id="m-category" label="Business category" optional error={fe.categoryId}>
          <Select
            id="m-category"
            name="categoryId"
            defaultValue={values?.categoryId ?? ''}
            invalid={!!fe.categoryId}
          >
            <option value="">Choose a category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="m-city" label="City" optional error={fe.city}>
          <Input
            id="m-city"
            name="city"
            icon="pin"
            defaultValue={values?.city ?? 'Vadodara'}
            invalid={!!fe.city}
          />
        </Field>
        <Field id="m-registered" label="Joined the chapter on" optional error={fe.registeredOn}>
          <Input
            id="m-registered"
            name="registeredOn"
            type="date"
            defaultValue={values?.registeredOn}
            invalid={!!fe.registeredOn}
          />
        </Field>
      </div>
      {showInvite && (
        <Checkbox
          id="m-invite"
          name="invite"
          defaultChecked
          label="Email the invite now"
          description="They get a link to set their password. You can also send it later."
        />
      )}
      <div>
        <Button type="submit" loading={pending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
