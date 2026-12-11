'use client';

import { AlertCircle, Calendar, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  calculateNormalizedSpend,
  classifyUrgency,
  diffDaysIso,
  formatCountdownLabel,
  formatCurrency,
  getTodayIsoDate,
} from '@/lib/domain';
import {
  BILLING_CYCLES,
  CURRENCIES,
  SUBSCRIPTION_CATEGORIES,
  SUBSCRIPTION_STATUSES,
  type BillingCycle,
  type Currency,
  type SubscriptionCategory,
  type SubscriptionStatus,
  type SubscriptionWithMetrics,
} from '@/lib/types';
import {
  formatZodErrors,
  isValidCalendarDate,
  subscriptionCreateSchema,
} from '@/lib/validation';
import { CYCLE_LABEL_MAP, STATUS_META, URGENCY_META } from './ui-helpers';
import { useFocusTrap } from './useFocusTrap';

interface SubscriptionModalProps {
  open: boolean;
  editing: SubscriptionWithMetrics | null;
  onClose: () => void;
  onSaved: (saved: SubscriptionWithMetrics, mode: 'create' | 'edit') => void;
}

interface FormState {
  name: string;
  vendor: string;
  category: SubscriptionCategory;
  billingCycle: BillingCycle;
  costInput: string;
  currency: Currency;
  seatsInput: string;
  renewalDate: string;
  status: SubscriptionStatus;
  autoRenew: boolean;
  department: string;
  ownerName: string;
  notes: string;
}

function buildInitialFormState(editing: SubscriptionWithMetrics | null): FormState {
  if (editing) {
    return {
      name: editing.name,
      vendor: editing.vendor,
      category: editing.category,
      billingCycle: editing.billingCycle,
      costInput: String(editing.cost),
      currency: editing.currency,
      seatsInput: String(editing.seats),
      renewalDate: editing.renewalDate,
      status: editing.status,
      autoRenew: editing.autoRenew,
      department: editing.department,
      ownerName: editing.ownerName,
      notes: editing.notes,
    };
  }

  return {
    name: '',
    vendor: '',
    category: 'Engineering',
    billingCycle: 'monthly',
    costInput: '',
    currency: 'USD',
    seatsInput: '10',
    renewalDate: '',
    status: 'active',
    autoRenew: true,
    department: '',
    ownerName: '',
    notes: '',
  };
}

export function SubscriptionModal({
  open,
  editing,
  onClose,
  onSaved,
}: SubscriptionModalProps) {
  const [form, setForm] = useState<FormState>(() => buildInitialFormState(editing));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  useFocusTrap(drawerRef, open);

  useEffect(() => {
    if (open) {
      setForm(buildInitialFormState(editing));
      setFieldErrors({});
      setServerError(null);
      setSubmitting(false);
    }
  }, [open, editing]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const isEditMode = Boolean(editing);

  const dateValidForPreview = isValidCalendarDate(form.renewalDate.trim());
  const previewDays = dateValidForPreview
    ? diffDaysIso(getTodayIsoDate(), form.renewalDate.trim())
    : null;
  const previewUrgency =
    previewDays !== null ? classifyUrgency(previewDays, form.status) : null;

  const numericCostPreview = Number(form.costInput);
  const showCostPreview =
    form.costInput.trim() !== '' &&
    Number.isFinite(numericCostPreview) &&
    numericCostPreview >= 0;
  const normalizedPreview = showCostPreview
    ? calculateNormalizedSpend(numericCostPreview, form.billingCycle)
    : null;

  function clearFieldError(fieldName: string) {
    if (fieldErrors[fieldName]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[fieldName];
        return next;
      });
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);

    const parsedCost =
      form.costInput.trim() === '' ? Number.NaN : Number(form.costInput);
    const parsedSeats =
      form.seatsInput.trim() === '' ? Number.NaN : Number(form.seatsInput);

    const candidatePayload = {
      name: form.name,
      vendor: form.vendor,
      category: form.category,
      billingCycle: form.billingCycle,
      cost: parsedCost,
      currency: form.currency,
      seats: parsedSeats,
      renewalDate: form.renewalDate,
      status: form.status,
      autoRenew: form.autoRenew,
      department: form.department,
      ownerName: form.ownerName,
      notes: form.notes,
    };

    const validation = subscriptionCreateSchema.safeParse(candidatePayload);
    if (!validation.success) {
      setFieldErrors(formatZodErrors(validation.error));
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const endpoint = isEditMode
        ? `/api/subscriptions/${editing!.id}`
        : '/api/subscriptions';
      const method = isEditMode ? 'PATCH' : 'POST';

      const response = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validation.data),
      });

      const payload = (await response.json()) as {
        subscription?: SubscriptionWithMetrics;
        error?: string;
        fieldErrors?: Record<string, string>;
      };

      if (!response.ok || !payload.subscription) {
        if (payload.fieldErrors) {
          setFieldErrors(payload.fieldErrors);
        }
        setServerError(payload.error || 'Unable to save subscription record.');
        setSubmitting(false);
        return;
      }

      onSaved(payload.subscription, isEditMode ? 'edit' : 'create');
    } catch {
      setServerError('Network error while saving subscription. Please try again.');
      setSubmitting(false);
    }
  }

  const inputBaseClass =
    'mt-1.5 w-full rounded-md border px-3 py-2 text-sm text-[#141413] placeholder-[#6F6C65] outline-none transition-colors duration-150 focus:ring-1';
  const inputNormalClass =
    'border-[#D5D2C9] bg-white focus:border-[#141413] focus:ring-[#141413]';
  const inputErrorClass =
    'border-[#BE123C] bg-[#FFF1F2]/50 focus:border-[#BE123C] focus:ring-[#BE123C]';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141413]/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="subscription-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div
        ref={drawerRef}
        tabIndex={-1}
        className="animate-drawer-in flex h-full w-full max-w-[540px] flex-col border-l border-[#E6E4DD] bg-white shadow-2xl outline-none"
      >
        {/* Sticky Drawer Header */}
        <div className="flex items-start justify-between border-b border-[#E6E4DD] px-6 py-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#65625B]">
              {isEditMode ? 'Update Contract' : 'New Ledger Entry'}
            </p>
            <h2
              id="subscription-modal-title"
              className="text-balance mt-0.5 text-lg font-semibold text-[#141413]"
            >
              {isEditMode ? editing?.name : 'Record Software Subscription'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close drawer"
            className="rounded-md p-1.5 text-[#65625B] transition-colors duration-150 hover:bg-[#F2F1EC] hover:text-[#141413] disabled:opacity-50"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {serverError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-3 text-sm text-[#9F1239]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#BE123C]" />
                <span>{serverError}</span>
              </div>
            )}

            {/* Section 1: Software & Ownership */}
            <fieldset className="space-y-4">
              <legend className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57554E]">
                01 · Software &amp; Ownership
              </legend>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="sub-name"
                    className="block text-xs font-medium text-[#141413]"
                  >
                    Software Name <span className="text-[#BE123C]">*</span>
                  </label>
                  <input
                    id="sub-name"
                    name="name"
                    type="text"
                    value={form.name}
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={fieldErrors.name ? 'err-sub-name' : undefined}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, name: e.target.value }));
                      clearFieldError('name');
                    }}
                    placeholder="e.g. Sentry Business"
                    className={`${inputBaseClass} ${
                      fieldErrors.name ? inputErrorClass : inputNormalClass
                    }`}
                  />
                  {fieldErrors.name && (
                    <p id="err-sub-name" className="mt-1 text-xs font-medium text-[#BE123C]">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="sub-vendor"
                    className="block text-xs font-medium text-[#141413]"
                  >
                    Vendor <span className="text-[#BE123C]">*</span>
                  </label>
                  <input
                    id="sub-vendor"
                    name="vendor"
                    type="text"
                    value={form.vendor}
                    aria-invalid={Boolean(fieldErrors.vendor)}
                    aria-describedby={fieldErrors.vendor ? 'err-sub-vendor' : undefined}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, vendor: e.target.value }));
                      clearFieldError('vendor');
                    }}
                    placeholder="e.g. Functional Software Inc."
                    className={`${inputBaseClass} ${
                      fieldErrors.vendor ? inputErrorClass : inputNormalClass
                    }`}
                  />
                  {fieldErrors.vendor && (
                    <p id="err-sub-vendor" className="mt-1 text-xs font-medium text-[#BE123C]">
                      {fieldErrors.vendor}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="sub-category"
                    className="block text-xs font-medium text-[#141413]"
                  >
                    Category <span className="text-[#BE123C]">*</span>
                  </label>
                  <select
                    id="sub-category"
                    name="category"
                    value={form.category}
                    aria-invalid={Boolean(fieldErrors.category)}
                    aria-describedby={fieldErrors.category ? 'err-sub-category' : undefined}
                    onChange={(e) => {
                      setForm((p) => ({
                        ...p,
                        category: e.target.value as SubscriptionCategory,
                      }));
                      clearFieldError('category');
                    }}
                    className={`${inputBaseClass} ${inputNormalClass}`}
                  >
                    {SUBSCRIPTION_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.category && (
                    <p id="err-sub-category" className="mt-1 text-xs font-medium text-[#BE123C]">
                      {fieldErrors.category}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="sub-status"
                    className="block text-xs font-medium text-[#141413]"
                  >
                    Status <span className="text-[#BE123C]">*</span>
                  </label>
                  <select
                    id="sub-status"
                    name="status"
                    value={form.status}
                    aria-invalid={Boolean(fieldErrors.status)}
                    aria-describedby={fieldErrors.status ? 'err-sub-status' : undefined}
                    onChange={(e) => {
                      setForm((p) => ({
                        ...p,
                        status: e.target.value as SubscriptionStatus,
                      }));
                      clearFieldError('status');
                    }}
                    className={`${inputBaseClass} ${inputNormalClass}`}
                  >
                    {SUBSCRIPTION_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.status && (
                    <p id="err-sub-status" className="mt-1 text-xs font-medium text-[#BE123C]">
                      {fieldErrors.status}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="sub-department"
                    className="block text-xs font-medium text-[#141413]"
                  >
                    Department <span className="text-[#BE123C]">*</span>
                  </label>
                  <input
                    id="sub-department"
                    name="department"
                    type="text"
                    value={form.department}
                    aria-invalid={Boolean(fieldErrors.department)}
                    aria-describedby={fieldErrors.department ? 'err-sub-department' : undefined}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, department: e.target.value }));
                      clearFieldError('department');
                    }}
                    placeholder="e.g. Platform Engineering"
                    className={`${inputBaseClass} ${
                      fieldErrors.department ? inputErrorClass : inputNormalClass
                    }`}
                  />
                  {fieldErrors.department && (
                    <p id="err-sub-department" className="mt-1 text-xs font-medium text-[#BE123C]">
                      {fieldErrors.department}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="sub-owner"
                    className="block text-xs font-medium text-[#141413]"
                  >
                    Internal Owner <span className="text-[#BE123C]">*</span>
                  </label>
                  <input
                    id="sub-owner"
                    name="ownerName"
                    type="text"
                    value={form.ownerName}
                    aria-invalid={Boolean(fieldErrors.ownerName)}
                    aria-describedby={fieldErrors.ownerName ? 'err-sub-owner' : undefined}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, ownerName: e.target.value }));
                      clearFieldError('ownerName');
                    }}
                    placeholder="e.g. Nadia Chen"
                    className={`${inputBaseClass} ${
                      fieldErrors.ownerName ? inputErrorClass : inputNormalClass
                    }`}
                  />
                  {fieldErrors.ownerName && (
                    <p id="err-sub-owner" className="mt-1 text-xs font-medium text-[#BE123C]">
                      {fieldErrors.ownerName}
                    </p>
                  )}
                </div>
              </div>
            </fieldset>

            <div className="border-t border-[#E6E4DD]" />

            {/* Section 2: Billing & Renewal Terms */}
            <fieldset className="space-y-4">
              <legend className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57554E]">
                02 · Billing &amp; Renewal Terms
              </legend>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="sub-cost"
                    className="block text-xs font-medium text-[#141413]"
                  >
                    Billing Cost <span className="text-[#BE123C]">*</span>
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <select
                      id="sub-currency"
                      name="currency"
                      aria-label="Currency"
                      value={form.currency}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, currency: e.target.value as Currency }));
                        clearFieldError('currency');
                      }}
                      className="w-20 shrink-0 rounded-md border border-[#D5D2C9] bg-[#FAF9F6] px-2 py-2 text-sm font-medium text-[#141413] outline-none focus:border-[#141413] focus:ring-1 focus:ring-[#141413]"
                    >
                      {CURRENCIES.map((cur) => (
                        <option key={cur} value={cur}>
                          {cur}
                        </option>
                      ))}
                    </select>
                    <input
                      id="sub-cost"
                      name="cost"
                      type="number"
                      step="0.01"
                      value={form.costInput}
                      aria-invalid={Boolean(fieldErrors.cost)}
                      aria-describedby={fieldErrors.cost ? 'err-sub-cost' : undefined}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, costInput: e.target.value }));
                        clearFieldError('cost');
                      }}
                      placeholder="0.00"
                      className={`tabular-nums w-full rounded-md border px-3 py-2 text-sm text-[#141413] placeholder-[#6F6C65] outline-none transition-colors duration-150 focus:ring-1 ${
                        fieldErrors.cost ? inputErrorClass : inputNormalClass
                      }`}
                    />
                  </div>
                  {fieldErrors.cost && (
                    <p id="err-sub-cost" className="mt-1 text-xs font-medium text-[#BE123C]">
                      {fieldErrors.cost}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="sub-cycle"
                    className="block text-xs font-medium text-[#141413]"
                  >
                    Billing Cycle <span className="text-[#BE123C]">*</span>
                  </label>
                  <select
                    id="sub-cycle"
                    name="billingCycle"
                    value={form.billingCycle}
                    aria-invalid={Boolean(fieldErrors.billingCycle)}
                    aria-describedby={fieldErrors.billingCycle ? 'err-sub-cycle' : undefined}
                    onChange={(e) => {
                      setForm((p) => ({
                        ...p,
                        billingCycle: e.target.value as BillingCycle,
                      }));
                      clearFieldError('billingCycle');
                    }}
                    className={`${inputBaseClass} ${inputNormalClass}`}
                  >
                    {BILLING_CYCLES.map((cycle) => (
                      <option key={cycle} value={cycle}>
                        {CYCLE_LABEL_MAP[cycle]}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.billingCycle && (
                    <p id="err-sub-cycle" className="mt-1 text-xs font-medium text-[#BE123C]">
                      {fieldErrors.billingCycle}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="sub-seats"
                    className="block text-xs font-medium text-[#141413]"
                  >
                    Licensed Seats <span className="text-[#BE123C]">*</span>
                  </label>
                  <input
                    id="sub-seats"
                    name="seats"
                    type="number"
                    step="1"
                    value={form.seatsInput}
                    aria-invalid={Boolean(fieldErrors.seats)}
                    aria-describedby={fieldErrors.seats ? 'err-sub-seats' : undefined}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, seatsInput: e.target.value }));
                      clearFieldError('seats');
                    }}
                    placeholder="10"
                    className={`tabular-nums ${inputBaseClass} ${
                      fieldErrors.seats ? inputErrorClass : inputNormalClass
                    }`}
                  />
                  {fieldErrors.seats && (
                    <p id="err-sub-seats" className="mt-1 text-xs font-medium text-[#BE123C]">
                      {fieldErrors.seats}
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="sub-renewal-date"
                      className="block text-xs font-medium text-[#141413]"
                    >
                      Renewal Date <span className="text-[#BE123C]">*</span>
                    </label>
                    {previewDays !== null && previewUrgency && (
                      <span
                        className={`text-[11px] font-medium ${URGENCY_META[previewUrgency].textColor}`}
                      >
                        {formatCountdownLabel(previewDays, form.status)}
                      </span>
                    )}
                  </div>
                  <div className="relative mt-1.5">
                    <Calendar
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3 top-2.5 size-4 text-[#65625B]"
                    />
                    <input
                      id="sub-renewal-date"
                      name="renewalDate"
                      type="date"
                      value={form.renewalDate}
                      aria-invalid={Boolean(fieldErrors.renewalDate)}
                      aria-describedby={fieldErrors.renewalDate ? 'err-sub-renewal-date' : undefined}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, renewalDate: e.target.value }));
                        clearFieldError('renewalDate');
                      }}
                      className={`tabular-nums w-full rounded-md border py-2 pl-9 pr-3 text-sm text-[#141413] outline-none transition-colors duration-150 focus:ring-1 ${
                        fieldErrors.renewalDate ? inputErrorClass : inputNormalClass
                      }`}
                    />
                  </div>
                  {fieldErrors.renewalDate && (
                    <p id="err-sub-renewal-date" className="mt-1 text-xs font-medium text-[#BE123C]">
                      {fieldErrors.renewalDate}
                    </p>
                  )}
                </div>
              </div>

              {normalizedPreview && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E6E4DD] bg-[#FAF9F6] px-3.5 py-2.5 text-xs">
                  <span className="text-[#57554E]">Normalized Run Rate</span>
                  <div className="tabular-nums font-medium text-[#141413]">
                    {formatCurrency(normalizedPreview.monthly, form.currency)}/mo
                    <span className="mx-2 text-[#D5D2C9]">·</span>
                    {formatCurrency(normalizedPreview.annual, form.currency)}/yr
                  </div>
                </div>
              )}
            </fieldset>

            <div className="border-t border-[#E6E4DD]" />

            {/* Section 3: Automation & Notes */}
            <fieldset className="space-y-4">
              <legend className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57554E]">
                03 · Renewal Automation &amp; Notes
              </legend>

              <div className="flex items-center justify-between rounded-md border border-[#E6E4DD] bg-[#FAF9F6] px-3.5 py-3">
                <div>
                  <label
                    htmlFor="sub-auto-renew"
                    className="text-sm font-medium text-[#141413]"
                  >
                    Automatic Renewal
                  </label>
                  <p className="text-pretty text-xs text-[#65625B]">
                    Disable when manual procurement sign-off is required.
                  </p>
                </div>
                <button
                  id="sub-auto-renew"
                  type="button"
                  role="switch"
                  aria-checked={form.autoRenew}
                  onClick={() =>
                    setForm((p) => ({ ...p, autoRenew: !p.autoRenew }))
                  }
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                    form.autoRenew ? 'bg-[#0F766E]' : 'bg-[#D5D2C9]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
                      form.autoRenew ? 'translate-x-4' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="sub-notes"
                    className="block text-xs font-medium text-[#141413]"
                  >
                    Procurement &amp; License Notes
                  </label>
                  <span className="tabular-nums text-[11px] text-[#65625B]">
                    {form.notes.length}/500
                  </span>
                </div>
                <textarea
                  id="sub-notes"
                  name="notes"
                  rows={3}
                  value={form.notes}
                  aria-invalid={Boolean(fieldErrors.notes)}
                  aria-describedby={fieldErrors.notes ? 'err-sub-notes' : undefined}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, notes: e.target.value }));
                    clearFieldError('notes');
                  }}
                  placeholder="Optional tier details, seat policy, or contract notes..."
                  className={`${inputBaseClass} ${
                    fieldErrors.notes ? inputErrorClass : inputNormalClass
                  }`}
                />
                {fieldErrors.notes && (
                  <p id="err-sub-notes" className="mt-1 text-xs font-medium text-[#BE123C]">
                    {fieldErrors.notes}
                  </p>
                )}
              </div>
            </fieldset>
          </div>

          {/* Sticky Drawer Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-[#E6E4DD] bg-[#FAF9F6] px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:justify-between">
            <span className="hidden text-xs text-[#65625B] sm:inline">
              Validated on client &amp; server
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="whitespace-nowrap rounded-md border border-[#D5D2C9] bg-white px-4 py-2 text-sm font-medium text-[#141413] transition-colors hover:bg-[#F2F1EC] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="whitespace-nowrap rounded-md bg-[#141413] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#292825] disabled:opacity-60"
              >
                {submitting
                  ? isEditMode
                    ? 'Saving...'
                    : 'Recording...'
                  : isEditMode
                    ? 'Save Changes'
                    : 'Save Subscription'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
