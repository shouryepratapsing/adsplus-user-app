import React, { useEffect, useRef, useState } from 'react';

import { createRoot } from 'react-dom/client';
import {
  Activity, Moon, Sun, RefreshCw, ArrowRight, ArrowUpRight, CheckCircle2,
  ChevronRight, CircleAlert, CircleHelp, Clock3, CreditCard, Copy, Eye, EyeOff,
  Headphones, Home, LockKeyhole,
  Menu, MessageCircle, Plus, Settings2, ShieldCheck, Wallet, X, UserRound, ChartNoAxesCombined, Mail
} from 'lucide-react';
import './styles.css';
import './update.css';
import './dark-mode.css';
import './mobile-polish.css';
import './demo-nav.css';
import { formatDateTime, formatINRFromPaise } from './adsplus-api.js';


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
  const motion = {
    home: [
      { transform: 'translateY(0) scale(1)' },
      { transform: 'translateY(-3px) scale(1.12)', offset: .4 },
      { transform: 'translateY(0) scale(1)' }
    ],
    earnings: [
      { transform: 'rotate(0) scale(1)' },
      { transform: 'rotate(-16deg) scale(1.15)', offset: .45 },
      { transform: 'rotate(0) scale(1)' }
    ],
    wallet: [
      { transform: 'scale(1)' },
      { transform: 'scale(1.26)', offset: .35 },
      { transform: 'scale(.92)', offset: .65 },
      { transform: 'scale(1)' }
    ],
    profile: [
      { transform: 'scaleY(1)' },
      { transform: 'scaleY(1.22)', offset: .5 },
      { transform: 'scaleY(1)' }
    ]
  };
  el.animate(motion[button.dataset.mobileNavId] || motion.home, {
    duration: 420,
    easing: 'cubic-bezier(.34,1.3,.64,1)'
  });
}

const DEMO_USER = Object.freeze({
  uid: 'adsplus-demo-account',
  email: 'demo@adsplus.local',
  displayName: 'Ads+ Demo'
});

function makeDemoDashboard() {
  const now = Date.now();
  const ago = (hours) => new Date(now - hours * 60 * 60 * 1000).toISOString();
  const rewards = [
    { id: 'demo-reward-001', kind: 'reward', type: 'reward', label: 'Verified ad reward', description: 'Verified ad reward', status: 'pending', amount_milli_paise: '12500', amount_paise: '12', created_at: ago(5), available_at: ago(-30 * 24) },
    { id: 'demo-reward-002', kind: 'reward', type: 'reward', label: 'Sponsored link view', description: 'Sponsored link view', status: 'credited', amount_milli_paise: '87500', amount_paise: '87', created_at: ago(44), available_at: ago(14) },
    { id: 'demo-reward-003', kind: 'reward', type: 'reward', label: 'Verified ad reward', description: 'Verified ad reward', status: 'credited', amount_milli_paise: '80000', amount_paise: '80', created_at: ago(96), available_at: ago(66) }
  ];
  const payouts = [
    { id: 'demo-payout-001', type: 'payout', label: 'Payout request', description: 'Payout request', status: 'paid', amount_paise: '5000', created_at: ago(120) }
  ];
  const history = [...rewards, ...payouts].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  return {
    user: { id: DEMO_USER.uid, email: DEMO_USER.email, display_name: DEMO_USER.displayName },
    wallet: { available_paise: '12500', pending_paise: '1250', total_earned_paise: '18000' },
    services: { payout_enabled: true },
    recent_activity: history.slice(0, 8),
    reward_ledger: rewards,
    withdrawals: payouts,
    earnings: { demo: true }
  };
}

function App() {
  const [page, setPage] = useState('home');
  const [darkMode, setDarkMode] = useState(() => { try { return window.localStorage.getItem('adsplus.theme') === 'dark'; } catch { return false; } });
  const [showBalances, setShowBalances] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [dashboard, setDashboard] = useState(makeDemoDashboard);
  const [refreshKey, setRefreshKey] = useState(0);
  const [backendState, setBackendState] = useState({ status: 'connected', message: 'Demo mode — sample data only.' });
  const authUser = DEMO_USER;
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

    const dockPalettes = [
      ['linear-gradient(135deg, #0284c7, #2563eb)', 'rgba(37, 99, 235, .42)'],
      ['linear-gradient(135deg, #ea580c, #f97316)', 'rgba(249, 115, 22, .38)'],
      ['linear-gradient(135deg, #e11d48, #f43f5e)', 'rgba(225, 29, 72, .36)'],
      ['linear-gradient(135deg, #059669, #10b981)', 'rgba(16, 185, 129, .35)']
    ];
    const activeIndex = Math.max(0, NAV.findIndex((item) => item.id === page));
    const palette = dockPalettes[activeIndex % dockPalettes.length];
    pill.style.background = palette[0];
    pill.style.boxShadow = '0 8px 24px -10px ' + palette[1] + ', inset 0 1px 2px rgba(255,255,255,.42)';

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
    setDashboard(makeDemoDashboard());
    setBackendState({ status: 'connected', message: 'Demo mode — all figures are sample data. Nothing is connected to Ads+ services.' });
  }, [refreshKey]);

  const requestWithdrawal = async ({ amount, upiId }) => {
    const amountText = String(amount ?? '').trim();
    if (!/^\d+(?:\.\d{1,2})?$/.test(amountText)) throw new Error('Enter an amount with up to 2 decimal places.');
    const [whole, fraction = ''] = amountText.split('.');
    const paise = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
    if (paise < 2000n) throw new Error('Minimum payout is ₹20.');
    if (!upiId || !upiId.trim()) throw new Error('Enter a demo payout ID.');
    return { demo: true, message: 'Demo only — no payout request was sent.' };
  };

  const profile = dashboard?.user || dashboard?.profile || {};
  const navItems = NAV;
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
      <div className="side-user"><div className="avatar">{String(authUser?.displayName || profile.display_name || profile.name || 'A').slice(0,1).toUpperCase()}</div><div className="side-user-copy"><strong>{authUser?.displayName || profile.display_name || profile.name || 'Ads+ account'}</strong><small>{profile.email || (backendState.status === 'connected' ? 'Connected' : 'Not connected')}</small></div><button className="icon-quiet" onClick={() => navigate('profile')} aria-label="Open profile"><ChevronRight size={16} /></button></div>
    </aside>
    {menuOpen && <button className="scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
    <div className="main-column">
      <header className="topbar"><div className="topbar-left"><button className="mobile-menu icon-quiet" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? 'Close menu' : 'Open menu'}>{menuOpen ? <X size={21} /> : <Menu size={21} />}</button><div className="breadcrumb"><strong>{pageLabel(page)}</strong></div><span className="demo-pill"><span className="demo-dot" /> DEMO MODE</span></div><div className="topbar-actions"><button type="button" className={`theme-toggle ${darkMode ? 'is-dark' : 'is-light'}`} role="switch" aria-checked={darkMode} aria-label={darkMode ? 'Turn dark mode off' : 'Turn dark mode on'} title={darkMode ? 'Dark mode: on' : 'Dark mode: off'} onClick={() => setDarkMode((value) => !value)}><span className="theme-toggle-icon">{darkMode ? <Sun size={17} /> : <Moon size={17} />}</span><span className="theme-toggle-label">Dark mode</span><span className="theme-switch-track"><span className="theme-switch-thumb" /></span></button><button type="button" className={`refresh-btn icon-quiet ${backendState.status === 'checking' ? 'is-refreshing' : ''}`} aria-label="Refresh account information" title="Refresh account information" onClick={refreshData}><RefreshCw size={18} /></button><button className="top-avatar" onClick={() => navigate('profile')} aria-label="Your profile">{String(profile.display_name || profile.name || 'A').slice(0,1).toUpperCase()}</button></div></header>
      <main className="page-content">
        {page === 'home' && <HomePage navigate={navigate} dashboard={dashboard} backendState={backendState} showBalances={showBalances} setShowBalances={setShowBalances} />}
        {page === 'earnings' && <EarningsPage navigate={navigate} dashboard={dashboard} backendState={backendState} />}
        {page === 'wallet' && <WalletPage notify={notify} dashboard={dashboard} backendState={backendState} onWithdraw={requestWithdrawal} showBalances={showBalances} setShowBalances={setShowBalances} />}
        {page === 'profile' && <ProfilePage navigate={navigate} notify={notify} dashboard={dashboard} backendState={backendState} authUser={authUser} />}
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
      subtitle="Sample account preview. No live account is connected."
      action={<span className="profile-status"><span className={`status-point ${connected ? 'status-point-on' : ''}`} /> Demo preview</span>}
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

function ProfilePage({ navigate, notify, dashboard, backendState, authUser }) {
  const connected = backendState.status === 'connected' && Boolean(dashboard);
  const profile = dashboard?.user || dashboard?.profile || {};
  const services = dashboard?.services || {};
  const connectionStatus = connected ? 'Demo account' : backendState.status === 'error' ? 'Preview error' : 'Demo preview';
  return <>
    <PageHeading title="Profile & settings" subtitle="Explore the demo profile and account preferences." />
    <section className="profile-hero">
      <div className="profile-avatar-large">A</div>
      <div className="profile-main-copy">
        <h2>Ads+ Demo</h2>
        <p>demo@adsplus.local</p>
        <div className="profile-chips">
          <span><span className="status-point status-point-on" /> Demo account</span>
          <span><ShieldCheck size={13} /> Preview only</span>
        </div>
      </div>
      <span className="demo-pill"><span className="demo-dot" /> SAMPLE PROFILE</span>
    </section>
    <div className="profile-grid">
      <section className="section-card">
        <div className="section-header"><div><h2>Account connections</h2><p>This isolated preview does not connect to an external account.</p></div></div>
        <ConnectionRow icon={UserRound} title="Demo profile" detail="Local sample profile — no Google sign-in" status="Preview" />
        <ConnectionRow icon={CreditCard} title="Payout service" detail="No payment provider is connected in this demo." status="Demo only" />
      </section>
      <section className="section-card">
        <div className="section-header"><div><h2>Account details</h2><p>Sample information for preview purposes.</p></div><Settings2 size={18} /></div>
        <SweetEmptyBox title="Demo profile loaded" icon={LockKeyhole} />
        <button className="secondary-button settings-action" onClick={() => notify('Demo mode — settings are not saved to a live account.')}>Preview settings</button>
      </section>
    </div>
    <section className="section-card account-safety">
      <span className="safety-icon"><LockKeyhole size={20} /></span>
      <div><h2>Data safety</h2><p>This preview uses local sample data only. It does not connect to Google, Ads+ APIs, a wallet or a payment provider.</p></div>
      <button className="text-link" onClick={() => navigate('help')}>Read help <ArrowRight size={14} /></button>
    </section>
  </>;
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
    await Promise.resolve();
    setMessage('');
    setStatus('Demo only — this message was not sent to Ads+.');
    setSending(false);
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

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
