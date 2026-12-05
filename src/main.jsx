import React, { useEffect, useRef, useState } from 'react';

import { createRoot } from 'react-dom/client';
import {
  Activity, Moon, Sun, RefreshCw, ArrowRight, ArrowUpRight, CheckCircle2,
  ChevronRight, CircleAlert, CircleHelp, Clock3, CreditCard, Copy, Eye, EyeOff,
  Headphones, Home, LockKeyhole, LogOut,
  Menu, MessageCircle, Plus, Settings2, ShieldCheck, Wallet, X, UserRound, ChartNoAxesCombined, Mail
} from 'lucide-react';
import './styles.css';
import './update.css';
import './dark-mode.css';
import './mobile-polish.css';
import AdvertiserPortal from './AdvertiserPortal.jsx';
import { apiRequest, clearAccessToken, formatDateTime, formatINRFromPaise, getAccessToken, setAccessToken, readApiConfig } from './adsplus-api.js';
import { authClient } from './auth-client.js';
import PhoneOtpLogin from './PhoneOtpLogin.jsx';

// Public user app: any Google account may sign in. Admin API routes retain server-side UID authorization.
const CANONICAL_HOST = 'app.adsplusprof.me';
if (window.location.hostname === 'adsplus-user-app-staging.onrender.com' &&
    window.location.search.includes('canonical=1')) {
  window.location.replace('https://' + CANONICAL_HOST + window.location.pathname + window.location.search.replace(/[?&]canonical=1/, '') + window.location.hash);
}

const NAV = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'earnings', label: 'Earnings', icon: ChartNoAxesCombined },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
  { id: 'profile', label: 'Profile', icon: UserRound },
];

function popTab(button) {
  if (!button || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const el = button.querySelector('[data-nav-content]') || button;
  if (typeof el.animate !== 'function') return;
  el.getAnimations?.().forEach((animation) => animation.cancel());
  el.animate(
    [
      { transform: 'scale(1)' },
      { transform: 'scale(1.15)', offset: 0.4 },
      { transform: 'scale(1)' }
    ],
    {
      duration: 380,
      easing: 'cubic-bezier(.34,1.56,.64,1)'
    }
  );
}

function readExtensionConnectRequest() {
  const prefix = '#adsplus-extension-connect?';
  const hash = window.location.hash || '';
  if (!hash.startsWith(prefix)) return null;

  const params = new URLSearchParams(hash.slice(prefix.length));
  const deviceId = params.get('device_id') || '';
  const installSecret = params.get('install_secret') || '';

  // Remove the one-time handoff secret from the address bar immediately.
  window.history.replaceState(null, '', window.location.pathname + window.location.search);

  if (!/^[a-z0-9][a-z0-9._:-]{7,127}$/i.test(deviceId) ||
      !/^[A-Za-z0-9_-]{32,128}$/.test(installSecret)) {
    return { mode: true, status: 'error', message: 'This extension connection link is invalid. Return to the extension and try again.' };
  }

  return { mode: true, status: 'pending', device_id: deviceId, install_secret: installSecret };
}

function LoginGate({ onGoogleSignIn, onEmailSubmit, onPhoneSignIn, loading, error }) {
  const [mode, setMode] = useState('signin');
  const [method, setMethod] = useState('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const submit = (event) => {
    event.preventDefault();
    onEmailSubmit({ email: email.trim(), password, displayName: displayName.trim(), mode });
  };
  return <div className="owner-lock-screen"><section className="owner-lock-card">
    <img src="/logo-black.png" alt="Ads+" />
    <h1>{mode === 'signup' ? 'Create your Ads+ account' : 'Welcome to Ads+'}</h1>
    <p>Sign in to view your verified earnings, wallet and reward history.</p>
    <button className="google-signin-button" onClick={onGoogleSignIn} disabled={loading}>{loading ? 'Please wait…' : 'Continue with Google'}</button>
    <div className="auth-divider">OR CONTINUE WITH</div>
    <div className="auth-method-toggle">
      <button type="button" aria-pressed={method==='email'} onClick={()=>setMethod('email')}>Email</button>
      <button type="button" aria-pressed={method==='phone'} onClick={()=>setMethod('phone')}>Mobile OTP</button>
    </div>
    {method==='email' ? <form className="auth-email-form" onSubmit={submit}>
      {mode === 'signup' && <label>Full name<input value={displayName} onChange={event => setDisplayName(event.target.value)} autoComplete="name" required minLength={2} /></label>}
      <label>Email address<input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" required /></label>
      <label>Password<input type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={10} /></label>
      <button className="google-signin-button auth-submit" type="submit" disabled={loading}>{loading ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'}</button>
      <button className="auth-mode-toggle" type="button" onClick={() => setMode(mode === 'signup' ? 'signin' : 'signup')}>{mode === 'signup' ? 'Already have an account? Sign in' : 'New to Ads+? Create an account'}</button>
    </form> : <PhoneOtpLogin onAuthenticated={onPhoneSignIn} loading={loading} />}
    {error && <p className="auth-error" role="alert">{error}</p>}
    <small>Secure, verified Ads+ account access. Your AI prompts and responses remain private.</small>
  </section></div>;
}

function App() {
  const [page, setPage] = useState('home');
  const [darkMode, setDarkMode] = useState(() => { try { return window.localStorage.getItem('adsplus.theme') === 'dark'; } catch { return false; } });
  const [showBalances, setShowBalances] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [dashboard, setDashboard] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [payoutIdempotencyKey, setPayoutIdempotencyKey] = useState(() => window.crypto.randomUUID());
  const [backendState, setBackendState] = useState({ status: 'checking', message: 'Checking your Ads+ account…' });
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [extensionConnect, setExtensionConnect] = useState(() => readExtensionConnectRequest() || { mode: false, status: 'idle' });
  const [extensionConnectRetry, setExtensionConnectRetry] = useState(0);
  const mobileTabbarRef = useRef(null);
  const mobileTabbarPillRef = useRef(null);
  const previousMobileNavPositionRef = useRef(null);

  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3600);
  };
  const navigate = (target) => {
    if (target !== page) {
      window.history.pushState(
        { ...(window.history.state || {}), adsPlusPage: target },
        '',
        window.location.pathname + window.location.search
      );
    }
    setPage(target);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const refreshData = () => setRefreshKey((v) => v + 1);

  useEffect(() => {
    // Keep the selected page in each browser-history entry so Android/browser
    // Back returns to the previous tab instead of always jumping Home.
    window.history.replaceState(
      { ...(window.history.state || {}), adsPlusPage: page },
      '',
      window.location.href
    );
    const onPopState = (event) => {
      const previousPage = event.state?.adsPlusPage;
      const knownPages = ['home', 'earnings', 'wallet', 'profile', 'help'];
      setPage(knownPages.includes(previousPage) ? previousPage : 'home');
      setMenuOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // One persistent pill travels between tabs and stretches briefly mid-flight.
  // This also follows browser/Android Back because it is driven by page state.
  useEffect(() => {
    const nav = mobileTabbarRef.current;
    const pill = mobileTabbarPillRef.current;
    if (!nav || !pill) return;

    const findActiveButton = () => [...nav.querySelectorAll('[data-mobile-nav-id]')]
      .find((button) => button.dataset.mobileNavId === page);
    const activeButton = findActiveButton();

    if (!activeButton) {
      pill.getAnimations?.().forEach((animation) => animation.cancel());
      pill.style.opacity = '0';
      previousMobileNavPositionRef.current = null;
      return;
    }

    const navRect = nav.getBoundingClientRect();
    const buttonRect = activeButton.getBoundingClientRect();
    const target = {
      page,
      x: buttonRect.left - navRect.left - nav.clientLeft,
      width: buttonRect.width
    };
    const previous = previousMobileNavPositionRef.current;
    pill.style.opacity = '1';

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (previous && previous.page !== page && !reduceMotion && typeof pill.animate === 'function') {
      const middleX = (previous.x + target.x) / 2;
      const middleWidth = (previous.width + target.width) / 2;
      try {
        const animation = pill.animate([
          { transform: `translateX(${previous.x}px) scaleX(1) scaleY(1)`, width: `${previous.width}px` },
          { offset: 0.38, transform: `translateX(${middleX}px) scaleX(1.16) scaleY(.88)`, width: `${middleWidth}px` },
          { offset: 0.72, transform: `translateX(${target.x}px) scaleX(.94) scaleY(1.06)`, width: `${target.width}px` },
          { transform: `translateX(${target.x}px) scaleX(1) scaleY(1)`, width: `${target.width}px` }
        ], {
          duration: 560,
          easing: 'cubic-bezier(.22, 1, .36, 1)',
          fill: 'both'
        });
        animation.onfinish = () => {
          pill.style.width = `${target.width}px`;
          pill.style.transform = `translateX(${target.x}px)`;
          animation.cancel();
        };
      } catch {
        pill.style.width = `${target.width}px`;
        pill.style.transform = `translateX(${target.x}px)`;
      }
    } else {
      pill.style.width = `${target.width}px`;
      pill.style.transform = `translateX(${target.x}px)`;
    }

    previousMobileNavPositionRef.current = target;

    const syncPillToViewport = () => {
      const resizedButton = findActiveButton();
      if (!resizedButton) return;
      const resizedNavRect = nav.getBoundingClientRect();
      const resizedButtonRect = resizedButton.getBoundingClientRect();
      const resizedTarget = {
        page,
        x: resizedButtonRect.left - resizedNavRect.left - nav.clientLeft,
        width: resizedButtonRect.width
      };
      pill.getAnimations?.().forEach((item) => item.cancel());
      pill.style.width = `${resizedTarget.width}px`;
      pill.style.transform = `translateX(${resizedTarget.x}px)`;
      previousMobileNavPositionRef.current = resizedTarget;
    };
    window.addEventListener('resize', syncPillToViewport);
    window.addEventListener('orientationchange', syncPillToViewport);
    return () => {
      window.removeEventListener('resize', syncPillToViewport);
      window.removeEventListener('orientationchange', syncPillToViewport);
    };
  }, [page]);

  useEffect(() => {
    let active = true;
    authClient.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) throw error;
      const user = data?.user || null;
      setAuthUser(user);
      setAuthLoading(false);
      if (user) { clearAccessToken(); setLoginError(''); refreshData(); }
    }).catch((error) => {
      if (!active) return;
      setLoginError(error?.message || 'Could not restore your Ads+ session.');
      setAuthLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!extensionConnect.mode ||
        extensionConnect.status !== 'pending' ||
        !authUser ||
        authLoading) return;

    let active = true;
    setExtensionConnect((current) => ({ ...current, status: 'linking' }));

    (async () => {
      try {
        const result = await apiRequest('/v1/devices/link', {
          method: 'POST',
          body: {
            device_id: extensionConnect.device_id,
            install_secret: extensionConnect.install_secret
          },
        });
        if (!result?.linked) throw new Error('The extension could not be linked. Please try again.');
        if (active) setExtensionConnect({ mode: true, status: 'connected' });
      } catch (error) {
        if (active) {
          setExtensionConnect((current) => ({
            ...current,
            status: 'error',
            message: error?.message || 'Could not connect the extension. Please try again.'
          }));
        }
      }
    })();

    return () => { active = false; };
  }, [
    extensionConnect.mode,
    extensionConnect.device_id,
    extensionConnect.install_secret,
    authUser,
    authLoading,
    extensionConnectRetry
  ]);

  useEffect(() => {
    const theme = darkMode ? 'dark' : 'light';
    document.documentElement.dataset.adsplusTheme = theme;
    try { window.localStorage.setItem('adsplus.theme', theme); } catch { /* local storage may be disabled */ }
  }, [darkMode]);

  useEffect(() => {
    let active = true;
    (async () => {
      setBackendState({ status: 'checking', message: 'Checking your account…' });
      const config = await readApiConfig(true);
      if (!active) return;
      if (!config.apiBaseUrl) {
        setDashboard(null);
        setBackendState({ status: 'not_configured', message: 'Ads+ account services are temporarily unavailable. Please try again shortly.' });
        return;
      }
      const token = '';
      if (!authUser && !getAccessToken()) {
        setDashboard(null);
        setBackendState({ status: 'signed_out', message: 'Sign in with Google to view your earnings.' });
        return;
      }
      try {
        const [earnings, history, payoutResponse] = await Promise.all([
          apiRequest('/v1/me/earnings', { accessToken: token }),
          apiRequest('/v1/me/earnings/history?limit=50&offset=0', { accessToken: token }),
          apiRequest('/v1/payouts?limit=50&offset=0', { accessToken: token })
        ]);
        if (!active) return;
        const toPaise = (milli) => { try { return (BigInt(milli || 0) / 1000n).toString(); } catch { return '0'; } };
        const entries = (history.items || []).map(item => ({
          id: item.id, type: item.kind, label: item.kind === 'payout' ? 'Payout request' : 'Verified ad reward',
          description: item.kind === 'payout' ? 'Payout request' : 'Verified ad reward',
          created_at: item.created_at, status: item.status, reference: item.reference,
          amount_paise: item.amount_paise ?? toPaise(item.amount_milli_paise)
        }));
        const payoutItems = entries.filter(item => item.type === 'payout');
        setDashboard({
          user: { id: authUser?.id || '', email: authUser?.phoneNumberVerified ? authUser.phoneNumber : authUser?.email || '', display_name: authUser?.name || '' },
          wallet: {
            available_paise: earnings.wallet_balance_paise ?? toPaise(earnings.wallet_balance_milli_paise),
            pending_paise: toPaise(earnings.pending_rewards_milli_paise),
            total_earned_paise: toPaise(earnings.credited_rewards_milli_paise)
          },
          services: { payout_enabled: true },
          recent_activity: entries.slice(0, 8), reward_ledger: entries.filter(item => item.type === 'reward'),
          withdrawals: (payoutResponse.items || []).map(item => ({
            id: item.id, type: 'payout', label: 'Payout request',
            description: 'Payout request', created_at: item.created_at,
            status: item.status, amount_paise: item.amount_paise
          })), earnings
        });
        setBackendState({ status: 'connected', message: 'Your Ads+ account is connected. Your balance and reward history are up to date.' });
      } catch (error) {
        if (!active) return;
        setDashboard(null);
        setBackendState({ status: authUser ? 'error' : 'signed_out', message: error?.message || 'Could not load your earnings. Please refresh and try again.' });
      }
    })();
    return () => { active = false; };
  }, [refreshKey, authUser]);

  const connectAccount = async () => {
    setAuthBusy(true);
    setLoginError('');
    try {
      const result = await authClient.signIn.social({
        provider: 'google',
        callbackURL: window.location.href
      });
      if (result?.error) throw new Error(result.error.message || 'Google sign-in failed.');
    } catch (error) {
      setLoginError(error?.message || 'Google sign-in is not configured yet.');
    } finally {
      setAuthBusy(false);
    }
  };

  const submitEmailAuth = async ({ email, password, displayName, mode }) => {
    setAuthBusy(true);
    setLoginError('');
    try {
      if (mode === 'signup') {
        const result = await authClient.signUp.email({ email, password, name: displayName });
        if (result?.error) throw new Error(result.error.message || 'Could not create your account.');
        setLoginError('Account created. Check your inbox and verify your email before signing in.');
        return;
      }
      const result = await authClient.signIn.email({ email, password });
      if (result?.error) throw new Error(result.error.message || 'Email or password is incorrect.');
      const session = await authClient.getSession();
      const user = session?.data?.user || null;
      if (!user) throw new Error('Sign-in completed but the session could not be restored.');
      clearAccessToken();
      setAuthUser(user);
      setLoginError('');
      refreshData();
      notify('Signed in to Ads+ successfully.');
    } catch (error) {
      setLoginError(error?.message || 'Could not sign in.');
    } finally {
      setAuthBusy(false);
    }
  };

  const submitPhoneAuth = async (user) => {
    clearAccessToken();
    setAuthUser(user);
    setLoginError('');
    refreshData();
    notify('Signed in to Ads+ successfully.');
  };

  const signOut = async () => {
    try {
      await authClient.signOut();
      clearAccessToken();
      setAuthUser(null);
      setDashboard(null);
      setBackendState({ status: 'signed_out', message: 'Your Ads+ account is signed out.' });
      notify('Signed out of Ads+.');
    } catch (error) {
      notify(error?.message || 'Could not sign out.');
    }
  };

  const requestWithdrawal = async ({ amount, upiId }) => {
    const amountText = String(amount ?? '').trim();
    if (!/^\d+(?:\.\d{1,2})?$/.test(amountText)) throw new Error('Enter an amount with up to 2 decimal places.');
    const [whole, fraction = ''] = amountText.split('.');
    const paise = BigInt(whole) * 100n + BigInt(fraction.padEnd(2,'0'));
    if (paise < 2000n) throw new Error('Minimum payout is ₹20.');
    if (!upiId || !upiId.trim()) throw new Error('Enter the payout destination requested by Ads+.');
    let result;
    try {
      result = await apiRequest('/v1/payouts', {
        method: 'POST',
        body: { amount_paise: paise.toString(), upi_id: upiId.trim() },
        headers: { 'Idempotency-Key': payoutIdempotencyKey }
});
    } catch (error) {
      // Definitive 4xx rejection: rotate for the next corrected request.
      // Network/5xx errors remain ambiguous, so retain the key for retry.
      if (Number.isInteger(error.status) && error.status < 500) {
        setPayoutIdempotencyKey(window.crypto.randomUUID());
      }
      throw error;
    }
    setPayoutIdempotencyKey(window.crypto.randomUUID());
    refreshData();
    return result;
  };

  if (authLoading) return <div className="owner-lock-screen"><div className="owner-lock-card"><LockKeyhole size={26}/><h1>Ads+</h1><p>Checking your Google sign-in…</p></div></div>;

  if (extensionConnect.mode) {
    const title = extensionConnect.status === 'connected'
      ? 'Extension connected'
      : extensionConnect.status === 'linking'
        ? 'Connecting this PC'
        : 'Connect your Ads+ Extension';
    let message = 'Sign in with the same Google account you use in the Ads+ app on your phone.';
    if (extensionConnect.status === 'connected') {
      message = 'This browser extension is now linked to ' + (authUser?.email || 'your Ads+ account') + '. Verified rewards will sync to the same account you use on your phone.';
    } else if (extensionConnect.status === 'linking') {
      message = 'Securely linking this extension to your signed-in Google account…';
    } else if (extensionConnect.status === 'error') {
      message = extensionConnect.message || 'The connection could not be completed. Please try again.';
    }

    return <div className="owner-lock-screen"><div className="owner-lock-card">
      <img src="/logo-black.png" alt="Ads+" />
      <h1>{title}</h1>
      <p>{message}</p>
      {extensionConnect.status === 'connected' ? (
        <button className="google-signin-button" onClick={() => window.close()}>Done</button>
      ) : extensionConnect.status === 'linking' ? (
        <small>Keep this page open until the connection finishes.</small>
      ) : !authUser ? (
        <button className="google-signin-button" onClick={connectAccount}>Continue with Google</button>
      ) : extensionConnect.status === 'error' && extensionConnect.install_secret ? (
        <button className="google-signin-button" onClick={() => { setExtensionConnectRetry((value) => value + 1); setExtensionConnect((current) => ({ ...current, status: 'pending', message: '' })); }}>Try again</button>
      ) : null}
      <button className="extension-connect-cancel" onClick={() => setExtensionConnect({ mode: false, status: 'idle' })}>Cancel</button>
    </div></div>;
  }

  if (!authUser) return <><LoginGate onGoogleSignIn={connectAccount} onEmailSubmit={submitEmailAuth} onPhoneSignIn={submitPhoneAuth} loading={authBusy} error={loginError} /><FeedbackWidget /></>;

  const profile = dashboard?.user || dashboard?.profile || {};
  const navItems = NAV;
  const statusLabel = ({ checking: 'CHECKING', not_configured: 'SETUP NEEDED', signed_out: 'SIGN IN REQUIRED', connected: 'CONNECTED', error: 'CONNECTION ERROR' })[backendState.status] || 'ACCOUNT STATUS';
  return <div className={`app-shell ${darkMode ? 'theme-dark' : 'theme-light'}`}>
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
      <button className="brand" onClick={() => navigate('home')} aria-label="Ads+ home">
        <span className="brand-mark adsplus-brand-mark"><img className="adsplus-logo-image adsplus-logo-light" src="/logo-black.png" alt="Ads+ logo" onError={(event) => { event.currentTarget.style.display = 'none'; event.currentTarget.parentElement?.classList.add('logo-missing'); }} /><img className="adsplus-logo-image adsplus-logo-dark" src="/logo-white.png" alt="" aria-hidden="true" onError={(event) => { event.currentTarget.style.display = 'none'; event.currentTarget.parentElement?.classList.add('logo-missing'); }} /><span className="brand-logo-fallback">A<span>+</span></span></span>
        <span className="brand-copy"><strong>Ads<span>+</span></strong></span>
      </button>
      
      <nav className="side-nav" aria-label="Main navigation">{navItems.map((item) => {
        const Icon = item.icon;
        return <button key={item.id} className={`nav-item ${page === item.id ? 'selected' : ''}`} onClick={() => navigate(item.id)}><Icon size={18} /><span>{item.label}</span>{page === item.id && <span className="nav-dot" />}</button>;
      })}</nav>
      <div className="sidebar-spacer" />
      <button className="text-link sidebar-help-link" onClick={() => navigate('help')}><Headphones size={16} /> Help centre</button>
      <div className="side-user"><div className="avatar">{String(authUser?.name || profile.display_name || profile.name || 'A').slice(0,1).toUpperCase()}</div><div className="side-user-copy"><strong>{authUser?.name || profile.display_name || profile.name || 'Ads+ account'}</strong><small>{profile.email || (backendState.status === 'connected' ? 'Connected' : 'Not connected')}</small></div><button className="icon-quiet" onClick={() => navigate('profile')} aria-label="Open profile"><ChevronRight size={16} /></button></div>
    </aside>
    {menuOpen && <button className="scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
    <div className="main-column">
      <header className="topbar"><div className="topbar-left"><button className="mobile-menu icon-quiet" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? 'Close menu' : 'Open menu'}>{menuOpen ? <X size={21} /> : <Menu size={21} />}</button><div className="breadcrumb"><strong>{pageLabel(page)}</strong></div></div><div className="topbar-actions"><button type="button" className={`theme-toggle ${darkMode ? 'is-dark' : 'is-light'}`} role="switch" aria-checked={darkMode} aria-label={darkMode ? 'Turn dark mode off' : 'Turn dark mode on'} title={darkMode ? 'Dark mode: on' : 'Dark mode: off'} onClick={() => setDarkMode((value) => !value)}><span className="theme-toggle-icon">{darkMode ? <Sun size={17} /> : <Moon size={17} />}</span><span className="theme-toggle-label">Dark mode</span><span className="theme-switch-track"><span className="theme-switch-thumb" /></span></button><button type="button" className={`refresh-btn icon-quiet ${backendState.status === 'checking' ? 'is-refreshing' : ''}`} aria-label="Refresh account information" title="Refresh account information" onClick={refreshData}><RefreshCw size={18} /></button><button className="top-avatar" onClick={() => navigate('profile')} aria-label="Your profile">{String(profile.display_name || profile.name || 'A').slice(0,1).toUpperCase()}</button></div></header>
      <main className="page-content">
        {page === 'home' && <HomePage navigate={navigate} dashboard={dashboard} backendState={backendState} showBalances={showBalances} setShowBalances={setShowBalances} />}
        {page === 'earnings' && <EarningsPage navigate={navigate} dashboard={dashboard} backendState={backendState} />}
        {page === 'wallet' && <WalletPage notify={notify} dashboard={dashboard} backendState={backendState} onWithdraw={requestWithdrawal} showBalances={showBalances} setShowBalances={setShowBalances} />}
        {page === 'profile' && <ProfilePage navigate={navigate} notify={notify} dashboard={dashboard} backendState={backendState} authUser={authUser} authLoading={authLoading} onConnect={connectAccount} onSignOut={signOut} />}
        {page === 'help' && <HelpPage notify={notify} />}
      </main>
      
    </div>
    <nav ref={mobileTabbarRef} className="mobile-tabbar" aria-label="Mobile navigation">
      <span ref={mobileTabbarPillRef} className="mobile-tabbar-indicator" aria-hidden="true" />
      {NAV.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            data-mobile-nav-id={item.id}
            aria-current={page === item.id ? 'page' : undefined}
            className={page === item.id ? 'current' : ''}
            onClick={(event) => {
              popTab(event.currentTarget);
              navigate(item.id);
            }}
          >
            <span className="mobile-tab-content" data-nav-content>
              <Icon size={19} />
              <span>{item.label}</span>
            </span>
          </button>
        );
      })}
    </nav>
    <FeedbackWidget />
    {toast && <div className="toast" role="status"><CheckCircle2 size={17} />{toast}</div>}
  </div>;
}

function pageLabel(page) { return ({ home: 'Overview', earnings: 'Earnings', wallet: 'Wallet', profile: 'Profile', help: 'Help centre' })[page] || 'Overview'; }
function PageHeading({ title, subtitle, action }) { return <div className="page-heading"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action && <div className="heading-action">{action}</div>}</div>; }
function SweetEmptyBox({ icon: Icon = Activity, title }) {
  return <div className="sweet-empty-box" role="status">
    <span className="sweet-empty-icon"><Icon size={20} /></span>
    <strong>{title}</strong>
  </div>;
}

function ActivityList({ items, emptyTitle }) {
  if (!Array.isArray(items) || items.length === 0) return <SweetEmptyBox title={emptyTitle} />;
  return <div className="activity-list">{items.map((item, index) => <div className="activity-row" key={item.id || `${item.created_at || 'event'}-${index}`}><span className="activity-icon"><Activity size={16} /></span><div className="activity-copy"><strong>{item.label || item.description || item.type || 'Verified Ads+ activity'}</strong><small>{formatDateTime(item.created_at || item.createdAt)}</small></div><strong className="activity-amount">{formatINRFromPaise(item.amount_paise)}</strong></div>)}</div>;
}
function countLabel(value) { return value === null || value === undefined || !Number.isFinite(Number(value)) ? '—' : new Intl.NumberFormat('en-IN').format(Number(value)); }

function HomePage({ navigate, dashboard, backendState, showBalances, setShowBalances }) {
  const connected = backendState.status === 'connected' && Boolean(dashboard);
  const wallet = dashboard?.wallet || {};
  const activity = Array.isArray(dashboard?.recent_activity) ? dashboard.recent_activity : [];
  return <>
    <PageHeading
      title="Welcome to Ads+."
      subtitle={connected ? 'Your Ads+ account is up to date.' : 'Sign in to view your verified Ads+ account and earnings.'}
      action={<span className="profile-status"><span className={`status-point ${connected ? 'status-point-on' : ''}`} /> {connected ? 'Account connected' : backendState.status === 'error' ? 'Connection error' : 'Sign in required'}</span>}
    />
    <section className="wallet-hero">
      <div className="wallet-hero-top"><span className="hero-kicker"><Wallet size={15} /> AVAILABLE BALANCE</span><button type="button" className="balance-visibility-toggle hero-eye" onClick={() => setShowBalances(value => !value)} aria-label={showBalances ? 'Hide balances' : 'Show balances'} aria-pressed={!showBalances} title={showBalances ? 'Hide balances' : 'Show balances'}>{showBalances ? <Eye size={17} /> : <EyeOff size={17} />}</button></div>
      <div className="hero-amount">{showBalances ? formatINRFromPaise(connected ? wallet.available_paise : undefined) : '••••••'}</div>
      <div className="hero-under">{connected ? 'Available balance' : 'Sign in to view your available balance'}</div>
      <div className="hero-rule" />
      <div className="hero-bottom">
        <div><small>Total earned</small><strong>{showBalances ? formatINRFromPaise(connected ? wallet.total_earned_paise : undefined) : '••••••'}</strong></div>
        <div><small>Pending rewards</small><strong>{showBalances ? formatINRFromPaise(connected ? wallet.pending_paise : undefined) : '••••••'}</strong></div>
        <button className="hero-button" onClick={() => navigate('wallet')}>Wallet <ArrowUpRight size={16} /></button>
      </div>
      <div className="hero-glow hero-glow-one" /><div className="hero-glow hero-glow-two" />
    </section>
    <section className="section-card">
      <div className="section-header">
        <div><h2>Recent activity</h2></div>
        <button className="text-link" onClick={() => navigate('earnings')}>See all <ArrowRight size={14} /></button>
      </div>
      <ActivityList
        items={connected ? activity.slice(0, 8) : []}
        emptyTitle="No recent activity"
      />
    </section>
    <SweetEmptyBox title={connected ? 'Account connected' : 'Sign in to continue'} icon={ShieldCheck} />
  </>;
}

function EarningsPage({ navigate, dashboard, backendState }) {
  const connected = backendState.status === 'connected' && Boolean(dashboard);
  const wallet = dashboard?.wallet || {};
  const records = Array.isArray(dashboard?.reward_ledger) ? dashboard.reward_ledger : (Array.isArray(dashboard?.recent_activity) ? dashboard.recent_activity : []);
  return <><PageHeading title="Earnings" subtitle={connected ? 'Your verified rewards and their status.' : 'Sign in to view your verified earnings.'} /><div className="earnings-summary-grid"><SummaryCard label="Total earnings" value={formatINRFromPaise(connected ? wallet.total_earned_paise : undefined)} note="Total earned" icon={ChartNoAxesCombined} tone="brown" /><SummaryCard label="Available" value={formatINRFromPaise(connected ? wallet.available_paise : undefined)} note="Withdrawable balance" icon={Wallet} tone="lavender" /><SummaryCard label="Pending" value={formatINRFromPaise(connected ? wallet.pending_paise : undefined)} note="Pending rewards" icon={Clock3} tone="platinum" /></div><section className="section-card earnings-chart-card"><div className="section-header"><div><h2>Reward activity</h2></div></div><ActivityList items={connected ? records.slice(0, 8) : []} emptyTitle="No earnings yet" /></section><section className="section-card"><div className="section-header"><div><h2>Reward history</h2></div><span className="record-count">{connected ? `${records.length} records` : '0 records'}</span></div>{connected && records.length > 0 ? <><div className="ledger-header"><span>ACTIVITY</span><span>DATE</span><span>STATUS</span><span>AMOUNT</span></div>{records.map((item, index) => <div className="ledger-row" key={item.id || `${item.created_at || 'record'}-${index}`}><div className="ledger-activity"><span className="activity-icon"><Activity size={15} /></span><div><strong>{item.label || item.description || item.type || 'Reward event'}</strong><small>{item.reference || item.id || 'Ads+ record'}</small></div></div><span className="ledger-date">{formatDateTime(item.created_at)}</span><span><em className="status-tag">{item.status || 'verified'}</em></span><strong className="ledger-amount">{formatINRFromPaise(item.amount_paise)}</strong></div>)}</> : <SweetEmptyBox title="No reward history" icon={ChartNoAxesCombined} />}</section><SweetEmptyBox title={connected ? 'Rewards verified' : 'Sign in to continue'} icon={ShieldCheck} /><button className="secondary-button" onClick={() => navigate('profile')}>Account settings <ArrowRight size={15} /></button></>;
}

function SummaryCard({ label, value, note, icon: Icon, tone }) { return <section className="summary-card"><div className={`summary-icon ${tone}`}><Icon size={18} /></div><span className="summary-label">{label}</span><strong className="summary-value">{value}</strong><p>{note}</p></section>; }

function WalletPage({ notify, dashboard, backendState, onWithdraw, showBalances, setShowBalances }) {
  const [amount, setAmount] = useState('');
  const [upiId, setUpiId] = useState('');
  const [sending, setSending] = useState(false);
  const connected = backendState.status === 'connected' && Boolean(dashboard);
  const wallet = dashboard?.wallet || {};
  const payoutEnabled = connected && dashboard?.services?.payout_enabled === true;
  const withdrawals = Array.isArray(dashboard?.withdrawals) ? dashboard.withdrawals : [];
  const submit = async (event) => {
    event.preventDefault();
    setSending(true);
    try {
      const result = await onWithdraw({ amount, upiId });
      notify(result?.message || 'Your withdrawal request has been submitted.');
      setAmount('');
      setUpiId('');
    } catch (error) {
      notify(error?.message || 'Withdrawal request failed.');
    } finally { setSending(false); }
  };
  return <><PageHeading title="Wallet" subtitle={connected ? 'Your balance and payout history.' : 'Sign in to view your balance and request a payout.'} /><section className="wallet-page-grid"><section className="wallet-main-card"><div className="wallet-main-top"><span><Wallet size={16} /> AVAILABLE BALANCE</span><button type="button" className="balance-visibility-toggle wallet-balance-eye" onClick={() => setShowBalances(value => !value)} aria-label={showBalances ? 'Hide balances' : 'Show balances'} aria-pressed={!showBalances} title={showBalances ? 'Hide balances' : 'Show balances'}>{showBalances ? <Eye size={17} /> : <EyeOff size={17} />}</button></div><strong>{showBalances ? formatINRFromPaise(connected ? wallet.available_paise : undefined) : '••••••'}</strong><p>{connected ? 'Your Ads+ balance' : 'Sign in to view your balance.'}</p><div className="wallet-mini-stats"><div><small>Pending rewards</small><b>{showBalances ? formatINRFromPaise(connected ? wallet.pending_paise : undefined) : '••••••'}</b></div><div><small>Total earned</small><b>{showBalances ? formatINRFromPaise(connected ? wallet.total_earned_paise : undefined) : '••••••'}</b></div></div></section><section className="section-card withdraw-card"><div className="section-header"><div><h2>Withdraw funds</h2><p>{payoutEnabled ? 'Submit a payout request.' : 'Payouts are not available yet.'}</p></div><span className="small-icon"><ArrowUpRight size={18} /></span></div><div className="warning-callout"><CircleAlert size={17} /><p><strong>{payoutEnabled ? 'Verification required.' : 'Not available yet.'}</strong> {payoutEnabled ? 'Ads+ checks your available balance and payout eligibility before accepting your request.' : 'Payouts will be available once this feature is enabled.'}</p></div><form className="withdraw-form" onSubmit={submit}><label htmlFor="withdraw-amount">Amount (INR)</label><div className="amount-input-wrap"><span>₹</span><input id="withdraw-amount" type="number" inputMode="decimal" min="20" step="0.01" placeholder="Enter amount" value={amount} onChange={(event) => setAmount(event.target.value)} disabled={!payoutEnabled || sending} required /></div><label htmlFor="withdraw-upi">UPI ID / payout destination</label><input id="withdraw-upi" type="text" autoComplete="off" placeholder="Enter your approved payout ID" value={upiId} onChange={(event) => setUpiId(event.target.value)} disabled={!payoutEnabled || sending} required /><p className="field-helper">Ads+ will verify your payout details before processing the payment.</p><button className="primary-button form-submit" type="submit" disabled={!payoutEnabled || sending}>{sending ? 'Submitting…' : payoutEnabled ? 'Request withdrawal' : 'Withdrawals unavailable'} <LockKeyhole size={15} /></button></form></section></section><section className="section-card payment-explainer"><div className="explainer-icon"><ShieldCheck size={19} /></div><div><h2>Secure payout process</h2><p>Ads+ verifies your balance and payout status to keep your account accurate and secure. Never share your UPI PIN or banking password.</p></div></section><section className="section-card"><div className="section-header"><div><h2>Withdrawal activity</h2><p>Your recent withdrawal requests.</p></div></div><ActivityList items={connected ? withdrawals : []} emptyTitle="No withdrawals yet" /></section></>;
}

function ProfilePage({ navigate, notify, dashboard, backendState, authUser, authLoading, onConnect, onSignOut }) {
  const connected = backendState.status === 'connected' && Boolean(dashboard);
  const profile = dashboard?.user || dashboard?.profile || {};
  const services = dashboard?.services || {};
  const connectionStatus = connected ? 'Connected' : backendState.status === 'not_configured' ? 'Needs setup' : backendState.status === 'error' ? 'Connection error' : 'Not linked';
  return <><PageHeading title="Profile & settings" subtitle="Manage your account, preferences and sign-in." /><section className="profile-hero"><div className="profile-avatar-large">{String(profile.display_name || profile.name || 'A').slice(0,1).toUpperCase()}</div><div className="profile-main-copy"><h2>{profile.display_name || profile.name || 'Ads+ account'}</h2><p>{authUser?.phoneNumberVerified ? authUser.phoneNumber : authUser?.email || profile.email || 'No account signed in'}</p><div className="profile-chips"><span><span className={`status-point ${connected ? 'status-point-on' : ''}`} /> {connectionStatus}</span><span><ShieldCheck size={13} /> Verified account</span></div></div>{authUser ? <button className="secondary-button" onClick={onSignOut}>Sign out <LogOut size={14} /></button> : <button className="google-signin-button" onClick={onConnect} disabled={authLoading}><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.1c-1.8 1.2-4 1.9-6.8 1.9-5.2 0-9.6-3.5-11.2-8.2H5.9V33C9.3 39.7 16.1 44 24 44z"/><path fill="#FBBC05" d="M12.8 27.7a12 12 0 0 1 0-7.4V15H5.9a20 20 0 0 0 0 17.9z"/><path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4 16.1 4 9.3 8.3 5.9 15l6.9 5.3c1.6-4.7 6-8.2 11.2-8.2z"/></svg>{authLoading ? 'Checking…' : 'Continue with Google'}</button>}</section><div className="profile-grid"><section className="section-card"><div className="section-header"><div><h2>Account connections</h2><p>Your current account and payout status.</p></div></div><ConnectionRow icon={Mail} title="Sign-in account" detail={authUser?.email || 'Sign in with your Google account'} status={authUser ? 'Signed in' : authLoading ? 'Checking…' : 'Not signed in'} /><ConnectionRow icon={CreditCard} title="Payout service" detail="Real payouts require an approved provider" status={services.payout_enabled ? 'Enabled' : 'Not enabled'} /></section><section className="section-card"><div className="section-header"><div><h2>Account details</h2><p>Your account status.</p></div><Settings2 size={18} /></div><SweetEmptyBox title={connected ? 'Account connected' : 'Sign in to continue'} icon={LockKeyhole} />{!authUser && <button className="google-signin-button settings-action" onClick={onConnect} disabled={authLoading}><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.1c-1.8 1.2-4 1.9-6.8 1.9-5.2 0-9.6-3.5-11.2-8.2H5.9V33C9.3 39.7 16.1 44 24 44z"/><path fill="#FBBC05" d="M12.8 27.7a12 12 0 0 1 0-7.4V15H5.9a20 20 0 0 0 0 17.9z"/><path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4 16.1 4 9.3 8.3 5.9 15l6.9 5.3c1.6-4.7 6-8.2 11.2-8.2z"/></svg>{authLoading ? 'Checking…' : 'Continue with Google'}</button>}{connected && <button className="secondary-button settings-action" onClick={() => notify('Use the refresh button at the top to update your account information.')}>Refresh guidance</button>}</section></div><section className="section-card account-safety"><span className="safety-icon"><LockKeyhole size={20} /></span><div><h2>Data safety</h2><p>Ads+ verifies wallet balances, creator referrals and withdrawal requests to keep your account accurate and secure.</p></div><button className="text-link" onClick={() => navigate('help')}>Read help <ArrowRight size={14} /></button></section></>;
}

function ConnectionRow({ icon: Icon, title, detail, status }) { return <div className="connection-row"><span className="connection-icon"><Icon size={17} /></span><div className="connection-copy"><strong>{title}</strong><small>{detail}</small></div><span className="connection-status"><span />{status}</span></div>; }


function FeedbackWidget() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    const clean = message.trim();
    if (!clean || Array.from(clean).length > 2000 || sending) return;
    setSending(true);
    setStatus('');
    try {
      await apiRequest('/v1/feedback', {
        method: 'POST',
        body: { message: clean },
        anonymous: true,
        baseUrl: 'https://api.adsplusprof.me'
      });
      setMessage('');
      setStatus('Sent. Thank you for your feedback.');
    } catch (error) {
      setStatus(error?.message || 'Could not send feedback. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return <div className="feedback-widget-root">
    {open && <section className="feedback-widget-panel" role="dialog" aria-label="Send feedback">
      <header className="feedback-widget-header">
        <strong>Send feedback</strong>
        <button type="button" className="feedback-widget-close" aria-label="Close feedback" onClick={() => setOpen(false)}><X size={17} /></button>
      </header>
      <form onSubmit={submit}>
        <label className="feedback-widget-label" htmlFor="adsplus-floating-feedback">Your message</label>
        <textarea
          id="adsplus-floating-feedback"
          className="feedback-widget-textarea"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={2000}
          placeholder="Write your feedback…"
          required
        />
        <button type="submit" className="feedback-widget-send" disabled={!message.trim() || sending}>
          {sending ? 'Sending…' : 'Send'}
        </button>
        {status && <p className="feedback-widget-status" role="status">{status}</p>}
      </form>
    </section>}
    <button
      type="button"
      className="feedback-widget-launcher"
      aria-label={open ? 'Close feedback' : 'Open feedback'}
      aria-expanded={open}
      onClick={() => { setOpen(value => !value); setStatus(''); }}
    >
      {open ? <X size={19} /> : <MessageCircle size={19} />}
      <span>Feedback</span>
    </button>
  </div>;
}


function HelpPage({ notify }) { const [openFaq, setOpenFaq] = useState(0); const faqs = [
  ['Are earnings active?', 'Your earnings appear after an ad view has been verified by Ads+.'],
  ['Can I withdraw money?', 'Once payouts are enabled and your available balance meets the minimum, submit your UPI details from Wallet.'],
  ['Will the extension share my account?', 'Use the same Ads+ account when connecting the browser extension.'],
]; return <><PageHeading title="Help centre" subtitle="Account setup, earnings and payouts." /><section className="help-hero"><div className="help-orb large"><Headphones size={25} /></div><div><p>Find answers about your account, earnings and payouts.</p></div><a className="secondary-button" href="https://get.adsplusprof.me/#feedback" target="_blank" rel="noreferrer"><MessageCircle size={15} /> Send feedback</a></section><section className="section-card faq-card"><div className="section-header"><div><h2>Frequently asked questions</h2></div><CircleHelp size={19} /></div>{faqs.map(([q,a],i)=><div className={`faq-item ${openFaq===i?'faq-open':''}`} key={q}><button onClick={() => setOpenFaq(openFaq===i?-1:i)} aria-expanded={openFaq===i}><span>{q}</span><span className="faq-toggle">{openFaq===i?<X size={15}/>:<Plus size={15}/>}</span></button>{openFaq===i&&<p>{a}</p>}</div>)}</section><section className="section-card support-info-grid"><div><ShieldCheck size={19}/><strong>Safety first</strong><p>Never share a banking PIN, UPI PIN or password with support.</p></div><div><ShieldCheck size={19}/><strong>Privacy & terms</strong><p>Read how Ads+ handles account and advertising data.</p><p><a href="https://get.adsplusprof.me/privacy.html" target="_blank" rel="noreferrer">Privacy Policy</a> · <a href="https://get.adsplusprof.me/terms.html" target="_blank" rel="noreferrer">Terms of Service</a></p></div></section></>; }

const pageParam = new URLSearchParams(window.location.search).get('page');
const isAdvertiserRoute = pageParam === 'advertiser' || window.location.pathname.replace(/\/+$/, '') === '/advertiser';
createRoot(document.getElementById('root')).render(
  <React.StrictMode>{isAdvertiserRoute ? <AdvertiserPortal /> : <App />}</React.StrictMode>
);
