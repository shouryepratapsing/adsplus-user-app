import React, { useEffect, useRef, useState } from 'react';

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
import { authClient } from './auth-client.js';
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

// Android keeps a native Firebase session as well as the Firebase JS session.
// Prefer the native SDK's freshly minted ID token for API calls, but ensure it
// belongs to the same Firebase UID as the JS session used by the UI.
let nativeIdTokenPromise = null;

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

async function getFreshAdsPlusIdToken(user) {
  if (Capacitor.isNativePlatform()) {
    if (!nativeIdTokenPromise) {
      nativeIdTokenPromise = (async () => {
        const current = await FirebaseAuthentication.getCurrentUser();
        const nativeUser = current?.user;
        if (nativeUser?.uid && user?.uid && nativeUser.uid !== user.uid) {
          throw Object.assign(
            new Error('Android Firebase sessions do not match. Sign out and sign in again.'),
            { code: 'adsplus/native-session-mismatch' }
          );
        }

        const result = await FirebaseAuthentication.getIdToken({ forceRefresh: true });
        if (result?.token) return result.token;
        throw Object.assign(
          new Error('Android Firebase did not return an ID token. Sign in again.'),
          { code: 'adsplus/native-token-missing' }
        );
      })().finally(() => {
        nativeIdTokenPromise = null;
      });
    }

    try {
      return await nativeIdTokenPromise;
    } catch (error) {
      if (error?.code === 'adsplus/native-session-mismatch') throw error;
      console.warn('Ads+ native Firebase token refresh failed; falling back to JS Auth.', {
        code: String(error?.code || 'unknown')
      });
    }
  }

  if (!Capacitor.isNativePlatform()) return '';
  if (user) return user.getIdToken(true);
  return getAccessToken();
}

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
  const mobileTabbarRef = useRef(null);
  const mobileTabbarPillRef = useRef(null);
  const previousMobileNavPositionRef = useRef(null);

  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3600);
  };
  const navigate = (target) => {
    const nextPath = target === 'admin' ? '/admin' : '/';
    if (target !== page || window.location.pathname !== nextPath) {
      window.history.pushState(
        { ...(window.history.state || {}), adsPlusPage: target },
        '',
        nextPath
      );
    }
    setPage(target);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const refreshData = () => setRefreshKey((v) => v + 1);

  // Keep one shared active pill mounted so it can glide between all mobile tabs.
  // The same effect runs for taps and browser/Android Back navigation.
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

    // Re-measure on viewport changes without interrupting normal tab animations.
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
    // Store the current view in the history entry so Android/browser Back
    // returns to the previously selected tab instead of always jumping Home.
    window.history.replaceState(
      { ...(window.history.state || {}), adsPlusPage: page },
      '',
      window.location.href
    );
    const onPopState = (event) => {
      const previousPage = event.state?.adsPlusPage;
      const knownPages = ['home', 'earnings', 'wallet', 'profile', 'help', 'admin'];
      setPage(knownPages.includes(previousPage)
        ? previousPage
        : window.location.pathname.startsWith('/admin') ? 'admin' : 'home');
      setMenuOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    let active = true;
    if (!Capacitor.isNativePlatform()) {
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
    }
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!active) return;
      setAuthUser(user);
      if (user) {
        setLoginError('');
        getFreshAdsPlusIdToken(user).then((token) => {
          if (!active) return;
          setAccessToken(token);
          refreshData();
        }).catch((error) => {
          console.error('Firebase token refresh failed:', error);
          if (active) setLoginError(authErrorMessage(error));
        });
      } else clearAccessToken();
      setAuthLoading(false);
    }, (error) => {
      console.error('Firebase auth state error:', error);
      if (active) { setLoginError(authErrorMessage(error)); setAuthLoading(false); }
    });
    return () => { active = false; unsubscribe(); };
  }, []);

  // Better Auth restores browser sessions from its HttpOnly cookie on page load.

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
      try {
        let token = authUser ? await getFreshAdsPlusIdToken(authUser) : getAccessToken();
        if (!token) {
          setDashboard(null);
          setBackendState({ status: 'signed_out', message: 'Sign in to load your authenticated Ads+ account earnings.' });
          return;
        }
        if (authUser) setAccessToken(token);

        const loadAccount = async (idToken) => {
          const results = await Promise.allSettled([
            apiRequest('/v1/me/earnings', { accessToken: idToken }),
            apiRequest('/v1/me/earnings/history?limit=50&offset=0', { accessToken: idToken }),
            apiRequest('/v1/payouts?limit=50&offset=0', { accessToken: idToken })
          ]);
          const failed = results.find((result) => result.status === 'rejected');
          if (failed) throw failed.reason;
          return results.map((result) => result.value);
        };

        let accountData;
        try {
          accountData = await loadAccount(token);
        } catch (error) {
          if (!authUser || error?.status !== 401) throw error;
          token = await getFreshAdsPlusIdToken(authUser);
          setAccessToken(token);
          accountData = await loadAccount(token);
        }
        const [earnings, history, payoutResponse] = accountData;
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
          user: { id: authUser?.uid || authUser?.id || '', email: authUser?.email || '', display_name: authUser?.displayName || authUser?.name || '' },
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
        setBackendState({ status: authUser ? 'error' : 'signed_out', message: error?.message || 'Could not load live Ads+ earnings.' });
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
        const result = await authClient.signIn.social({
          provider: 'google',
          callbackURL: window.location.href
        });
        if (result?.error) throw new Error(result.error.message || 'Google sign-in failed.');
        return;
      }
      const token = await getFreshAdsPlusIdToken(user);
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

  const submitEmailAuth = async ({ email, password, displayName, mode }) => {
    setAuthBusy(true);
    setLoginError('');
    try {
      if (Capacitor.isNativePlatform()) {
        throw new Error('Email/password sign-in is being enabled for the web app first. Use the existing Google sign-in on this mobile build.');
      }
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

  const signOut = async () => {
    try {
      if (Capacitor.isNativePlatform()) {
        await FirebaseAuthentication.signOut();
        await firebaseSignOut(auth);
      } else {
        await authClient.signOut();
      }
      clearAccessToken();
      setAuthUser(null);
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
    const payoutRequest = (token) => apiRequest('/v1/payouts', {
      method: 'POST',
      body: { amount_paise: paise.toString(), upi_id: upiId.trim() },
      accessToken: token,
      headers: { 'Idempotency-Key': payoutIdempotencyKey },
    });
    let result;
    try {
      let token = authUser ? await getFreshAdsPlusIdToken(authUser) : getAccessToken();
      if (authUser) setAccessToken(token);
      try {
        result = await payoutRequest(token);
      } catch (error) {
        if (!authUser || error?.status !== 401) throw error;
        token = await getFreshAdsPlusIdToken(authUser);
        setAccessToken(token);
        result = await payoutRequest(token);
      }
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
  if (authLoading) return <AuthLoadingScreen />;
  if (!authUser) return <AuthGate onGoogleSignIn={connectAccount} onEmailSubmit={submitEmailAuth} loading={authBusy} error={loginError} />;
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
      <div className="side-user"><div className="avatar">{String(authUser?.displayName || authUser?.name || profile.display_name || profile.name || 'A').slice(0,1).toUpperCase()}</div><div className="side-user-copy"><strong>{authUser?.displayName || profile.display_name || profile.name || 'Ads+ account'}</strong><small>{profile.email || (backendState.status === 'connected' ? 'Connected' : 'Not connected')}</small></div><button className="icon-quiet" onClick={() => navigate('profile')} aria-label="Open profile"><ChevronRight size={16} /></button></div>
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

function AuthGate({ onGoogleSignIn, onEmailSubmit, loading, error }) {
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const submit = (event) => {
    event.preventDefault();
    onEmailSubmit({ email: email.trim(), password, displayName: displayName.trim(), mode });
  };
  return <div className="ads-auth-page">
    <div className="ads-auth-shell">
      <div className="ads-auth-brand">
        <div className="ads-auth-logo-wrap"><img src="/adsplus-logo-white.svg" alt="Ads+" /></div>
        <span className="ads-auth-brand-caption">REWARDS, REIMAGINED</span>
      </div>
      <section className="ads-auth-card">
        <div className="ads-auth-eyebrow">YOUR ACCOUNT STARTS HERE</div>
        <h1>{mode === 'signup' ? 'Create your Ads+ account.' : 'Welcome to Ads+.'}</h1>
        <p className="ads-auth-subtitle">Sign in to view your verified earnings, wallet and reward history.</p>
        <button className="ads-auth-google" onClick={onGoogleSignIn} disabled={loading}>
          {loading ? <span className="ads-auth-button-spinner" /> : <GoogleMark />}
          <span>{loading ? 'Connecting…' : 'Continue with Google'}</span>
          {!loading && <ArrowRight size={17} />}
        </button>
        <div className="ads-auth-divider"><span>OR USE EMAIL</span></div>
        <form className="ads-auth-email-form" onSubmit={submit}>
          {mode === 'signup' && <label>Full name<input autoComplete="name" value={displayName} onChange={event => setDisplayName(event.target.value)} required minLength={2} /></label>}
          <label>Email address<input type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required /></label>
          <label>Password<input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={event => setPassword(event.target.value)} required minLength={10} /></label>
          <button className="primary-button form-submit" type="submit" disabled={loading}>{loading ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'} <ArrowRight size={15} /></button>
        </form>
        <button className="text-link ads-auth-mode-toggle" type="button" onClick={() => setMode(mode === 'signup' ? 'signin' : 'signup')}>{mode === 'signup' ? 'Already have an account? Sign in' : 'New to Ads+? Create an account'}</button>
        {error && <div className="ads-auth-message error" role="alert">{error}</div>}
        <div className="ads-auth-assurance"><ShieldCheck size={16} /><span>Secure sign-in with verified email and protected sessions.</span></div>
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
    <PageHeading eyebrow="YOUR ADS+ WORKSPACE" title="Welcome to Ads+." subtitle="Your earnings, rewards and wallet in one place." action={<span className="profile-status"><span className={`status-point ${connected ? 'status-point-on' : ''}`} /> {connected ? 'Account connected' : backendState.status === 'error' ? 'Temporarily unavailable' : backendState.status === 'checking' ? 'Loading account…' : 'Account not linked'}</span>} />
    {backendState.status === 'error' && <p className="muted-copy" role="status">Account connection detail: {String(backendState.message || 'unknown error').replace(/\s+/g, ' ').slice(0, 120)}</p>}
    <div className="hero-grid">
      <section className="wallet-hero"><div className="wallet-hero-top"><span className="hero-kicker"><Wallet size={15} /> AVAILABLE BALANCE</span><Eye size={17} /></div><div className="hero-amount">{formatINRFromPaise(connected ? wallet.available_paise : undefined)}</div><div className="hero-under">{connected ? 'Available to withdraw' : 'Your balance will appear here'}</div><div className="hero-rule" /><div className="hero-bottom"><div><small>Total earned</small><strong>{formatINRFromPaise(connected ? wallet.total_earned_paise : undefined)}</strong></div><div><small>Pending rewards</small><strong>{formatINRFromPaise(connected ? wallet.pending_paise : undefined)}</strong></div><button className="hero-button" onClick={() => navigate('wallet')}>Wallet <ArrowUpRight size={16} /></button></div><div className="hero-glow hero-glow-one" /><div className="hero-glow hero-glow-two" /></section>
      <section className="daily-card card-surface"><div className="section-kicker"><span className="kicker-icon lavender-icon"><Sparkles size={16} /></span><span>YOUR ACTIVITY</span></div><div className="daily-stat"><strong>{countLabel(connected ? metrics.verified_events_today : undefined)}</strong></div><p className="muted-copy">Verified events today</p><div className="empty-state"><Activity size={22} /><strong>{connected ? 'Verified Ads+ activity' : 'No activity yet'}</strong><span>{connected ? 'Only eligible, verified rewards are included.' : 'Your verified reward activity will appear here when you start earning.'}</span></div><button className="subtle-link" onClick={() => navigate('earnings')}>View earnings <ArrowRight size={15} /></button></section>
    </div>
    <div className="section-title-row"><div><h2>Reward modes</h2><p>Your sponsored-link reward status.</p></div><span className="mode-count">{connected ? 'Available' : 'Pending'}</span></div>
    <div className="mode-grid"><ModeCard icon={Link2} title="Sponsored link" label="LINK AD" detail="A clearly labeled sponsored link shown during AI generation. Ads+ does not read or change your prompt or AI response." active={Boolean(modes.sponsored_link)} /></div>
    <div className="two-column-section"><section className="section-card"><div className="section-header"><div><h2>Recent activity</h2><p>Your latest verified reward activity.</p></div><button className="text-link" onClick={() => navigate('earnings')}>See all <ArrowRight size={14} /></button></div><ActivityList items={connected ? activity.slice(0, 4) : []} emptyTitle="No reward activity yet" emptyText={connected ? 'There are no recent rewards for this account.' : 'Your verified rewards will appear here.'} /></section><section className="section-card share-card"><div className="section-header"><div><h2>Reward distribution</h2><p>Current planned formula</p></div><span className="small-icon"><ShieldCheck size={18} /></span></div><div className="formula-line"><span>User reward</span><strong>65%</strong></div><div className="formula-line"><span>Ads+ platform</span><strong>35%</strong></div><p className="disclaimer">Eligible sponsored-link revenue is split 65% to users and 35% to Ads+.</p></section></div>
  </>;
}

function ModeCard({ icon: Icon, title, label, detail, active }) { return <section className="mode-card"><div className="mode-card-top"><span className="mode-icon brown"><Icon size={19} /></span><span className={`connection-status ${active ? 'connection-active' : ''}`}><span /> {active ? 'Active' : 'Not active'}</span></div><div className="mode-label">{label}</div><h3>{title}</h3><p>{detail}</p><div className="mode-status"><span className={active ? 'status-on' : 'status-off'} /> {active ? 'Enabled by Ads+ service' : 'Not enabled by Ads+ service'}</div></section>;}

function EarningsPage({ navigate, dashboard, backendState }) {
  const connected = backendState.status === 'connected' && Boolean(dashboard);
  const wallet = dashboard?.wallet || {};
  const records = Array.isArray(dashboard?.reward_ledger) ? dashboard.reward_ledger : (Array.isArray(dashboard?.recent_activity) ? dashboard.recent_activity : []);
  return <><PageHeading eyebrow="YOUR REWARD HISTORY" title="Earnings" subtitle="Your verified earnings and reward history." /><div className="earnings-summary-grid"><SummaryCard label="Total earnings" value={formatINRFromPaise(connected ? wallet.total_earned_paise : undefined)} note="Verified total" icon={ChartNoAxesCombined} tone="brown" /><SummaryCard label="Available" value={formatINRFromPaise(connected ? wallet.available_paise : undefined)} note="Available to withdraw" icon={Wallet} tone="lavender" /><SummaryCard label="Pending" value={formatINRFromPaise(connected ? wallet.pending_paise : undefined)} note="Awaiting release" icon={Clock3} tone="platinum" /></div><section className="section-card earnings-chart-card"><div className="section-header"><div><h2>Reward activity</h2><p>Your verified reward activity.</p></div></div><ActivityList items={connected ? records.slice(0, 8) : []} emptyTitle="No earnings yet" emptyText={connected ? 'There are no reward entries for this account yet.' : 'Your verified earnings will appear here.'} /></section><section className="section-card"><div className="section-header"><div><h2>Reward ledger</h2><p>Verified reward records.</p></div><span className="record-count">{connected ? `${records.length} records` : 'No records yet'}</span></div>{connected && records.length > 0 ? <><div className="ledger-header"><span>ACTIVITY</span><span>DATE</span><span>STATUS</span><span>AMOUNT</span></div>{records.map((item, index) => <div className="ledger-row" key={item.id || `${item.created_at || 'record'}-${index}`}><div className="ledger-activity"><span className="activity-icon"><Activity size={15} /></span><div><strong>{item.label || item.description || item.type || 'Reward event'}</strong><small>{item.reference || item.id || 'Reward record'}</small></div></div><span className="ledger-date">{formatDateTime(item.created_at)}</span><span><em className="status-tag">{item.status || 'verified'}</em></span><strong className="ledger-amount">{formatINRFromPaise(item.amount_paise)}</strong></div>)}</> : <div className="empty-state"><ChartNoAxesCombined size={22} /><strong>No reward records</strong><span>{connected ? 'There are currently no reward-ledger entries for this account.' : 'The app will not estimate earnings locally.'}</span></div>}</section></>;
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
      notify(result?.message || 'Your withdrawal request was submitted.');
      setAmount('');
      setUpiId('');
    } catch (error) {
      notify(error?.message || 'Withdrawal request failed.');
    } finally { setSending(false); }
  };
  return <><PageHeading eyebrow="WALLET & PAYOUTS" title="Wallet" subtitle="Your available balance and payout history." /><section className="wallet-page-grid"><section className="wallet-main-card"><div className="wallet-main-top"><span><Wallet size={16} /> AVAILABLE BALANCE</span><LockKeyhole size={16} /></div><strong>{formatINRFromPaise(connected ? wallet.available_paise : undefined)}</strong><p>{connected ? 'Verified balance' : 'Your balance will appear here'}</p><div className="wallet-mini-stats"><div><small>Pending rewards</small><b>{formatINRFromPaise(connected ? wallet.pending_paise : undefined)}</b></div><div><small>Total earned</small><b>{formatINRFromPaise(connected ? wallet.total_earned_paise : undefined)}</b></div></div></section><section className="section-card withdraw-card"><div className="section-header"><div><h2>Withdraw funds</h2><p>{payoutEnabled ? 'Request a withdrawal from your available balance.' : 'Withdrawals are not available right now.'}</p></div><span className="small-icon"><ArrowUpRight size={18} /></span></div><div className="warning-callout"><CircleAlert size={17} /><p><strong>{payoutEnabled ? 'Eligibility check.' : 'Not available yet.'}</strong> {payoutEnabled ? 'Your available balance and account eligibility are checked before a request is accepted.' : 'Withdrawals are not available right now.'}</p></div><form className="withdraw-form" onSubmit={submit}><label htmlFor="withdraw-amount">Amount (INR)</label><div className="amount-input-wrap"><span>₹</span><input id="withdraw-amount" type="number" inputMode="decimal" min="20" step="0.01" placeholder="Enter amount" value={amount} onChange={(event) => setAmount(event.target.value)} disabled={!payoutEnabled || sending} required /></div><label htmlFor="withdraw-upi">UPI ID / payout destination</label><input id="withdraw-upi" type="text" autoComplete="off" placeholder="Enter your approved payout ID" value={upiId} onChange={(event) => setUpiId(event.target.value)} disabled={!payoutEnabled || sending} required /><p className="field-helper">Your payout details are used to process your withdrawal request.</p><button className="primary-button form-submit" type="submit" disabled={!payoutEnabled || sending}>{sending ? 'Submitting…' : payoutEnabled ? 'Request withdrawal' : 'Withdrawals unavailable'} <LockKeyhole size={15} /></button></form></section></section><section className="section-card payment-explainer"><div className="explainer-icon"><ShieldCheck size={19} /></div><div><h2>Secure payout process</h2><p>Your available balance and payout result are verified before a withdrawal is processed.</p></div></section><section className="section-card"><div className="section-header"><div><h2>Withdrawal activity</h2><p>Your recent withdrawal requests.</p></div></div><ActivityList items={connected ? withdrawals : []} emptyTitle="No live withdrawal records" emptyText="Your withdrawal history will appear here." /></section></>;
}

function RuleRow({ number, title, detail }) { return <div className="rule-row"><span className="rule-number">{number}</span><div><strong>{title}</strong><p>{detail}</p></div><CheckCircle2 size={17} className="rule-check" /></div>; }

function ProfilePage({ navigate, notify, dashboard, backendState, authUser, authLoading, onConnect, onSignOut }) {
  const connected = backendState.status === 'connected' && Boolean(dashboard);
  const profile = dashboard?.user || dashboard?.profile || {};
  const services = dashboard?.services || {};
  const connectionStatus = connected ? 'Connected' : backendState.status === 'not_configured' ? 'Needs setup' : backendState.status === 'error' ? 'Connection error' : 'Not linked';
  return <><PageHeading eyebrow="YOUR ACCOUNT" title="Profile & settings" subtitle="Your Ads+ account details and connected services." /><section className="profile-hero"><div className="profile-avatar-large">{String(profile.display_name || profile.name || 'A').slice(0,1).toUpperCase()}</div><div className="profile-main-copy"><h2>{profile.display_name || profile.name || 'Ads+ account'}</h2><p>{authUser?.email || profile.email || 'No Ads+ account signed in'}</p><div className="profile-chips"><span><span className={`status-point ${connected ? 'status-point-on' : ''}`} /> {connectionStatus}</span><span><ShieldCheck size={13} /> Server-verified account</span></div></div>{authUser ? <button className="secondary-button" onClick={onSignOut}>Sign out <LogOut size={14} /></button> : <button className="google-signin-button" onClick={onConnect} disabled={authLoading}><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.1c-1.8 1.2-4 1.9-6.8 1.9-5.2 0-9.6-3.5-11.2-8.2H5.9V33C9.3 39.7 16.1 44 24 44z"/><path fill="#FBBC05" d="M12.8 27.7a12 12 0 0 1 0-7.4V15H5.9a20 20 0 0 0 0 17.9z"/><path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4 16.1 4 9.3 8.3 5.9 15l6.9 5.3c1.6-4.7 6-8.2 11.2-8.2z"/></svg>{authLoading ? 'Checking…' : 'Continue with Google'}</button>}</section><div className="profile-grid"><section className="section-card"><div className="section-header"><div><h2>Account connections</h2><p>Services linked to your Ads+ account.</p></div></div><ConnectionRow icon={Mail} title="Google account" detail={authUser?.email || 'Sign in with your Google account'} status={authUser ? 'Signed in' : authLoading ? 'Checking…' : 'Not signed in'} /><ConnectionRow icon={Globe2} title="Browser extension" detail="The extension must share this authenticated account" status={services.extension_connected ? 'Connected' : 'Not linked'} /><ConnectionRow icon={CreditCard} title="Payout service" detail="Real payouts require an approved provider" status={services.payout_enabled ? 'Enabled' : 'Not enabled'} /></section><section className="section-card"><div className="section-header"><div><h2>Connection details</h2><p>Your account connection.</p></div><Settings2 size={18} /></div><div className="empty-state"><LockKeyhole size={22} /><strong>{connected ? 'Account data loaded' : 'Account data temporarily unavailable'}</strong><span>{connected ? 'Your account information is up to date.' : 'Please try again using the refresh button.'}</span></div>{!authUser && <button className="google-signin-button settings-action" onClick={onConnect} disabled={authLoading}><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.1c-1.8 1.2-4 1.9-6.8 1.9-5.2 0-9.6-3.5-11.2-8.2H5.9V33C9.3 39.7 16.1 44 24 44z"/><path fill="#FBBC05" d="M12.8 27.7a12 12 0 0 1 0-7.4V15H5.9a20 20 0 0 0 0 17.9z"/><path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4 16.1 4 9.3 8.3 5.9 15l6.9 5.3c1.6-4.7 6-8.2 11.2-8.2z"/></svg>{authLoading ? 'Checking…' : 'Continue with Google'}</button>}{connected && <button className="secondary-button settings-action" onClick={() => notify('Tap the refresh icon above to try again.')}>Refresh guidance</button>}</section></div><section className="section-card account-safety"><span className="safety-icon"><LockKeyhole size={20} /></span><div><h2>Data safety</h2><p>Your wallet, rewards and withdrawal information are protected and verified before display.</p></div><button className="text-link" onClick={() => navigate('help')}>Read help <ArrowRight size={14} /></button></section></>;
}

function ConnectionRow({ icon: Icon, title, detail, status }) { return <div className="connection-row"><span className="connection-icon"><Icon size={17} /></span><div className="connection-copy"><strong>{title}</strong><small>{detail}</small></div><span className="connection-status"><span />{status}</span></div>; }

function HelpPage({ notify }) { const [openFaq, setOpenFaq] = useState(0); const faqs = [
  ['Are earnings active?', 'Earnings appear when you receive verified ad rewards. Ads+ never estimates or invents a balance.'],
  ['Can I withdraw money?', 'Withdrawals are available when your account is eligible and the payout service is active.'],
  ['Will the extension share my account?', 'Connect the Ads+ browser extension with the same Google account to link your activity.'],
  ['How will creator codes work?', 'Creator code availability and attribution are shown when the feature is active on your account.'],
]; return <><PageHeading eyebrow="ADS+ SUPPORT" title="Help centre" subtitle="Clear information about account setup, rewards and withdrawals." /><section className="help-hero"><div className="help-orb large"><Headphones size={25} /></div><div><div className="eyebrow">ADS+ SUPPORT</div><h2>We’ll keep it clear.</h2><p>Help with rewards, wallet and account settings.</p></div><button className="secondary-button" onClick={() => notify('Support inbox needs to be configured.') }><MessageCircle size={15} /> Contact support</button></section><section className="section-card faq-card"><div className="section-header"><div><h2>Frequently asked questions</h2><p>Tap a question to read the answer.</p></div><CircleHelp size={19} /></div>{faqs.map(([q,a],i)=><div className={`faq-item ${openFaq===i?'faq-open':''}`} key={q}><button onClick={() => setOpenFaq(openFaq===i?-1:i)} aria-expanded={openFaq===i}><span>{q}</span><span className="faq-toggle">{openFaq===i?<X size={15}/>:<Plus size={15}/>}</span></button>{openFaq===i&&<p>{a}</p>}</div>)}</section><section className="section-card support-info-grid"><div><ShieldCheck size={19}/><strong>Safety first</strong><p>Never share a banking PIN, UPI PIN or password with support.</p></div><div><Smartphone size={19}/><strong>Built for mobile</strong><p>The interface adapts to small screens and desktop layouts.</p></div><div><CircleAlert size={19}/><strong>Setup status</strong><p>Check your account status and try again if a feature is unavailable.</p></div></section></>; }

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
