'use client';

import { AlertCircle, Calendar, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  classifyUrgency,
  diffDaysIso,
  formatCountdownLabel,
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
import { CYCLE_LABEL_MAP, STATUS_BADGE_MAP, URGENCY_BADGE_MAP } from './ui-helpers';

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="subscription-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h2 id="subscription-modal-title" className="text-lg font-semibold text-slate-900">
              {isEditMode ? `Edit Subscription — ${editing?.name}` : 'Record New Subscription'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              All inputs are validated on both client and server before persisting.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5 px-6 py-5">
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{serverError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="sub-name" className="block text-xs font-semibold text-slate-700">
                Software Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="sub-name"
                name="name"
                type="text"
                value={form.name}
                onChange={(e) => {
                  setForm((p) => ({ ...p, name: e.target.value }));
                  clearFieldError('name');
                }}
                placeholder="e.g. Sentry Business"
                className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-sm text-slate-900 outline-none transition-shadow focus:ring-2 ${
                  fieldErrors.name
                    ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-200'
                    : 'border-slate-300 bg-white focus:border-indigo-500 focus:ring-indigo-100'
                }`}
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.name}</p>
              )}
            </div>

            <div>
              <label htmlFor="sub-vendor" className="block text-xs font-semibold text-slate-700">
                Vendor <span className="text-rose-500">*</span>
              </label>
              <input
                id="sub-vendor"
                name="vendor"
                type="text"
                value={form.vendor}
                onChange={(e) => {
                  setForm((p) => ({ ...p, vendor: e.target.value }));
                  clearFieldError('vendor');
                }}
                placeholder="e.g. Functional Software Inc."
                className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-sm text-slate-900 outline-none transition-shadow focus:ring-2 ${
                  fieldErrors.vendor
                    ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-200'
                    : 'border-slate-300 bg-white focus:border-indigo-500 focus:ring-indigo-100'
                }`}
              />
              {fieldErrors.vendor && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.vendor}</p>
              )}
            </div>

            <div>
              <label htmlFor="sub-category" className="block text-xs font-semibold text-slate-700">
                Category <span className="text-rose-500">*</span>
              </label>
              <select
                id="sub-category"
                name="category"
                value={form.category}
                onChange={(e) => {
                  setForm((p) => ({ ...p, category: e.target.value as SubscriptionCategory }));
                  clearFieldError('category');
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              >
                {SUBSCRIPTION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {fieldErrors.category && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.category}</p>
              )}
            </div>

            <div>
              <label htmlFor="sub-cycle" className="block text-xs font-semibold text-slate-700">
                Billing Cycle <span className="text-rose-500">*</span>
              </label>
              <select
                id="sub-cycle"
                name="billingCycle"
                value={form.billingCycle}
                onChange={(e) => {
                  setForm((p) => ({ ...p, billingCycle: e.target.value as BillingCycle }));
                  clearFieldError('billingCycle');
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              >
                {BILLING_CYCLES.map((cycle) => (
                  <option key={cycle} value={cycle}>
                    {CYCLE_LABEL_MAP[cycle]}
                  </option>
                ))}
              </select>
              {fieldErrors.billingCycle && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {fieldErrors.billingCycle}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="sub-cost" className="block text-xs font-semibold text-slate-700">
                Billing Cost <span className="text-rose-500">*</span>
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
                  className="w-24 shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-medium text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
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
                  onChange={(e) => {
                    setForm((p) => ({ ...p, costInput: e.target.value }));
                    clearFieldError('cost');
                  }}
                  placeholder="0.00"
                  className={`tabular-nums w-full rounded-lg border px-3 py-2 text-sm text-slate-900 outline-none transition-shadow focus:ring-2 ${
                    fieldErrors.cost
                      ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-200'
                      : 'border-slate-300 bg-white focus:border-indigo-500 focus:ring-indigo-100'
                  }`}
                />
              </div>
              {fieldErrors.cost && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.cost}</p>
              )}
            </div>

            <div>
              <label htmlFor="sub-seats" className="block text-xs font-semibold text-slate-700">
                Licensed Seats <span className="text-rose-500">*</span>
              </label>
              <input
                id="sub-seats"
                name="seats"
                type="number"
                step="1"
                value={form.seatsInput}
                onChange={(e) => {
                  setForm((p) => ({ ...p, seatsInput: e.target.value }));
                  clearFieldError('seats');
                }}
                placeholder="10"
                className={`tabular-nums mt-1.5 w-full rounded-lg border px-3 py-2 text-sm text-slate-900 outline-none transition-shadow focus:ring-2 ${
                  fieldErrors.seats
                    ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-200'
                    : 'border-slate-300 bg-white focus:border-indigo-500 focus:ring-indigo-100'
                }`}
              />
              {fieldErrors.seats && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.seats}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="sub-renewal-date"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Renewal Date <span className="text-rose-500">*</span>
                </label>
                {previewDays !== null && previewUrgency && (
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${URGENCY_BADGE_MAP[previewUrgency].className}`}
                  >
                    {formatCountdownLabel(previewDays, form.status)}
                  </span>
                )}
              </div>
              <div className="relative mt-1.5">
                <Calendar className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  id="sub-renewal-date"
                  name="renewalDate"
                  type="date"
                  value={form.renewalDate}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, renewalDate: e.target.value }));
                    clearFieldError('renewalDate');
                  }}
                  className={`tabular-nums w-full rounded-lg border py-2 pl-9 pr-3 text-sm text-slate-900 outline-none transition-shadow focus:ring-2 ${
                    fieldErrors.renewalDate
                      ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-200'
                      : 'border-slate-300 bg-white focus:border-indigo-500 focus:ring-indigo-100'
                  }`}
                />
              </div>
              {fieldErrors.renewalDate && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {fieldErrors.renewalDate}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="sub-status" className="block text-xs font-semibold text-slate-700">
                Status <span className="text-rose-500">*</span>
              </label>
              <select
                id="sub-status"
                name="status"
                value={form.status}
                onChange={(e) => {
                  setForm((p) => ({ ...p, status: e.target.value as SubscriptionStatus }));
                  clearFieldError('status');
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              >
                {SUBSCRIPTION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_BADGE_MAP[st].label}
                  </option>
                ))}
              </select>
              {fieldErrors.status && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.status}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="sub-department"
                className="block text-xs font-semibold text-slate-700"
              >
                Department <span className="text-rose-500">*</span>
              </label>
              <input
                id="sub-department"
                name="department"
                type="text"
                value={form.department}
                onChange={(e) => {
                  setForm((p) => ({ ...p, department: e.target.value }));
                  clearFieldError('department');
                }}
                placeholder="e.g. Platform Engineering"
                className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-sm text-slate-900 outline-none transition-shadow focus:ring-2 ${
                  fieldErrors.department
                    ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-200'
                    : 'border-slate-300 bg-white focus:border-indigo-500 focus:ring-indigo-100'
                }`}
              />
              {fieldErrors.department && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {fieldErrors.department}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="sub-owner" className="block text-xs font-semibold text-slate-700">
                Internal Owner <span className="text-rose-500">*</span>
              </label>
              <input
                id="sub-owner"
                name="ownerName"
                type="text"
                value={form.ownerName}
                onChange={(e) => {
                  setForm((p) => ({ ...p, ownerName: e.target.value }));
                  clearFieldError('ownerName');
                }}
                placeholder="e.g. Nadia Chen"
                className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-sm text-slate-900 outline-none transition-shadow focus:ring-2 ${
                  fieldErrors.ownerName
                    ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-200'
                    : 'border-slate-300 bg-white focus:border-indigo-500 focus:ring-indigo-100'
                }`}
              />
              {fieldErrors.ownerName && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {fieldErrors.ownerName}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div>
              <label
                htmlFor="sub-auto-renew"
                className="text-sm font-medium text-slate-800"
              >
                Automatic Renewal Enabled
              </label>
              <p className="text-xs text-slate-500">
                Turn off if manual procurement sign-off is required before renewal.
              </p>
            </div>
            <input
              id="sub-auto-renew"
              name="autoRenew"
              type="checkbox"
              checked={form.autoRenew}
              onChange={(e) => setForm((p) => ({ ...p, autoRenew: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="sub-notes" className="block text-xs font-semibold text-slate-700">
                Procurement / License Notes
              </label>
              <span className="text-[11px] text-slate-400">{form.notes.length}/500</span>
            </div>
            <textarea
              id="sub-notes"
              name="notes"
              rows={2}
              value={form.notes}
              onChange={(e) => {
                setForm((p) => ({ ...p, notes: e.target.value }));
                clearFieldError('notes');
              }}
              placeholder="Optional license tier notes, contract references, or renewal reminders..."
              className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-sm text-slate-900 outline-none transition-shadow focus:ring-2 ${
                fieldErrors.notes
                  ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-200'
                  : 'border-slate-300 bg-white focus:border-indigo-500 focus:ring-indigo-100'
              }`}
            />
            {fieldErrors.notes && (
              <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.notes}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:opacity-60"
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
        </form>
      </div>
    </div>
  );
}
