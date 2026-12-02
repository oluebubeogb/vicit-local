'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Mail, ShieldCheck } from 'lucide-react';
import { api, setToken, setUser } from '@/lib/api';
import InstallBanner from '@/components/InstallBanner';
import FooterCredit from '@/components/FooterCredit';
import { Notice } from '@/components/ui/Bits';
import { useBrand } from '@/components/BrandProvider';
import { logoSrc } from '@/lib/brand';
import PasswordInput from '@/components/ui/PasswordInput';

export default function LoginPage() {
  const router = useRouter();
  const { brand } = useBrand();
  const login = brand.login || {};
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [forgot, setForgot] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // v35: single agency — the agency crest is the sign-in mark (falls back to the bundled DHQ crest).
  const logo = login.logoUrl || brand.logoUrl || null;
  const showLogo = login.showLogo !== false;
  const logoImg = (logo && logoSrc(logo, { fallback: false, version: brand.assetVersion })) || '/dhq-crest-256.png';
  const watermark = login.watermarkUrl ? logoSrc(login.watermarkUrl, { fallback: false, version: brand.assetVersion }) : null;
  const title = login.title || brand.name || 'Defence Headquarters';
  const headline = login.headline && login.headline !== title ? login.headline : null;
  const mobileStatic = brand.footerCreditMobileMode === 'STATIC';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await api.login(email, password);
      setToken(data.accessToken);
      setUser(data.user);
      if (data.mustChangePassword || data.user?.mustChangePassword) {
        router.replace('/change-password');
        return;
      }
      if (data.user.role === 'SUPER_ADMIN') router.replace('/platform');
      else if (data.user.role === 'GATE') router.replace('/gate');
      else router.replace('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="hero fixed inset-0 z-10 overflow-y-auto overscroll-contain !rounded-none px-5 pb-24 pt-[calc(var(--dhq-stripe-total)+env(safe-area-inset-top)+1.25rem)] lg:px-12">
      {watermark && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={watermark}
            alt=""
            className="max-w-none object-contain"
            style={{
              width: login.watermarkWidth || '70vw',
              height: login.watermarkHeight || '70vh',
              opacity: login.watermarkOpacity ?? 0.08,
            }}
          />
        </span>
      )}

      <div className="relative mx-auto flex min-h-full w-full max-w-6xl flex-col items-center py-6">
        <div className={`relative mx-auto my-auto w-full max-w-sm ${mobileStatic ? '' : 'pb-12'}`}>
        <div className="animate-in mb-6">
          <InstallBanner variant="login" />
        </div>


        {showLogo && (
          <div className="mb-5 flex justify-center">
            <div className="relative">
              <span className="absolute inset-0 animate-pulse-ring rounded-full" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logoImg} alt={title} width={96} height={96} className="animate-float relative h-24 w-24 rounded-full bg-white object-contain p-1 shadow-lg ring-4 ring-white/80" />
            </div>
          </div>
        )}

        <div className="stagger mb-6 flex flex-col items-center text-center">
          <h1 className="text-[26px] font-bold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-on-brand/70">Visitor Access & Exit Control</p>
          {headline && <p className="mt-0.5 text-xs text-on-brand/60">{headline}</p>}
        </div>

        <form onSubmit={handleSubmit} className="animate-in relative overflow-hidden rounded-[28px] border border-white/60 bg-white/95 p-6 text-slate-900 shadow-[0_30px_80px_-30px_rgb(2_6_23/0.7)] ring-1 ring-slate-200/80 backdrop-blur-xl">
          <div className="art-dots !opacity-[0.04]" />
          <h2 className="text-lg font-bold">Welcome back</h2>
          <p className="mb-5 text-sm text-slate-500">Sign in to continue</p>
          <div className="space-y-4">
            <label className="block">
              <span className="label">Email</span>
              <span className="relative block">
                <Mail size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" placeholder="you@dhq.vicit" className="input pl-10" required />
              </span>
            </label>
            <label className="block">
              <span className="label">Password</span>
              <PasswordInput icon={<Lock size={17} />} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="Enter password" required />
            </label>

            {error && <Notice tone="error">{error}</Notice>}

            <button type="submit" disabled={loading} className="btn-primary w-full !py-3.5 text-base">
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-on-brand/40 border-t-on-brand" /> Signing in…
                </>
              ) : (
                'Sign in'
              )}
            </button>
            {/* v35.1: no self-service reset (works offline, no email). Admins reset passwords from Users. */}
            <div className="text-center">
              <button type="button" onClick={() => setForgot((v) => !v)} className="text-sm font-medium text-brand-700 hover:underline">
                Forgot password?
              </button>
              {forgot && <p className="mt-2 rounded-xl bg-sky-50 px-3 py-2 text-sm text-slate-700">Contact your administrator to reset your password.</p>}
            </div>
          </div>
        </form>
        <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-on-brand/60">
          <ShieldCheck size={13} /> Secured, encrypted access
        </p>
        {mobileStatic && <FooterCredit light className="mt-8 !text-on-brand/55" />}
      </div>
      </div>
      {!mobileStatic && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <FooterCredit light className="pointer-events-auto !text-on-brand/55" />
        </div>
      )}
    </div>
  );
}
