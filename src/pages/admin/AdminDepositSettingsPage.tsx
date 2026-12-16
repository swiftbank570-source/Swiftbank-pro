import React, { useEffect, useState } from 'react';
import { CheckCircle2, Upload } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { AdminShell } from '../../components/AdminShell';
import { useSettings } from '../../context/SettingsContext';
import { uploadToCloudinary } from '../../lib/cloudinary';
import { db } from '../../lib/firebase';
import type { CryptoMethodSetting, DepositMethodsSettings } from '../../types/banking';

export default function AdminDepositSettingsPage() {
  const { depositMethods } = useSettings();
  const [form, setForm] = useState<DepositMethodsSettings>(depositMethods);
  const [uploadingKey, setUploadingKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setForm(depositMethods);
  }, [depositMethods]);

  const handleQrUpload = async (
    file: File,
    key: 'btc' | 'usdtTrc20' | 'usdtErc20' | 'usdtBep20',
  ) => {
    setError('');
    setUploadingKey(key);
    try {
      const url = await uploadToCloudinary(file, 'qr_codes');
      setForm((prev) => ({
        ...prev,
        [key]: {
          ...prev[key],
          qrUrl: url,
        },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'QR upload failed.');
    } finally {
      setUploadingKey('');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved('');
    setError('');
    try {
      await setDoc(doc(db, 'settings', 'depositMethods'), {
        bankTransfer: form.bankTransfer,
        card: form.card,
        btc: form.btc,
        usdtTrc20: form.usdtTrc20,
        usdtErc20: form.usdtErc20,
        usdtBep20: form.usdtBep20,
        updatedAt: serverTimestamp(),
      });
      setSaved('Deposit settings saved successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save deposit settings.');
    } finally {
      setSaving(false);
    }
  };

  const renderCryptoSection = (
    key: 'btc' | 'usdtTrc20' | 'usdtErc20' | 'usdtBep20',
    title: string,
  ) => {
    const val: CryptoMethodSetting = form[key];
    return (
      <section
        key={key}
        className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold">{title}</h2>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={val.enabled}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  [key]: { ...prev[key], enabled: e.target.checked },
                }))
              }
              className="w-4 h-4 accent-blue-600"
            />
            <span>Enabled</span>
          </label>
        </div>

        <div className="grid sm:grid-cols-12 gap-4 items-center">
          <div className="min-w-0 sm:col-span-8 space-y-3">
            <div>
              <label className="block text-xs font-medium mb-1">Wallet Address</label>
              <input
                type="text"
                value={val.walletAddress}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    [key]: { ...prev[key], walletAddress: e.target.value },
                  }))
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
              />
            </div>

            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingKey === key ? 'Uploading QR...' : 'Upload QR Image'}</span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void handleQrUpload(f, key);
                }}
              />
            </label>
          </div>

          <div className="sm:col-span-4 flex justify-center sm:justify-end">
            {val.qrUrl ? (
              <img
                src={val.qrUrl}
                alt={`${title} QR`}
                referrerPolicy="no-referrer"
                className="w-28 h-28 rounded-xl object-contain bg-white p-1.5 border border-slate-200"
              />
            ) : (
              <div className="w-28 h-28 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[11px] text-slate-400 text-center p-2">
                No QR uploaded
              </div>
            )}
          </div>
        </div>
      </section>
    );
  };

  return (
    <AdminShell title="Deposit Settings">
      <form onSubmit={handleSave} className="max-w-4xl space-y-6">
        {saved && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 p-4 flex items-center gap-2 text-sm text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{saved}</span>
          </div>
        )}
        {error && (
          <div className="rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-4 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* USA Bank Transfer */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold">USA Bank Transfer</h2>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={form.bankTransfer.enabled}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    bankTransfer: { ...prev.bankTransfer, enabled: e.target.checked },
                  }))
                }
                className="w-4 h-4 accent-blue-600"
              />
              <span>Enabled</span>
            </label>
          </div>

          <div className="grid sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium mb-1">Bank Name</label>
              <input
                type="text"
                value={form.bankTransfer.bankName}
                onChange={(e) =>
                  setForm((p) => ({ ...p, bankTransfer: { ...p.bankTransfer, bankName: e.target.value } }))
                }
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Account Name</label>
              <input
                type="text"
                value={form.bankTransfer.accountName}
                onChange={(e) =>
                  setForm((p) => ({ ...p, bankTransfer: { ...p.bankTransfer, accountName: e.target.value } }))
                }
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Account Number</label>
              <input
                type="text"
                value={form.bankTransfer.accountNumber}
                onChange={(e) =>
                  setForm((p) => ({ ...p, bankTransfer: { ...p.bankTransfer, accountNumber: e.target.value } }))
                }
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Routing Number (ABA)</label>
              <input
                type="text"
                value={form.bankTransfer.routingNumber}
                onChange={(e) =>
                  setForm((p) => ({ ...p, bankTransfer: { ...p.bankTransfer, routingNumber: e.target.value } }))
                }
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SWIFT Code</label>
              <input
                type="text"
                value={form.bankTransfer.swiftCode}
                onChange={(e) =>
                  setForm((p) => ({ ...p, bankTransfer: { ...p.bankTransfer, swiftCode: e.target.value } }))
                }
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Bank Address</label>
              <input
                type="text"
                value={form.bankTransfer.bankAddress}
                onChange={(e) =>
                  setForm((p) => ({ ...p, bankTransfer: { ...p.bankTransfer, bankAddress: e.target.value } }))
                }
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
          </div>
        </section>

        {/* Crypto Sections (Separate settings & QR uploads) */}
        {renderCryptoSection('btc', 'Bitcoin (BTC)')}
        {renderCryptoSection('usdtTrc20', 'USDT TRC20')}
        {renderCryptoSection('usdtErc20', 'USDT ERC20')}
        {renderCryptoSection('usdtBep20', 'USDT BEP20')}

        {/* Credit / Debit Card Deposit */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold">Credit / Debit Card Deposit</h2>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={form.card.enabled}
                onChange={(e) =>
                  setForm((p) => ({ ...p, card: { ...p.card, enabled: e.target.checked } }))
                }
                className="w-4 h-4 accent-blue-600"
              />
              <span>Enabled</span>
            </label>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Payment Instructions</label>
            <textarea
              rows={2}
              value={form.card.instructions}
              onChange={(e) =>
                setForm((p) => ({ ...p, card: { ...p.card, instructions: e.target.value } }))
              }
              className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Checkout Note</label>
            <input
              type="text"
              value={form.card.checkoutNote}
              onChange={(e) =>
                setForm((p) => ({ ...p, card: { ...p.card, checkoutNote: e.target.value } }))
              }
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
        </section>

        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto min-h-[48px] px-7 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Deposit Settings'}
        </button>
      </form>
    </AdminShell>
  );
}
