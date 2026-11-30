import React, { useEffect, useState } from 'react';

import { createRoot } from 'react-dom/client';
import {
  Activity, Moon, Sun, ArrowRight, ArrowUpRight, BadgePercent, Bell, CheckCircle2,
  ChevronRight, CircleAlert, CircleHelp, Clock3, CreditCard, Eye,
  Gift, Headphones, Home, LayoutDashboard, Link2, LockKeyhole, LogOut,
  Menu, MessageCircle, PlayCircle, Plus, Settings2, ShieldCheck, Sparkles,
  Wallet, X, Zap, UserRound, ChartNoAxesCombined, Mail, Globe2, Smartphone
} from 'lucide-react';
import './styles.css';
import './update.css';
import './dark-mode.css';
import './mobile-polish.css';
import { apiRequest, clearAccessToken, formatDateTime, formatINRFromPaise, getAccessToken, setAccessToken, readApiConfig } from './adsplus-api.js';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { getAdditionalUserInfo, getRedirectResult, GoogleAuthProvider, onAuthStateChanged, signInWithCredential, signInWithPopup, signInWithRedirect, signOut as firebaseSignOut } from 'firebase/auth';
import { auth, googleProvider } from './firebase.js';
import AdminPanel from './AdminPanel.jsx';

const NAV = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'earnings', label: 'Earnings', icon: ChartNoAxesCombined },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
  { id: 'profile', label: 'Profile', icon: UserRound },
];

function App() {
  const [page, setPage] = useState(() => window.location.pathname.startsWith('/admin') ? 'admin' : 'home');
  const [darkMode, setDarkMode] = useState(() => { try { return window.localStorage.getItem('adsplus.theme') === 'dark'; } catch { return false; } });
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [dashboard, setDashboard] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [payoutIdempotencyKey, setPayoutIdempotencyKey] = useState(() => window.crypto.randomUUID());
  const [backendState, setBackendState] = useState({ status: 'checking', message: 'Checking Ads+ account services.' });
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [loginError, setLoginError] = useState('');

  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3600);
  };
  const navigate = (target) => {
    window.history.pushState({}, '', target === 'admin' ? '/admin' : '/');
    setPage(target);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const refreshData = () => setRefreshKey((v) => v + 1);

  useEffect(() => {
    const onPopState = () => setPage(window.location.pathname.startsWith('/admin') ? 'admin' : 'home');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!active) return;
      setAuthUser(user);
      if (user) {
        setLoginError('');
        user.getIdToken(true).then((token) => {
          if (!active) return;
          setAccessToken(token);
          refreshData();
        }).catch((error) => {
          console.error('Firebase token refresh failed:', error);
          if (active) setLoginError(authErrorMessage(error));
        });
      } else {
        clearAccessToken();
      }
      setAuthLoading(false);
    }, (error) => {
      console.error('Firebase auth state error:', error);
      if (active) {
        setLoginError(authErrorMessage(error));
        setAuthLoading(false);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Browser redirects need an explicit result handler. Native Android uses the
  // Credential Manager callback below and never enters the WebView redirect flow.
  useEffect(() => {
    if (Capacitor.isNativePlatform()) return undefined;
    let active = true;
    getRedirectResult(auth).then(async (result) => {
      if (!active || !result?.user) return;
      const token = await result.user.getIdToken(true);
      if (!active) return;
      setAuthUser(result.user);
      setAccessToken(token);
      setLoginError('');
      refreshData();
    }).catch((error) => {
      if (!active) return;
      console.error('Google redirect sign-in failed:', error);
      setLoginError(authErrorMessage(error));
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const theme = darkMode ? 'dark' : 'light';
    document.documentElement.dataset.adsplusTheme = theme;
    try { window.localStorage.setItem('adsplus.theme', theme); } catch { /* local storage may be disabled */ }
  }, [darkMode]);

  useEffect(() => {
    let active = true;
    (async () => {
      setBackendState({ status: 'checking', message: 'Checking the configured Ads+ service.' });
      const config = await readApiConfig(true);
      if (!active) return;
      if (!config.apiBaseUrl) {
        setDashboard(null);
        setBackendState({ status: 'not_configured', message: 'No backend URL is configured. Real account data cannot load until Ads+ server services are deployed and connected.' });
        return;
      }
      const token = authUser ? await authUser.getIdToken() : getAccessToken();
      if (!token) {
        setDashboard(null);
        setBackendState({ status: 'signed_out', message: 'Sign in with Google to load Firebase-authenticated account earnings.' });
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
          user: { id: authUser?.uid || '', email: authUser?.email || '', display_name: authUser?.displayName || '' },
          wallet: {
            available_paise: earnings.wallet_balance_paise ?? toPaise(earnings.wallet_balance_milli_paise),
            pending_paise: toPaise(earnings.pending_rewards_milli_paise),
            total_earned_paise: toPaise(earnings.credited_rewards_milli_paise)
          },
          metrics: {}, services: { payout_enabled: true, extension_connected: false, reward_modes: {} },
          recent_activity: entries.slice(0, 8), reward_ledger: entries.filter(item => item.type === 'reward'),
          withdrawals: (payoutResponse.items || []).map(item => ({
            id: item.id, type: 'payout', label: 'Payout request',
            description: 'Payout request', created_at: item.created_at,
            status: item.status, amount_paise: item.amount_paise
          })), earnings
        });
        setBackendState({ status: 'connected', message: 'Account connected. Wallet balance is paise; reward history retains milli-paise audit precision.' });
      } catch (error) {
        if (!active) return;
        setDashboard(null);
        setBackendState({ status: !getAccessToken() ? 'signed_out' : 'error', message: error?.message || 'Could not load live Ads+ earnings.' });
      }
    })();
    return () => { active = false; };
  }, [refreshKey, authUser]);

  const connectAccount = async () => {
    setAuthBusy(true);
    setLoginError('');
    try {
      let user;
      if (Capacitor.isNativePlatform()) {
        // Native Credential Manager returns a Google ID token. Exchange it for
        // a Firebase JS credential so onAuthStateChanged and the Ads+ API share
        // the exact same authenticated account session.
        // Credential Manager can return "No credentials available" on some
        // Android devices even when Google accounts are present. Use the
        // classic Google account chooser so users can explicitly pick one.
        const nativeResult = await FirebaseAuthentication.signInWithGoogle({ useCredentialManager: false });
        const googleIdToken = nativeResult?.credential?.idToken;
        if (!googleIdToken) {
          throw new Error('Google returned no ID token. Check the Firebase Android app configuration and SHA-1 certificate.');
        }
        const firebaseCredential = GoogleAuthProvider.credential(googleIdToken);
        const signedIn = await signInWithCredential(auth, firebaseCredential);
        user = signedIn.user;
        const additionalInfo = getAdditionalUserInfo(signedIn);
        console.info('Ads+ native Google sign-in completed.', { isNewUser: additionalInfo?.isNewUser === true });
      } else {
        try {
          const signedIn = await signInWithPopup(auth, googleProvider);
          const additionalInfo = getAdditionalUserInfo(signedIn);
          console.info('Ads+ Google sign-in completed.', { isNewUser: additionalInfo?.isNewUser === true });
          user = signedIn.user;
        } catch (error) {
          if (error?.code !== 'auth/popup-blocked' && error?.code !== 'auth/popup-closed-by-user') throw error;
          await signInWithRedirect(auth, googleProvider);
          return;
        }
      }
      const token = await user.getIdToken(true);
      // Publish the completed Firebase session to React state immediately.
      // The auth-state listener remains the source of truth for refreshes.
      setAuthUser(user);
      setAccessToken(token);
      setLoginError('');
      refreshData();
      notify('Google sign-in successful. Loading your Ads+ account.');
    } catch (error) {
      console.error('Google sign-in failed:', error);
      const message = authErrorMessage(error);
      setLoginError(message);
      if (authUser) notify(message);
    } finally {
      setAuthBusy(false);
    }
  };

  const signOut = async () => {
    try {
      if (Capacitor.isNativePlatform()) await FirebaseAuthentication.signOut();
      await firebaseSignOut(auth);
      clearAccessToken();
      setDashboard(null);
      setPage('home');
      if (window.location.pathname !== '/') window.history.replaceState({}, '', '/');
      setBackendState({ status: 'signed_out', message: 'Google account signed out. Backend account data is not connected.' });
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
        headers: { 'Idempotency-Key': payoutIdempotencyKey },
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

  const profile = dashboard?.user || dashboard?.profile || {};
  const navItems = authUser ? [...NAV, { id: 'admin', label: 'Admin panel', icon: ShieldCheck }] : NAV;
  const statusLabel = ({ checking: 'CHECKING', not_configured: 'BACKEND NEEDED', signed_out: 'SIGN IN REQUIRED', connected: 'LIVE ACCOUNT', error: 'CONNECTION ERROR' })[backendState.status] || 'ACCOUNT STATUS';
  if (authLoading) return <AuthLoadingScreen />;
  if (!authUser) return <AuthGate onGoogleSignIn={connectAccount} loading={authBusy} error={loginError} />;
  return <div className={`app-shell ${darkMode ? 'theme-dark' : 'theme-light'}`}>
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
      <button className="brand" onClick={() => navigate('home')} aria-label="Ads+ home">
        <span className="brand-mark adsplus-brand-mark"><img className="adsplus-logo-light" src="/adsplus-logo.svg" alt="Ads+ logo" /><img className="adsplus-logo-dark" src="/adsplus-logo-white.svg" alt="" aria-hidden="true" /></span>
        <span className="brand-copy"><strong>Ads<span>+</span></strong><small>REWARDS, REIMAGINED</small></span>
      </button>
      <div className="sidebar-caption">YOUR WORKSPACE</div>
      <nav className="side-nav" aria-label="Main navigation">{navItems.map((item) => {
        const Icon = item.icon;
        return <button key={item.id} className={`nav-item ${page === item.id ? 'selected' : ''}`} onClick={() => navigate(item.id)}><Icon size={18} /><span>{item.label}</span>{page === item.id && <span className="nav-dot" />}</button>;
      })}</nav>
      <div className="sidebar-spacer" />
      <div className="sidebar-help"><div className="help-orb"><Headphones size={19} /></div><strong>Need a hand?</strong><p>Find answers about your account and rewards.</p><button className="text-link" onClick={() => navigate('help')}>Visit help centre <ArrowRight size={14} /></button></div>
      <div className="side-user"><div className="avatar">{String(authUser?.displayName || profile.display_name || profile.name || 'A').slice(0,1).toUpperCase()}</div><div className="side-user-copy"><strong>{authUser?.displayName || profile.display_name || profile.name || 'Ads+ account'}</strong><small>{profile.email || (backendState.status === 'connected' ? 'Connected' : 'Not connected')}</small></div><button className="icon-quiet" onClick={() => navigate('profile')} aria-label="Open profile"><ChevronRight size={16} /></button></div>
    </aside>
    {menuOpen && <button className="scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
    <div className="main-column">
      <header className="topbar"><div className="topbar-left"><button className="mobile-menu icon-quiet" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? 'Close menu' : 'Open menu'}>{menuOpen ? <X size={21} /> : <Menu size={21} />}</button><span className="mobile-brand-logo-wrap"><img className="mobile-brand-logo mobile-brand-logo-light" src="/adsplus-logo.svg" alt="Ads+" /><img className="mobile-brand-logo mobile-brand-logo-dark" src="/adsplus-logo-white.svg" alt="" aria-hidden="true" /></span><div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} /><strong>{pageLabel(page)}</strong></div></div><div className="topbar-actions"><button type="button" className={`theme-toggle ${darkMode ? 'is-dark' : 'is-light'}`} role="switch" aria-checked={darkMode} aria-label={darkMode ? 'Turn dark mode off' : 'Turn dark mode on'} title={darkMode ? 'Dark mode: on' : 'Dark mode: off'} onClick={() => setDarkMode((value) => !value)}><span className="theme-toggle-icon">{darkMode ? <Sun size={17} /> : <Moon size={17} />}</span><span className="theme-toggle-label">Dark mode</span><span className="theme-switch-track"><span className="theme-switch-thumb" /></span></button><button className="notification-btn icon-quiet" aria-label="Refresh live account data" onClick={refreshData}><Activity size={18} /></button><button className="top-avatar" onClick={() => navigate('profile')} aria-label="Your profile">{String(profile.display_name || profile.name || 'A').slice(0,1).toUpperCase()}</button></div></header>
      <main className="page-content">
        {page === 'home' && <HomePage navigate={navigate} dashboard={dashboard} backendState={backendState} />}
        {page === 'earnings' && <EarningsPage navigate={navigate} dashboard={dashboard} backendState={backendState} />}
        {page === 'wallet' && <WalletPage notify={notify} dashboard={dashboard} backendState={backendState} onWithdraw={requestWithdrawal} />}
        {page === 'profile' && <ProfilePage navigate={navigate} notify={notify} dashboard={dashboard} backendState={backendState} authUser={authUser} authLoading={authLoading} onConnect={connectAccount} onSignOut={signOut} />}
        {page === 'help' && <HelpPage notify={notify} />}
        {page === 'admin' && <AdminPanel authUser={authUser} />}
      </main>
      <footer className="page-footer"><span>© 2026 Ads+</span><span className="footer-dot">·</span><button onClick={() => navigate('help')}>Help centre</button><span className="footer-spacer" /><span className="footer-lock"><LockKeyhole size={12} /> {backendState.status === 'connected' ? 'Live account connected' : 'Live account not connected'}</span></footer>
    </div>
    <nav className="mobile-tabbar" aria-label="Mobile navigation">{NAV.map((item) => { const Icon = item.icon; return <button key={item.id} className={page === item.id ? 'current' : ''} onClick={() => navigate(item.id)}><Icon size={19} /><span>{item.label}</span></button>; })}</nav>
    {toast && <div className="toast" role="status"><CheckCircle2 size={17} />{toast}</div>}
  </div>;
}

function authErrorMessage(error) {
  const code = String(error?.code || error?.errorCode || error?.cause?.code || '');
  const rawDetail = [
    error?.message,
    error?.errorMessage,
    error?.cause?.message,
    error?.details?.message
  ].filter(Boolean).map(String).join(' | ');
  const detail = rawDetail
    .replace(/(id_token|access_token|authorization|credential)\s*[:=]\s*[^,;\s]+/gi, '$1=[redacted]')
    .slice(0, 260);
  const diagnostic = code + ' ' + rawDetail;

  if (/No credentials available|NoCredentialException/i.test(diagnostic)) {
    return 'Android could not find an eligible saved Google credential. Update Ads+ to open the normal Google account chooser, then choose an account.';
  }
  if (/DEVELOPER_ERROR|ApiException:\s*10|statusCode\s*:?\s*10|errorCode\s*:?\s*10|(?:^|\D)10(?:\D|$)|12500|missing.*google-services|FirebaseApp.*not initialized/i.test(diagnostic)) {
    return 'Google account chooser returned an OAuth configuration error. Confirm Google provider is enabled in Firebase Authentication, then check package me.adsplus.userapp and the SHA-1 for this exact APK.';
  }
  if (/12501|sign.?in cancelled|canceled by user/i.test(diagnostic)) return 'Google sign-in cancel ho gaya. Dobara Continue with Google dabao.';
  if (/12502|network_error|network error/i.test(diagnostic) || code === 'auth/network-request-failed') return 'Network error. Internet check karke dobara try karo.';
  if (code === 'auth/unauthorized-domain') return 'This app domain is not authorized in Firebase. Add adsplus-user-app.onrender.com to Firebase Authentication → Settings → Authorized domains.';
  if (code === 'auth/popup-blocked') return 'Google sign-in popup was blocked. Allow popups, then try again.';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return 'Google sign-in was cancelled. Tap Continue with Google to try again.';
  if (code === 'auth/operation-not-allowed') return 'Google sign-in is not enabled in the Ads+ Firebase project.';
  if (code === 'auth/operation-not-supported-in-this-environment' || code === 'auth/web-storage-unsupported') return 'Firebase browser storage is unavailable in this app. Update Ads+ and retry native Google Sign-In.';
  if (code === 'auth/invalid-credential') return 'Firebase rejected the Google credential. Verify the Android SHA-1 and Firebase google-services.json.';
  if (code || detail) {
    return 'Google sign-in failed' + (code ? ' (' + code + ')' : '') + (detail ? ': ' + detail : '.');
  }
  return 'Google sign-in failed without an error detail. Check Android Firebase setup and try again.';
}

function AuthLoadingScreen() {
  return <div className="ads-auth-page"><div className="ads-auth-loading"><span className="ads-auth-spinner" /><strong>Checking your Ads+ account…</strong></div></div>;
}

function AuthGate({ onGoogleSignIn, loading, error }) {
  return <div className="ads-auth-page">
    <div className="ads-auth-shell">
      <div className="ads-auth-brand">
        <div className="ads-auth-logo-wrap"><img src="/adsplus-logo-white.svg" alt="Ads+" /></div>
        <span className="ads-auth-brand-caption">REWARDS, REIMAGINED</span>
      </div>
      <section className="ads-auth-card">
        <div className="ads-auth-eyebrow">YOUR ACCOUNT STARTS HERE</div>
        <h1>Welcome to Ads+.</h1>
        <p className="ads-auth-subtitle">Sign in to view your verified earnings, wallet and reward history.</p>
        <button className="ads-auth-google" onClick={onGoogleSignIn} disabled={loading}>
          {loading ? <span className="ads-auth-button-spinner" /> : <GoogleMark />}
          <span>{loading ? 'Connecting to Google…' : 'Continue with Google'}</span>
          {!loading && <ArrowRight size={17} />}
        </button>
        {error && <div className="ads-auth-message error" role="alert">{error}</div>}
        <div className="ads-auth-assurance"><ShieldCheck size={16} /><span>Secure sign-in powered by Google and Firebase.</span></div>
        <div className="ads-auth-privacy">Ads+ does not read or change your AI prompts or AI responses.</div>
      </section>
      <footer className="ads-auth-footer">© 2026 Ads+ <span>·</span> Your verified rewards, in one place.</footer>
    </div>
  </div>;
}

function GoogleMark() {
  return <svg className="ads-auth-google-mark" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15z" />
    <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.1c-1.8 1.2-4 1.9-6.8 1.9-5.2 0-9.6-3.5-11.2-8.2H5.9V33C9.3 39.7 16.1 44 24 44z" />
    <path fill="#FBBC05" d="M12.8 27.7a12 12 0 0 1 0-7.4V15H5.9a20 20 0 0 0 0 17.9z" />
    <path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4 16.1 4 9.3 8.3 5.9 15l6.9 5.3c1.6-4.7 6-8.2 11.2-8.2z" />
  </svg>;
}

function pageLabel(page) { return ({ home: 'Overview', earnings: 'Earnings', wallet: 'Wallet', profile: 'Profile', help: 'Help centre', admin: 'Admin panel' })[page] || 'Overview'; }
function PageHeading({ eyebrow, title, subtitle, action }) { return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action && <div className="heading-action">{action}</div>}</div>; }
function SetupNotice({ title = 'Connect your Ads+ account', children, action }) { return <section className="notice-strip"><span className="notice-icon"><ShieldCheck size={19} /></span><div><strong>{title}</strong><p>{children}</p>{action && <div className="setup-action">{action}</div>}</div></section>; }

function ActivityList({ items, emptyTitle, emptyText }) {
  if (!Array.isArray(items) || items.length === 0) return <div className="empty-state"><Activity size={22} /><strong>{emptyTitle}</strong><span>{emptyText}</span></div>;
  return <div className="activity-list">{items.map((item, index) => <div className="activity-row" key={item.id || `${item.created_at || 'event'}-${index}`}><span className="activity-icon"><Activity size={16} /></span><div className="activity-copy"><strong>{item.label || item.description || item.type || 'Verified Ads+ activity'}</strong><small>{formatDateTime(item.created_at || item.createdAt)}</small></div><strong className="activity-amount">{formatINRFromPaise(item.amount_paise)}</strong></div>)}</div>;
}
function countLabel(value) { return value === null || value === undefined || !Number.isFinite(Number(value)) ? '—' : new Intl.NumberFormat('en-IN').format(Number(value)); }

function HomePage({ navigate, dashboard, backendState }) {
  const connected = backendState.status === 'connected' && Boolean(dashboard);
  const wallet = dashboard?.wallet || {};
  const metrics = dashboard?.metrics || {};
  const activity = Array.isArray(dashboard?.recent_activity) ? dashboard.recent_activity : [];
  const modes = dashboard?.services?.reward_modes || {};
  return <>
    <PageHeading eyebrow="YOUR ADS+ WORKSPACE" title="Welcome to Ads+." subtitle={connected ? 'Your latest account data is loaded from the Ads+ server.' : 'Connect the real Ads+ backend and account to load verified rewards.'} action={<span className="profile-status"><span className={`status-point ${connected ? 'status-point-on' : ''}`} /> {connected ? 'Account connected' : backendState.status === 'error' ? 'Connection error' : 'Setup required'}</span>} />
    <div className="hero-grid">
      <section className="wallet-hero"><div className="wallet-hero-top"><span className="hero-kicker"><Wallet size={15} /> AVAILABLE BALANCE</span><Eye size={17} /></div><div className="hero-amount">{formatINRFromPaise(connected ? wallet.available_paise : undefined)}</div><div className="hero-under">{connected ? 'Server-reported available balance' : 'No live balance until account connection'}</div><div className="hero-rule" /><div className="hero-bottom"><div><small>Total earned</small><strong>{formatINRFromPaise(connected ? wallet.total_earned_paise : undefined)}</strong></div><div><small>Pending rewards</small><strong>{formatINRFromPaise(connected ? wallet.pending_paise : undefined)}</strong></div><button className="hero-button" onClick={() => navigate('wallet')}>Wallet <ArrowUpRight size={16} /></button></div><div className="hero-glow hero-glow-one" /><div className="hero-glow hero-glow-two" /></section>
      <section className="daily-card card-surface"><div className="section-kicker"><span className="kicker-icon lavender-icon"><Sparkles size={16} /></span><span>YOUR ACTIVITY</span></div><div className="daily-stat"><strong>{countLabel(connected ? metrics.verified_events_today : undefined)}</strong></div><p className="muted-copy">Verified events today</p><div className="empty-state"><Activity size={22} /><strong>{connected ? 'Activity comes from server records' : 'No live activity loaded'}</strong><span>{connected ? 'Only events reported by the backend are shown.' : 'Connect the extension, sign in and verify ad events on the backend.'}</span></div><button className="subtle-link" onClick={() => navigate('earnings')}>View earnings <ArrowRight size={15} /></button></section>
    </div>
    <div className="section-title-row"><div><h2>Reward modes</h2><p>Mode status is read from the connected Ads+ service.</p></div><span className="mode-count">{connected ? 'Server status' : 'Not connected'}</span></div>
    <div className="mode-grid"><ModeCard icon={Link2} title="Sponsored link" label="LINK AD" detail="A clearly labeled sponsored link shown during AI generation. Ads+ does not read or change your prompt or AI response." active={Boolean(modes.sponsored_link)} /></div>
    <div className="two-column-section"><section className="section-card"><div className="section-header"><div><h2>Recent activity</h2><p>Records returned by the Ads+ backend.</p></div><button className="text-link" onClick={() => navigate('earnings')}>See all <ArrowRight size={14} /></button></div><ActivityList items={connected ? activity.slice(0, 4) : []} emptyTitle="No live reward records" emptyText={connected ? 'The server has not returned recent activity.' : 'No local sample entries are used.'} /></section><section className="section-card share-card"><div className="section-header"><div><h2>Reward distribution</h2><p>Current planned formula</p></div><span className="small-icon"><ShieldCheck size={18} /></span></div><div className="formula-line"><span>User reward</span><strong>65%</strong></div><div className="formula-line"><span>Ads+ platform</span><strong>35%</strong></div><p className="disclaimer">The 65/35 split applies to verified eligible sponsored-link revenue. The server calculates and records every amount in integer paise.</p></section></div>
    <SetupNotice title={connected ? 'Live account connected' : 'Real rewards need a server connection'}>{backendState.message}</SetupNotice>
  </>;
}

function ModeCard({ icon: Icon, title, label, detail, active }) { return <section className="mode-card"><div className="mode-card-top"><span className="mode-icon brown"><Icon size={19} /></span><span className={`connection-status ${active ? 'connection-active' : ''}`}><span /> {active ? 'Active' : 'Not active'}</span></div><div className="mode-label">{label}</div><h3>{title}</h3><p>{detail}</p><div className="mode-status"><span className={active ? 'status-on' : 'status-off'} /> {active ? 'Enabled by Ads+ service' : 'Not enabled by Ads+ service'}</div></section>;}

function EarningsPage({ navigate, dashboard, backendState }) {
  const connected = backendState.status === 'connected' && Boolean(dashboard);
  const wallet = dashboard?.wallet || {};
  const records = Array.isArray(dashboard?.reward_ledger) ? dashboard.reward_ledger : (Array.isArray(dashboard?.recent_activity) ? dashboard.recent_activity : []);
  return <><PageHeading eyebrow="YOUR REWARD HISTORY" title="Earnings" subtitle={connected ? 'Amounts and entries are supplied by the Ads+ backend.' : 'No invented amounts or local sample records are shown.'} /><div className="earnings-summary-grid"><SummaryCard label="Total earnings" value={formatINRFromPaise(connected ? wallet.total_earned_paise : undefined)} note="Server-reported total" icon={ChartNoAxesCombined} tone="brown" /><SummaryCard label="Available" value={formatINRFromPaise(connected ? wallet.available_paise : undefined)} note="Server-reported withdrawable balance" icon={Wallet} tone="lavender" /><SummaryCard label="Pending" value={formatINRFromPaise(connected ? wallet.pending_paise : undefined)} note="Server-reported pending rewards" icon={Clock3} tone="platinum" /></div><section className="section-card earnings-chart-card"><div className="section-header"><div><h2>Reward activity</h2><p>Only verified records from the server are displayed.</p></div></div><ActivityList items={connected ? records.slice(0, 8) : []} emptyTitle="No earnings data from server" emptyText={connected ? 'The server has no reward-ledger entries for this account yet.' : 'Configure the backend and sign in to load real earnings.'} /></section><section className="section-card"><div className="section-header"><div><h2>Reward ledger</h2><p>Server-confirmed records only.</p></div><span className="record-count">{connected ? `${records.length} records` : 'No live records'}</span></div>{connected && records.length > 0 ? <><div className="ledger-header"><span>ACTIVITY</span><span>DATE</span><span>STATUS</span><span>AMOUNT</span></div>{records.map((item, index) => <div className="ledger-row" key={item.id || `${item.created_at || 'record'}-${index}`}><div className="ledger-activity"><span className="activity-icon"><Activity size={15} /></span><div><strong>{item.label || item.description || item.type || 'Reward event'}</strong><small>{item.reference || item.id || 'Server record'}</small></div></div><span className="ledger-date">{formatDateTime(item.created_at)}</span><span><em className="status-tag">{item.status || 'verified'}</em></span><strong className="ledger-amount">{formatINRFromPaise(item.amount_paise)}</strong></div>)}</> : <div className="empty-state"><ChartNoAxesCombined size={22} /><strong>No reward records</strong><span>{connected ? 'There are currently no reward-ledger entries for this account.' : 'The app will not estimate earnings locally.'}</span></div>}</section><SetupNotice title={connected ? 'Data source verified by connection' : 'Backend connection required'}>{backendState.message} The server must verify ad events and maintain the authoritative reward ledger.</SetupNotice><button className="secondary-button" onClick={() => navigate('profile')}>View connection status <ArrowRight size={15} /></button></>;
}

function SummaryCard({ label, value, note, icon: Icon, tone }) { return <section className="summary-card"><div className={`summary-icon ${tone}`}><Icon size={18} /></div><span className="summary-label">{label}</span><strong className="summary-value">{value}</strong><p>{note}</p></section>; }

function WalletPage({ notify, dashboard, backendState, onWithdraw }) {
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
      notify(result?.message || 'The Ads+ server accepted the withdrawal request for processing.');
      setAmount('');
      setUpiId('');
    } catch (error) {
      notify(error?.message || 'Withdrawal request failed.');
    } finally { setSending(false); }
  };
  return <><PageHeading eyebrow="WALLET & PAYOUTS" title="Wallet" subtitle={connected ? 'Balance and payout history from your connected Ads+ account.' : 'No local wallet balance is invented or stored.'} /><section className="wallet-page-grid"><section className="wallet-main-card"><div className="wallet-main-top"><span><Wallet size={16} /> AVAILABLE BALANCE</span><LockKeyhole size={16} /></div><strong>{formatINRFromPaise(connected ? wallet.available_paise : undefined)}</strong><p>{connected ? 'Reported by Ads+ server' : 'Waiting for verified account data'}</p><div className="wallet-mini-stats"><div><small>Pending rewards</small><b>{formatINRFromPaise(connected ? wallet.pending_paise : undefined)}</b></div><div><small>Total earned</small><b>{formatINRFromPaise(connected ? wallet.total_earned_paise : undefined)}</b></div></div></section><section className="section-card withdraw-card"><div className="section-header"><div><h2>Withdraw funds</h2><p>{payoutEnabled ? 'Submit a request for server-side validation.' : 'Withdrawals are controlled by the Ads+ backend.'}</p></div><span className="small-icon"><ArrowUpRight size={18} /></span></div><div className="warning-callout"><CircleAlert size={17} /><p><strong>{payoutEnabled ? 'Server validation required.' : 'Not available yet.'}</strong> {payoutEnabled ? 'The server must confirm the available balance, account status and payout eligibility before accepting a request.' : 'The payout service must be enabled by Ads+ before a withdrawal can be submitted.'}</p></div><form className="withdraw-form" onSubmit={submit}><label htmlFor="withdraw-amount">Amount (INR)</label><div className="amount-input-wrap"><span>₹</span><input id="withdraw-amount" type="number" inputMode="decimal" min="20" step="0.01" placeholder="Enter amount" value={amount} onChange={(event) => setAmount(event.target.value)} disabled={!payoutEnabled || sending} required /></div><label htmlFor="withdraw-upi">UPI ID / payout destination</label><input id="withdraw-upi" type="text" autoComplete="off" placeholder="Enter your approved payout ID" value={upiId} onChange={(event) => setUpiId(event.target.value)} disabled={!payoutEnabled || sending} required /><p className="field-helper">The payout provider and server—not this app—must validate and execute the payment.</p><button className="primary-button form-submit" type="submit" disabled={!payoutEnabled || sending}>{sending ? 'Submitting…' : payoutEnabled ? 'Request withdrawal' : 'Withdrawals unavailable'} <LockKeyhole size={15} /></button></form></section></section><section className="section-card payment-explainer"><div className="explainer-icon"><ShieldCheck size={19} /></div><div><h2>Secure payout process</h2><p>Only server-side ledger balances and verified payout-provider results may be treated as real. Never trust a balance stored only in the browser.</p></div></section><section className="section-card"><div className="section-header"><div><h2>Withdrawal activity</h2><p>Confirmed requests returned by the Ads+ backend.</p></div></div><ActivityList items={connected ? withdrawals : []} emptyTitle="No live withdrawal records" emptyText={connected ? 'The backend has not returned any withdrawal requests.' : 'Sign in and connect a real backend to view payout history.'} /></section></>;
}

function RuleRow({ number, title, detail }) { return <div className="rule-row"><span className="rule-number">{number}</span><div><strong>{title}</strong><p>{detail}</p></div><CheckCircle2 size={17} className="rule-check" /></div>; }

function ProfilePage({ navigate, notify, dashboard, backendState, authUser, authLoading, onConnect, onSignOut }) {
  const connected = backendState.status === 'connected' && Boolean(dashboard);
  const profile = dashboard?.user || dashboard?.profile || {};
  const services = dashboard?.services || {};
  const connectionStatus = connected ? 'Connected' : backendState.status === 'not_configured' ? 'Needs setup' : backendState.status === 'error' ? 'Connection error' : 'Not linked';
  return <><PageHeading eyebrow="YOUR ACCOUNT" title="Profile & settings" subtitle="Account details and services come from the Ads+ backend when connected." /><section className="profile-hero"><div className="profile-avatar-large">{String(profile.display_name || profile.name || 'A').slice(0,1).toUpperCase()}</div><div className="profile-main-copy"><h2>{profile.display_name || profile.name || 'Ads+ account'}</h2><p>{authUser?.email || profile.email || 'No Google account signed in'}</p><div className="profile-chips"><span><span className={`status-point ${connected ? 'status-point-on' : ''}`} /> {connectionStatus}</span><span><ShieldCheck size={13} /> Server-verified account</span></div></div>{authUser ? <button className="secondary-button" onClick={onSignOut}>Sign out <LogOut size={14} /></button> : <button className="google-signin-button" onClick={onConnect} disabled={authLoading}><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.1c-1.8 1.2-4 1.9-6.8 1.9-5.2 0-9.6-3.5-11.2-8.2H5.9V33C9.3 39.7 16.1 44 24 44z"/><path fill="#FBBC05" d="M12.8 27.7a12 12 0 0 1 0-7.4V15H5.9a20 20 0 0 0 0 17.9z"/><path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4 16.1 4 9.3 8.3 5.9 15l6.9 5.3c1.6-4.7 6-8.2 11.2-8.2z"/></svg>{authLoading ? 'Checking…' : 'Continue with Google'}</button>}</section><div className="profile-grid"><section className="section-card"><div className="section-header"><div><h2>Account connections</h2><p>Live status returned by the server.</p></div></div><ConnectionRow icon={Mail} title="Google account" detail={authUser?.email || 'Sign in with your Google account'} status={authUser ? 'Signed in' : authLoading ? 'Checking…' : 'Not signed in'} /><ConnectionRow icon={Globe2} title="Browser extension" detail="The extension must share this authenticated account" status={services.extension_connected ? 'Connected' : 'Not linked'} /><ConnectionRow icon={CreditCard} title="Payout service" detail="Real payouts require an approved provider" status={services.payout_enabled ? 'Enabled' : 'Not enabled'} /></section><section className="section-card"><div className="section-header"><div><h2>Connection details</h2><p>Current app/server state.</p></div><Settings2 size={18} /></div><div className="empty-state"><LockKeyhole size={22} /><strong>{connected ? 'Account data loaded' : 'Account not connected'}</strong><span>{backendState.message}</span></div>{!authUser && <button className="google-signin-button settings-action" onClick={onConnect} disabled={authLoading}><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.1c-1.8 1.2-4 1.9-6.8 1.9-5.2 0-9.6-3.5-11.2-8.2H5.9V33C9.3 39.7 16.1 44 24 44z"/><path fill="#FBBC05" d="M12.8 27.7a12 12 0 0 1 0-7.4V15H5.9a20 20 0 0 0 0 17.9z"/><path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4 16.1 4 9.3 8.3 5.9 15l6.9 5.3c1.6-4.7 6-8.2 11.2-8.2z"/></svg>{authLoading ? 'Checking…' : 'Continue with Google'}</button>}{connected && <button className="secondary-button settings-action" onClick={() => notify('Use the refresh button in the top bar to reload server data.')}>Refresh guidance</button>}</section></div><section className="section-card account-safety"><span className="safety-icon"><LockKeyhole size={20} /></span><div><h2>Data safety</h2><p>The dashboard uses an authenticated API response. Wallet balances, creator attribution and withdrawals must be validated and stored by the server, not trusted from browser storage.</p></div><button className="text-link" onClick={() => navigate('help')}>Read help <ArrowRight size={14} /></button></section></>;
}

function ConnectionRow({ icon: Icon, title, detail, status }) { return <div className="connection-row"><span className="connection-icon"><Icon size={17} /></span><div className="connection-copy"><strong>{title}</strong><small>{detail}</small></div><span className="connection-status"><span />{status}</span></div>; }

function HelpPage({ notify }) { const [openFaq, setOpenFaq] = useState(0); const faqs = [
  ['Are earnings active?', 'Earnings appear only when the configured backend returns verified ad events. This app does not make up a balance or credit client-side rewards.'],
  ['Can I withdraw money?', 'The withdrawal form is enabled only when the authenticated backend marks payout service as enabled. The server must validate balance and eligibility, then use a real payout provider.'],
  ['Will the extension share my account?', 'The extension must authenticate with the same Ads+ backend. The dashboard reads the extension status returned by that server.'],
  ['How will creator codes work?', 'The dashboard submits the code to the backend. The server must validate the active code, record its creator, and preserve historical attribution.'],
]; return <><PageHeading eyebrow="ADS+ SUPPORT" title="Help centre" subtitle="Clear information about account setup, rewards and withdrawals." /><section className="help-hero"><div className="help-orb large"><Headphones size={25} /></div><div><div className="eyebrow">ADS+ SUPPORT</div><h2>We’ll keep it clear.</h2><p>Connect services before using account features.</p></div><button className="secondary-button" onClick={() => notify('Support inbox needs to be configured.') }><MessageCircle size={15} /> Contact support</button></section><section className="section-card faq-card"><div className="section-header"><div><h2>Frequently asked questions</h2><p>Tap a question to read the answer.</p></div><CircleHelp size={19} /></div>{faqs.map(([q,a],i)=><div className={`faq-item ${openFaq===i?'faq-open':''}`} key={q}><button onClick={() => setOpenFaq(openFaq===i?-1:i)} aria-expanded={openFaq===i}><span>{q}</span><span className="faq-toggle">{openFaq===i?<X size={15}/>:<Plus size={15}/>}</span></button>{openFaq===i&&<p>{a}</p>}</div>)}</section><section className="section-card support-info-grid"><div><ShieldCheck size={19}/><strong>Safety first</strong><p>Never share a banking PIN, UPI PIN or password with support.</p></div><div><Smartphone size={19}/><strong>Built for mobile</strong><p>The interface adapts to small screens and desktop layouts.</p></div><div><CircleAlert size={19}/><strong>Setup status</strong><p>Authentication, extension sync and payouts still need to be configured.</p></div></section></>; }

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
