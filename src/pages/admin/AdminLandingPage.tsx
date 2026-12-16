import React, { useEffect, useState } from 'react';
import { CheckCircle2, Plus, Trash2, Upload } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { AdminShell } from '../../components/AdminShell';
import { useSettings } from '../../context/SettingsContext';
import { uploadToCloudinary } from '../../lib/cloudinary';
import { db } from '../../lib/firebase';
import type { FaqItem } from '../../types/banking';

export default function AdminLandingPage() {
  const { landing } = useSettings();

  const [logoUrl, setLogoUrl] = useState(landing.logoUrl || '');
  const [faviconUrl, setFaviconUrl] = useState(landing.faviconUrl || '');
  const [heroHeading, setHeroHeading] = useState(landing.heroHeading);
  const [heroDescription, setHeroDescription] = useState(landing.heroDescription);
  const [aboutUsContent, setAboutUsContent] = useState(landing.aboutUsContent);
  const [contactAddress, setContactAddress] = useState(landing.contactAddress);
  const [contactPhone, setContactPhone] = useState(landing.contactPhone);
  const [contactEmail, setContactEmail] = useState(landing.contactEmail);
  const [companyLinks, setCompanyLinks] = useState(landing.companyLinks);
  const [supportLinks, setSupportLinks] = useState(landing.supportLinks);
  const [faqs, setFaqs] = useState<FaqItem[]>(landing.faqs);

  const [uploading, setUploading] = useState<'logo' | 'favicon' | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setLogoUrl(landing.logoUrl || '');
    setFaviconUrl(landing.faviconUrl || '');
    setHeroHeading(landing.heroHeading);
    setHeroDescription(landing.heroDescription);
    setAboutUsContent(landing.aboutUsContent);
    setContactAddress(landing.contactAddress);
    setContactPhone(landing.contactPhone);
    setContactEmail(landing.contactEmail);
    setCompanyLinks(landing.companyLinks);
    setSupportLinks(landing.supportLinks);
    setFaqs(landing.faqs);
  }, [landing]);

  const handleUploadAsset = async (file: File, kind: 'logo' | 'favicon') => {
    setError('');
    setUploading(kind);
    try {
      const url = await uploadToCloudinary(file, 'branding');
      if (kind === 'logo') setLogoUrl(url);
      else setFaviconUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved('');
    setError('');
    try {
      await setDoc(doc(db, 'settings', 'landing'), {
        logoUrl,
        faviconUrl,
        heroHeading: heroHeading.trim(),
        heroDescription: heroDescription.trim(),
        aboutUsContent: aboutUsContent.trim(),
        contactAddress: contactAddress.trim(),
        contactPhone: contactPhone.trim(),
        contactEmail: contactEmail.trim(),
        companyLinks: companyLinks.filter((l) => l.label.trim()),
        supportLinks: supportLinks.filter((l) => l.label.trim()),
        faqs: faqs.filter((f) => f.question.trim() && f.answer.trim()),
        updatedAt: serverTimestamp(),
      });
      setSaved('Landing page settings published.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save landing settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell title="Landing Page Management">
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

        {/* Branding */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-4">
          <h2 className="font-display text-base font-semibold">Logo & Favicon (Cloudinary)</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
              <p className="text-xs font-semibold">Site Logo</p>
              {logoUrl && (
                <img
                  src={logoUrl}
                  alt="Site Logo"
                  referrerPolicy="no-referrer"
                  className="h-12 object-contain rounded-lg"
                />
              )}
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading === 'logo' ? 'Uploading...' : 'Upload Logo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void handleUploadAsset(f, 'logo');
                  }}
                />
              </label>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
              <p className="text-xs font-semibold">Favicon</p>
              {faviconUrl && (
                <img
                  src={faviconUrl}
                  alt="Site Favicon"
                  referrerPolicy="no-referrer"
                  className="h-10 w-10 object-contain rounded-lg"
                />
              )}
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading === 'favicon' ? 'Uploading...' : 'Upload Favicon'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void handleUploadAsset(f, 'favicon');
                  }}
                />
              </label>
            </div>
          </div>
        </section>

        {/* Hero & About Us */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-4">
          <h2 className="font-display text-base font-semibold">Hero & About Us</h2>
          <div>
            <label className="block text-xs font-medium mb-1">Hero Heading</label>
            <input
              type="text"
              value={heroHeading}
              onChange={(e) => setHeroHeading(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Hero Description</label>
            <textarea
              rows={2}
              value={heroDescription}
              onChange={(e) => setHeroDescription(e.target.value)}
              className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">About Us Content</label>
            <textarea
              rows={3}
              value={aboutUsContent}
              onChange={(e) => setAboutUsContent(e.target.value)}
              className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
        </section>

        {/* Contact & Footer Links */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-4">
          <h2 className="font-display text-base font-semibold">Contact Details & Footer Links</h2>
          <div className="grid sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium mb-1">Address</label>
              <input
                type="text"
                value={contactAddress}
                onChange={(e) => setContactAddress(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Phone</label>
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Email</label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-2">
            <div className="min-w-0 space-y-2">
              <p className="text-xs font-semibold">Company Footer Links</p>
              {companyLinks.map((lnk, idx) => (
                <div key={idx} className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={lnk.label}
                    onChange={(e) => {
                      const next = [...companyLinks];
                      next[idx] = { ...next[idx], label: e.target.value };
                      setCompanyLinks(next);
                    }}
                    placeholder="Label"
                    className="w-full min-w-0 min-h-[38px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  <input
                    type="text"
                    value={lnk.target}
                    onChange={(e) => {
                      const next = [...companyLinks];
                      next[idx] = { ...next[idx], target: e.target.value };
                      setCompanyLinks(next);
                    }}
                    placeholder="#section"
                    className="w-full min-w-0 min-h-[38px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </div>
              ))}
            </div>

            <div className="min-w-0 space-y-2">
              <p className="text-xs font-semibold">Support Footer Links</p>
              {supportLinks.map((lnk, idx) => (
                <div key={idx} className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={lnk.label}
                    onChange={(e) => {
                      const next = [...supportLinks];
                      next[idx] = { ...next[idx], label: e.target.value };
                      setSupportLinks(next);
                    }}
                    placeholder="Label"
                    className="w-full min-w-0 min-h-[38px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  <input
                    type="text"
                    value={lnk.target}
                    onChange={(e) => {
                      const next = [...supportLinks];
                      next[idx] = { ...next[idx], target: e.target.value };
                      setSupportLinks(next);
                    }}
                    placeholder="#section"
                    className="w-full min-w-0 min-h-[38px] px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQs */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold">FAQs</h2>
            <button
              type="button"
              onClick={() => setFaqs((prev) => [...prev, { question: '', answer: '' }])}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add FAQ</span>
            </button>
          </div>
          <div className="space-y-3">
            {faqs.map((faq, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2.5"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={faq.question}
                    onChange={(e) => {
                      const next = [...faqs];
                      next[idx] = { ...next[idx], question: e.target.value };
                      setFaqs(next);
                    }}
                    placeholder="Question"
                    className="min-w-0 flex-1 min-h-[40px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setFaqs((prev) => prev.filter((_, i) => i !== idx))}
                    className="shrink-0 w-9 h-9 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-600 flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={faq.answer}
                  onChange={(e) => {
                    const next = [...faqs];
                    next[idx] = { ...next[idx], answer: e.target.value };
                    setFaqs(next);
                  }}
                  placeholder="Answer"
                  className="w-full p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>
            ))}
          </div>
        </section>

        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto min-h-[48px] px-7 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Publish Landing Changes'}
        </button>
      </form>
    </AdminShell>
  );
}
