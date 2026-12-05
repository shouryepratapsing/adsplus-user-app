import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, ArrowDownLeft, ArrowRight, ArrowUpRight, Bell, CalendarDays,
  Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleHelp,
  Clock3, Copy, CreditCard, ExternalLink, Eye, FileText, Filter, Globe2,
  HelpCircle, Home, LayoutDashboard, LifeBuoy, Menu, MessageCircle, Monitor,
  MoreHorizontal, Pause, Play, Plus, Search, Settings2, ShieldCheck,
  Smartphone, Sparkles, Wallet, X, Zap, ChartNoAxesCombined, Megaphone,
  MousePointerClick, TrendingUp, Users, Building2, Link2, CircleDollarSign,
  ReceiptText, Send, Languages, Target, PanelLeftClose, Moon, RefreshCw, UserRound, Mail, LockKeyhole, SlidersHorizontal, EyeOff, LogOut
} from 'lucide-react';
import { createAdvertiserProfile, getAdvertiserProfile, getAdvertiserPublicConfig, submitAdvertiserFeedback } from './api.js';
import AuthPage from './AuthPage.jsx';
import { authClient } from './auth-client.js';
import DevOnly from './components/DevOnly.jsx';
import EmptyState from './components/EmptyState.jsx';

const NAV = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'WORKSPACE' },
  { id: 'campaigns', label: 'Campaigns', icon: Megaphone, group: 'WORKSPACE' },
  { id: 'create', label: 'Create ad', icon: Plus, group: 'WORKSPACE', strong: true },
  { id: 'analytics', label: 'Analytics', icon: ChartNoAxesCombined, group: 'INSIGHTS' },
  { id: 'audience', label: 'Audience', icon: Users, group: 'INSIGHTS' },
  { id: 'wallet', label: 'Billing & wallet', icon: Wallet, group: 'BILLING' },
  { id: 'transactions', label: 'Transactions', icon: ReceiptText, group: 'BILLING' },
  { id: 'settings', label: 'Settings', icon: Settings2, group: 'ACCOUNT' },
  { id: 'help', label: 'Help & support', icon: LifeBuoy, group: 'ACCOUNT' },
  { id: 'profile', label: 'Profile', icon: UserRound, group: 'ACCOUNT' }
];

const MOBILE_NAV = [
  { id: 'overview', label: 'Home', icon: Home },
  { id: 'campaigns', label: 'Campaigns', icon: Megaphone },
  { id: 'analytics', label: 'Analytics', icon: ChartNoAxesCombined },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
  { id: 'profile', label: 'Profile', icon: UserRound }
];

const money = (value) => '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number(value || 0));
const number = (value) => new Intl.NumberFormat('en-IN').format(Number(value || 0));
const titleFor = (page) => NAV.find((item) => item.id === page)?.label || 'Overview';

function popTab(button) {
  if (!button || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const content = button.querySelector('[data-nav-content]') || button;
  if (typeof content.animate !== 'function') return;
  content.getAnimations?.().forEach((animation) => animation.cancel());
  content.animate(
    [
      { transform: 'scale(1)' },
      { transform: 'scale(1.15)', offset: 0.4 },
      { transform: 'scale(1)' }
    ],
    { duration: 380, easing: 'cubic-bezier(.34,1.56,.64,1)' }
  );
}

function Brand() {
  return <div className="brand-lockup">
    <img className="brand-logo" src="/adsplus-logo.svg" alt="Ads+ logo"/>
    <span className="brand-name">Ads<span>+</span><small>STUDIO</small></span>
  </div>;
}

function Button({ children, variant = 'primary', icon: Icon, onClick, disabled = false, size = 'normal', type = 'button' }) {
  return <button type={type} className={'button ' + variant + ' ' + size} onClick={onClick} disabled={disabled}>
    {Icon && <Icon size={16} strokeWidth={2.2}/>}
    {children}
  </button>;
}

function Status({ value }) {
  const cls = value === 'Active' ? 'active' : value === 'In review' ? 'review' : value === 'Paused' ? 'paused' : value === 'Completed' ? 'completed' : 'draft';
  return <span className={'status-pill ' + cls}><i/>{value}</span>;
}

function StatCard({ label, value, change, icon: Icon }) {
  return <article className="stat-card">
    <div className="stat-top"><span>{label}</span><span className="stat-icon"><Icon size={17}/></span></div>
    <strong>{value}</strong>
    {change && <div className="stat-foot"><span className="positive"><TrendingUp size={13}/>{change}</span></div>}
  </article>;
}

function PerformanceChart() {
  return <section className="panel chart-panel">
    <div className="panel-heading"><div><h2>Performance overview</h2></div></div>
    <EmptyState icon={Activity} title="No performance data yet" text="Your results will appear here once your first campaign is live."/>
  </section>;
}

function Overview({ config, apiState, go }) {
  const placements = config?.placements || {};
  const placementRows = ['ChatGPT','Claude','Gemini'];
  const [balanceVisible,setBalanceVisible] = useState(true);
  return <div className="page-stack">
    <div className="welcome-row"><div><div className="eyebrow">ADVERTISER WORKSPACE</div><h1>Welcome to Ads+ Studio <span>✦</span></h1><p>Create, manage and track your ads in one place.</p></div><Button icon={Plus} onClick={() => go('create')}>Create campaign</Button></div>
    <DevOnly><div className="demo-notice"><span className="notice-icon"><ShieldCheck size={16}/></span><div><strong>{apiState === 'connected' ? 'Connected to Ads+ API' : 'API connection unavailable'}</strong><p>{apiState === 'connected' ? 'Platform settings below are fetched from the staging API. Account data appears after advertiser sign-in is added.' : 'Could not load live platform configuration. Check the API service and try refreshing.'}</p></div><span className="notice-tag">{apiState === 'connected' ? 'LIVE CONFIG' : 'OFFLINE'}</span></div></DevOnly>
    <section className="advertiser-balance-card">
      <div className="advertiser-balance-top"><span><Wallet size={17}/> AVAILABLE BALANCE</span><button type="button" onClick={()=>setBalanceVisible(v=>!v)} aria-label={balanceVisible?'Hide wallet balance':'Show wallet balance'} title={balanceVisible?'Hide balance':'Show balance'}>{balanceVisible?<Eye size={19}/>:<EyeOff size={19}/>}</button></div>
      <strong>{balanceVisible?'₹0.00':'••••••'}</strong>
      <p>Available wallet balance</p>
      <div className="advertiser-balance-bottom">
        <div><span>Total campaigns</span><strong>0</strong></div>
        <div><span>Verified impressions</span><strong>0</strong></div>
        <div><span>Total spend</span><strong>₹0.00</strong></div>
        <button type="button" onClick={()=>go('wallet')}>Billing & wallet <ArrowUpRight size={15}/></button>
      </div>
    </section>
    <PerformanceChart/>
    <div className="content-grid">
      <DevOnly><section className="panel performance-panel"><div className="panel-heading"><div><h2>Network availability</h2><p>Placement flags returned by the API</p></div></div>
        <div className="platform-performance">{placementRows.map(name => <div className="platform-performance-row" key={name}><span>{name}</span><div className="progress-track"><i style={{width: placements[name] ? '100%' : '0%'}}/></div><strong>{placements[name] ? 'Enabled' : 'Disabled'}</strong></div>)}</div>
      </section></DevOnly>
      <DevOnly><section className="panel wallet-panel"><div className="panel-heading"><div><h2>Campaign settings</h2><p>Fetched from API</p></div><span className="wallet-badge"><Settings2 size={15}/></span></div>
        <div className="balance-amount">{config?.campaigns_enabled ? 'Enabled' : 'Paused'}</div><div className="balance-caption">Campaign creation status</div><div className="wallet-divider"/>
        <div className="wallet-mini-row"><span>Minimum budget</span><strong>{config?.minimum_budget_paise ? money(config.minimum_budget_paise / 100) : 'Not set'}</strong></div>
        <div className="wallet-mini-row"><span>Impression rate</span><strong>{config?.rate_paise ? money(config.rate_paise / 100) : 'Not configured'}</strong></div>
      </section></DevOnly>
    </div>
    <section className="panel"><div className="panel-heading"><div><h2>Your campaigns</h2></div></div><EmptyState icon={Megaphone} title="No campaigns yet" text="Create your first campaign to start reaching your audience." action={<Button icon={Plus} onClick={() => go('create')}>Create campaign</Button>}/></section>
  </div>;
}

function CampaignTable({ campaigns, compact = false }) {
  return <div className="table-scroll"><table className="data-table"><thead><tr><th>Campaign</th><th>Status</th><th>Platforms</th><th>Budget</th><th>Spend</th>{!compact && <th>Impressions</th>}<th>Dates</th><th/></tr></thead><tbody>
    {campaigns.map((c) => <tr key={c.id}><td><div className="campaign-cell"><span className="campaign-avatar">{(c.brand || c.name).slice(0,1)}</span><span><strong>{c.name}</strong><small>{c.brand || 'Your business'} · {c.id}</small></span></div></td><td><Status value={c.status}/></td><td><div className="platform-chips">{(c.platforms || []).map((p) => <span key={p}>{p}</span>)}</div></td><td>{money(c.budget)}</td><td>{money(c.spend)}</td>{!compact && <td>{number(c.impressions)}</td>}<td className="date-cell">{c.date}</td><td><button className="icon-button" aria-label="More campaign options"><MoreHorizontal size={17}/></button></td></tr>)}
    {!campaigns.length && <tr><td colSpan="8" className="empty-cell">No campaigns yet. Create your first campaign to get started.</td></tr>}
  </tbody></table></div>;
}

function Campaigns({ go }) {
  return <div className="page-stack">
    <div className="page-title-row"><div><div className="eyebrow">YOUR ADVERTISING</div><h1>Campaigns</h1><p>Manage and track all your campaigns.</p></div><Button icon={Plus} onClick={() => go('create')}>New campaign</Button></div>
    <div className="stats-grid">
      <StatCard label="Total campaigns" value="0" icon={Megaphone}/>
      <StatCard label="Active campaigns" value="0" icon={Activity}/>
      <StatCard label="Total budget" value="₹0" icon={Wallet}/>
      <StatCard label="Total spend" value="₹0" icon={CircleDollarSign}/>
    </div>
    <section className="panel"><EmptyState icon={Megaphone} title="No campaigns yet" text="Create your first campaign to start reaching your audience." action={<Button icon={Plus} onClick={() => go('create')}>Create campaign</Button>}/></section>
  </div>;
}

function CreateCampaign({ onCancel }) {
  return <div className="page-stack">
    <div className="page-title-row"><div><div className="eyebrow">CAMPAIGN BUILDER</div><h1>Create a campaign</h1><p>Set up your ad, audience and budget in a few steps.</p></div></div>
    <section className="panel"><EmptyState icon={Megaphone} title="Campaign builder is coming soon" text="You'll be able to create and launch your first ad here shortly." action={<Button variant="outline" onClick={onCancel}>Back to campaigns</Button>}/></section>
  </div>;
}

function Analytics() {
  return <div className="page-stack">
    <div className="page-title-row"><div><div className="eyebrow">MEASURE WHAT MATTERS</div><h1>Analytics</h1><p>Your performance will appear here once your first campaign is live.</p></div></div>
    <div className="stats-grid">
      <StatCard label="Verified impressions" value="0" icon={Eye}/>
      <StatCard label="Clicks" value="0" icon={MousePointerClick}/>
      <StatCard label="Total spend" value="₹0" icon={Wallet}/>
    </div>
    <PerformanceChart/>
  </div>;
}

function WalletPage({ go }) {
  return <div className="page-stack">
    <div className="page-title-row"><div><div className="eyebrow">BILLING CENTER</div><h1>Billing & wallet</h1><p>Add funds and track your spending.</p></div><div className="wallet-page-actions"><Button variant="outline" icon={ArrowRight} onClick={() => go('transactions')}>Transactions</Button><Button icon={Plus} disabled>Coming soon</Button></div></div>
    <div className="stats-grid">
      <StatCard label="Wallet balance" value="₹0" icon={Wallet}/>
      <StatCard label="Reserved budget" value="₹0" icon={CreditCard}/>
      <StatCard label="Payment orders" value="0" icon={ReceiptText}/>
    </div>
    <section className="panel">
      <div className="panel-heading"><div><h2>Wallet activity</h2><p>View your available balance and recent activity.</p></div></div>
      <EmptyState icon={ReceiptText} title="No transactions yet" text="Your top-ups and spending will appear here."/>
    </section>
  </div>;
}

function Transactions() {
  return <div className="page-stack">
    <div className="page-title-row"><div><div className="eyebrow">ACCOUNT ACTIVITY</div><h1>Transactions</h1><p>Track wallet top-ups and campaign spending.</p></div></div>
    <div className="stats-grid">
      <StatCard label="Transactions" value="0" icon={ReceiptText}/>
      <StatCard label="Credits" value="₹0" icon={ArrowDownLeft}/>
      <StatCard label="Debits" value="₹0" icon={ArrowUpRight}/>
    </div>
    <section className="panel"><EmptyState icon={ReceiptText} title="No transactions yet" text="Your top-ups and spending will appear here."/></section>
  </div>;
}

function Audience() {
  return <div className="page-stack">
    <div className="page-title-row"><div><div className="eyebrow">CAMPAIGN PREFERENCES</div><h1>Audience & placements</h1><p>Plan who you want to reach with each campaign.</p></div></div>
    <section className="panel"><EmptyState icon={Target} title="Audience options are coming soon" text="You'll be able to choose locations, languages and channels when campaign setup is available."/></section>
  </div>;
}

function Settings() {
  return <div className="page-stack">
    <div className="page-title-row"><div><div className="eyebrow">WORKSPACE PREFERENCES</div><h1>Settings</h1><p>Manage your business workspace preferences.</p></div></div>
    <section className="panel settings-panel"><div className="settings-heading"><span className="settings-icon"><Building2 size={18}/></span><div><h2>Advertiser profile</h2><p>Your business details and profile tools will be available here soon.</p></div></div></section>
  </div>;
}

function Help() {
  const [open,setOpen] = useState(0);
  const faqs = [
    ['When will an ad start running?','Campaigns go live after they are submitted, funded, reviewed and approved.'],
    ['How is an impression counted?','Ads+ counts a sponsored placement after it has been visible for at least five seconds.'],
    ['Where can I run my ads?','Available advertising channels will be shown when campaign setup is ready.'],
    ['Can I add money to my wallet?','Wallet top-ups will be available here soon.']
  ];
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">WE'RE HERE TO HELP</div><h1>Help & support</h1><p>Answers to common advertising and billing questions.</p></div></div><section className="panel faq-panel"><div className="faq-title"><span className="settings-icon"><CircleHelp size={19}/></span><div><h2>Frequently asked questions</h2><p>Product and billing information.</p></div></div>{faqs.map(([q,a],i)=><div className="faq-item" key={q}><button onClick={()=>setOpen(open===i?-1:i)}><strong>{q}</strong><ChevronDown className={open===i?'rotated':''} size={17}/></button>{open===i&&<p>{a}</p>}</div>)}</section></div>;
}


function ProfilePage({ config, apiState, onRefresh, onHelp, accountEmail, onSignOut }) {
  return <div className="page-stack profile-page">
    <div className="page-title-row"><div><div className="eyebrow">ACCOUNT SETTINGS</div><h1>Profile & settings</h1><p>Manage your advertiser workspace and account preferences.</p></div></div>
    <section className="profile-hero"><div className="profile-hero-avatar">A+</div><div className="profile-hero-copy"><h2>Advertiser workspace</h2><p>{accountEmail || 'Ads+ Studio account'}</p><div className="profile-badges"><span><i className={apiState === 'connected' ? 'good' : ''}/>{apiState === 'connected' ? 'API connected' : 'Connection pending'}</span><span><ShieldCheck size={13}/> Advertiser workspace</span></div></div><div className="profile-hero-actions"><button className="profile-refresh-inline" onClick={onRefresh} aria-label="Refresh account status"><RefreshCw size={18}/></button><button className="profile-signout" onClick={onSignOut}><LogOut size={14}/> Sign out</button></div></section>
    <section className="panel profile-section"><div className="profile-section-heading"><div><h2>Account connections</h2><p>Your current account and billing setup status.</p></div></div>
      <div className="connection-row"><span className="connection-icon"><Mail size={20}/></span><span className="connection-copy"><strong>Sign-in account</strong><small>{accountEmail || 'Ads+ account'}</small></span><span className="connection-status">Signed in</span></div>
      <div className="connection-row"><span className="connection-icon"><CreditCard size={20}/></span><span className="connection-copy"><strong>Payment service</strong><small>Payment provider setup is required for real billing</small></span><span className="connection-status">Setup pending</span></div>
    </section>
    <section className="panel profile-section"><div className="profile-section-heading"><div><h2>Account details</h2><p>Your advertiser workspace status.</p></div><SlidersHorizontal size={20}/></div>
      <div className="account-connected-card"><span><LockKeyhole size={25}/></span><strong>{apiState === 'connected' ? 'Workspace connected' : 'Connection not confirmed'}</strong><small>{config?.campaigns_enabled ? 'Campaign tools are enabled' : 'Campaign tools are not enabled yet'}</small></div>
      <button className="refresh-guidance" onClick={onRefresh}><RefreshCw size={15}/> Refresh guidance</button>
    </section>
    <section className="profile-safety-card"><span className="safety-icon"><LockKeyhole size={21}/></span><div><h2>Data safety</h2><p>Ads+ protects advertiser account and billing information. Never share passwords or payment credentials in feedback messages.</p></div><button onClick={onHelp}>Read help <ArrowRight size={15}/></button></section>
  </div>;
}
function FeedbackPanel({ value, onChange, onClose, onSubmit, sending, status }) {
  return <form className="feedback-panel" role="dialog" aria-modal="false" aria-labelledby="feedback-title" onSubmit={onSubmit}>
    <div className="feedback-panel-heading"><span className="feedback-icon"><MessageCircle size={17}/></span><strong id="feedback-title">Send feedback</strong><button type="button" className="feedback-close" onClick={onClose} aria-label="Close feedback"><X size={16}/></button></div>
    <textarea aria-label="Your message" value={value} onChange={event=>onChange(event.target.value)} placeholder="Write your feedback…" rows={3} maxLength={2000} required/>
    {status && <p className={'feedback-submit-status '+(status.type==='success'?'success':'error')} role="status">{status.message}</p>}
    <div className="feedback-actions"><button type="submit" className="button primary" disabled={!value.trim() || sending}><Send size={14}/>{sending ? 'Sending…' : 'Send'}</button></div>
    <small>Your feedback goes directly to the Ads+ support inbox.</small>
  </form>;
}

export default function App() {
  const [page,setPage] = useState('overview');
  const [menuOpen,setMenuOpen] = useState(false);
  const [config,setConfig] = useState(null);
  const [apiState,setApiState] = useState('checking');
  const [loadError,setLoadError] = useState('');
  const [darkMode,setDarkMode] = useState(() => { try { return localStorage.getItem('adsplus-studio-theme') === 'dark'; } catch { return false; } });
  const [feedbackOpen,setFeedbackOpen] = useState(false);
  const [feedbackText,setFeedbackText] = useState('');
  const [feedbackSending,setFeedbackSending] = useState(false);
  const [feedbackStatus,setFeedbackStatus] = useState(null);
  const [authUser,setAuthUser] = useState(null);
  const [authLoading,setAuthLoading] = useState(true);
  const [profileSetupRequired,setProfileSetupRequired] = useState(false);
  const [profileName,setProfileName] = useState('');
  const [profileEmail,setProfileEmail] = useState('');
  const [profileSaving,setProfileSaving] = useState(false);
  const [authIssue,setAuthIssue] = useState('');
  const mobileNavRef = useRef(null);
  const mobileNavIndicatorRef = useRef(null);
  const previousMobileNavPositionRef = useRef(null);

  const loadConfig = async () => {
    setApiState('checking'); setLoadError('');
    try { const data = await getAdvertiserPublicConfig(); setConfig(data); setApiState(data?.ok ? 'connected' : 'offline'); }
    catch (error) { console.error('Ads+ advertiser configuration request failed:', error); setApiState('offline'); setLoadError('Something went wrong. Please try again.'); }
  };
  useEffect(() => { loadConfig(); }, []);
  useEffect(() => {
    let active = true;
    const loadSession = async () => {
      try {
        const { data, error } = await authClient.getSession();
        if (!active) return;
        if (error) throw error;
        const user = data?.user || null;
        if (!user) {
          setAuthUser(null); setProfileSetupRequired(false); setAuthIssue(''); setAuthLoading(false); return;
        }
        setAuthLoading(true); setAuthIssue('');
        try {
          await getAdvertiserProfile();
          if (!active) return;
          setAuthUser(user); setProfileSetupRequired(false);
          try { localStorage.removeItem('adsplus.advertiser.pendingBusinessName'); } catch {}
        } catch (failure) {
          if (!active) return;
          setAuthUser(user);
          if (failure?.status === 404 && failure.message === 'advertiser_profile_required') {
            setProfileSetupRequired(true);
            try { setProfileName(localStorage.getItem('adsplus.advertiser.pendingBusinessName') || user.name || ''); }
            catch { setProfileName(user.name || ''); }
            setProfileEmail(user.phoneNumberVerified ? '' : (user.email || ''));
          } else {
            setProfileSetupRequired(false);
            setAuthIssue('Your sign-in is active, but the advertiser profile service could not be reached. Refresh and try again.');
            console.error('Advertiser profile lookup failed:', failure);
          }
        } finally { if (active) setAuthLoading(false); }
      } catch (failure) {
        if (!active) return;
        console.error('Better Auth advertiser session failed:', failure);
        setAuthIssue('Could not check your sign-in session. Refresh the page and try again.');
        setAuthLoading(false);
      }
    };
    loadSession();
    window.addEventListener('adsplus-auth-changed', loadSession);
    return () => { active = false; window.removeEventListener('adsplus-auth-changed', loadSession); };
  }, []);

  const handleProfileSetup = async (event) => {
    event.preventDefault();
    const name = profileName.trim();
    if (name.length < 2) {
      setAuthIssue('Enter a business or workspace name with at least 2 characters.');
      return;
    }
    if (!authUser) return;
    const contactEmail = profileEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      setAuthIssue('Enter a valid business contact email address.');
      return;
    }
    setProfileSaving(true);
    setAuthIssue('');
    try {
      await createAdvertiserProfile(null, { name, contact_email: contactEmail });
      await getAdvertiserProfile();
      setProfileSetupRequired(false);
      try { localStorage.removeItem('adsplus.advertiser.pendingBusinessName'); } catch {}
      await loadConfig();
    } catch (error) {
      console.error('Advertiser workspace setup failed:', error);
      setAuthIssue(error?.message === 'email_unverified'
        ? 'Verify your email address, then sign in again.'
        : 'Could not create your advertiser workspace. Please retry.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await authClient.signOut();
      setAuthUser(null);
      setPage('overview');
      setProfileSetupRequired(false);
      setAuthIssue('');
    } catch (error) {
      console.error('Advertiser sign-out failed:', error);
      setAuthIssue('Could not sign out. Please try again.');
    }
  };
  const handleFeedbackSubmit = async (event) => {
    event.preventDefault();
    const message = feedbackText.trim();
    if (!message || feedbackSending) return;
    setFeedbackSending(true);
    setFeedbackStatus(null);
    try {
      await submitAdvertiserFeedback(message);
      setFeedbackText('');
      setFeedbackStatus({ type: 'success', message: 'Feedback sent. Thank you!' });
    } catch (error) {
      console.error('Ads+ feedback submission failed:', error);
      setFeedbackStatus({ type: 'error', message: 'Could not send feedback. Please try again.' });
    } finally {
      setFeedbackSending(false);
    }
  };
  useEffect(() => { document.documentElement.dataset.theme = darkMode ? 'dark' : 'light'; try { localStorage.setItem('adsplus-studio-theme', darkMode ? 'dark' : 'light'); } catch {} }, [darkMode]);

  // Keep one shared selection pill mounted and glide it between mobile tabs.
  // It stays hidden on secondary pages that are not part of the bottom bar.
  useEffect(() => {
    const nav = mobileNavRef.current;
    const indicator = mobileNavIndicatorRef.current;
    if (!nav || !indicator) return;

    const findActiveButton = () => [...nav.querySelectorAll('[data-mobile-nav-id]')]
      .find((button) => button.dataset.mobileNavId === page);
    const activeButton = findActiveButton();

    if (!activeButton) {
      indicator.getAnimations?.().forEach((animation) => animation.cancel());
      indicator.style.opacity = '0';
      previousMobileNavPositionRef.current = null;
      return;
    }

    const measure = () => {
      const navRect = nav.getBoundingClientRect();
      const buttonRect = activeButton.getBoundingClientRect();
      return {
        page,
        x: buttonRect.left - navRect.left - nav.clientLeft,
        width: buttonRect.width
      };
    };

    const target = measure();
    const previous = previousMobileNavPositionRef.current;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    indicator.style.opacity = '1';

    if (previous && previous.page !== page && !reduceMotion && typeof indicator.animate === 'function') {
      const middleX = (previous.x + target.x) / 2;
      const middleWidth = (previous.width + target.width) / 2;
      try {
        const animation = indicator.animate([
          { transform: `translateX(${previous.x}px) scaleX(1) scaleY(1)`, width: `${previous.width}px` },
          { offset: 0.38, transform: `translateX(${middleX}px) scaleX(1.16) scaleY(.88)`, width: `${middleWidth}px` },
          { offset: 0.72, transform: `translateX(${target.x}px) scaleX(.94) scaleY(1.06)`, width: `${target.width}px` },
          { transform: `translateX(${target.x}px) scaleX(1) scaleY(1)`, width: `${target.width}px` }
        ], { duration: 560, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'both' });
        animation.onfinish = () => {
          indicator.style.width = `${target.width}px`;
          indicator.style.transform = `translateX(${target.x}px)`;
          animation.cancel();
        };
      } catch {
        indicator.style.width = `${target.width}px`;
        indicator.style.transform = `translateX(${target.x}px)`;
      }
    } else {
      indicator.style.width = `${target.width}px`;
      indicator.style.transform = `translateX(${target.x}px)`;
    }

    previousMobileNavPositionRef.current = target;

    const syncToViewport = () => {
      const resizedButton = findActiveButton();
      if (!resizedButton) return;
      const navRect = nav.getBoundingClientRect();
      const buttonRect = resizedButton.getBoundingClientRect();
      const resizedTarget = {
        page,
        x: buttonRect.left - navRect.left - nav.clientLeft,
        width: buttonRect.width
      };
      indicator.getAnimations?.().forEach((animation) => animation.cancel());
      indicator.style.width = `${resizedTarget.width}px`;
      indicator.style.transform = `translateX(${resizedTarget.x}px)`;
      previousMobileNavPositionRef.current = resizedTarget;
    };

    window.addEventListener('resize', syncToViewport);
    window.addEventListener('orientationchange', syncToViewport);
    return () => {
      window.removeEventListener('resize', syncToViewport);
      window.removeEventListener('orientationchange', syncToViewport);
    };
  }, [page]);

  const go = (next) => {
    setPage(next); setMenuOpen(false);
    window.history.replaceState({ studioPage: next }, '', next === 'overview' ? '/' : '/' + next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const pageNode = useMemo(() => {
    if (page==='overview') return <Overview config={config} apiState={apiState} go={go}/>;
    if (page==='campaigns') return <Campaigns go={go}/>;
    if (page==='create') return <CreateCampaign onCancel={()=>go('campaigns')}/>;
    if (page==='analytics') return <Analytics/>;
    if (page==='wallet') return <WalletPage go={go}/>;
    if (page==='transactions') return <Transactions/>;
    if (page==='audience') return <Audience/>;
    if (page==='settings') return <Settings/>;
    if (page==='profile') return <ProfilePage config={config} apiState={apiState} onRefresh={loadConfig} onHelp={()=>go('help')} accountEmail={authUser?.email} onSignOut={handleSignOut}/>;
    return <Help/>;
  }, [page,config,apiState,authUser]);
  const groups = ['WORKSPACE','INSIGHTS','BILLING','ACCOUNT'];
  if (authLoading) return <main className="auth-scene"><section className="auth-slab auth-loading-card"><div className="auth-wordmark"><span className="auth-pip"/> ADS+ STUDIO</div><div className="auth-loading-spinner"/><h1>Checking your account</h1><p>Securing your advertiser workspace…</p></section></main>;
  if (!authUser) return <AuthPage/>;
  if (profileSetupRequired) return <main className="auth-scene"><section className="auth-slab auth-profile-setup">
    <div className="auth-slab-top"><div className="auth-wordmark"><span className="auth-pip"/> ADS+ STUDIO</div><button className="auth-setup-signout" onClick={handleSignOut}><LogOut size={14}/> Sign out</button></div>
    <div className="auth-heading"><span className="auth-eyebrow">ONE LAST STEP</span><h1>Create your workspace.</h1><p>Set the business name that will appear in your advertiser account.</p></div>
    <form className="auth-form" onSubmit={handleProfileSetup}><div className="auth-field"><label htmlFor="profile-business-name">Business / workspace name</label><div className="auth-well"><Building2 size={16}/><input id="profile-business-name" value={profileName} onChange={event=>setProfileName(event.target.value)} placeholder="Your business name" minLength={2} maxLength={120} required/></div></div><div className="auth-field"><label htmlFor="profile-contact-email">Business contact email</label><div className="auth-well"><Mail size={16}/><input id="profile-contact-email" type="email" value={profileEmail} onChange={event=>setProfileEmail(event.target.value)} placeholder="you@company.com" autoComplete="email" required/></div></div>{authIssue&&<p className="auth-message is-error" role="alert">{authIssue}</p>}<button className="auth-submit" type="submit" disabled={profileSaving}>{profileSaving?'Creating workspace…':<>Create workspace <ArrowRight size={16}/></>}</button></form><div className="auth-footnote"><ShieldCheck size={13}/><span>Your Ads+ account is verified. Workspace ownership is attached to this account.</span></div>
  </section></main>;
  return <div className="studio-shell">
    <aside className={'sidebar '+(menuOpen?'open':'')}>
      <div className="sidebar-top"><Brand/><button className="sidebar-close" onClick={()=>setMenuOpen(false)}><X size={18}/></button></div>
      <div className="workspace-switch"><img className="workspace-logo" src="/adsplus-logo.svg" alt=""/><span><strong>Advertiser workspace</strong><small>Ads+ Studio</small></span><ChevronDown size={14}/></div>
      {groups.map((group)=><div className="nav-group" key={group}><span className="nav-caption">{group}</span>{NAV.filter((n)=>n.group===group).map((item)=>{const Icon=item.icon;return <button key={item.id} className={'nav-item '+(page===item.id?'selected ':'')+(item.strong?'nav-create':'')} onClick={()=>go(item.id)}><Icon size={17}/><span>{item.label}</span>{item.strong&&<span className="nav-plus"><Plus size={12}/></span>}</button>;})}</div>)}
      <div className="sidebar-bottom"><div className="sidebar-help"><span><LifeBuoy size={16}/></span><strong>Need help?</strong><p>Find answers to campaign and billing questions.</p><button onClick={()=>go('help')}>Visit help center <ArrowRight size={13}/></button></div><div className="sidebar-profile"><span className="profile-avatar">A+</span><span><strong>Advertiser</strong><small>Workspace</small></span><MoreHorizontal size={17}/></div></div>
    </aside>
    {menuOpen&&<button className="sidebar-scrim" aria-label="Close navigation" onClick={()=>setMenuOpen(false)}/>}
    <main className="main-column">
      <header className="topbar"><div className="topbar-left"><button className="mobile-menu" onClick={()=>setMenuOpen(true)}><Menu size={19}/></button><div className="breadcrumb"><span>Ads+ Studio</span><ChevronRight size={13}/><strong>{titleFor(page)}</strong></div></div><div className="topbar-actions"><button className="theme-toggle" onClick={()=>setDarkMode(value=>!value)} aria-label={darkMode?'Switch to light mode':'Switch to dark mode'}><Moon size={16}/><span className={'theme-switch '+(darkMode?'on':'')}><i/></span></button><button className="icon-button refresh-button" aria-label="Refresh workspace" onClick={loadConfig}><RefreshCw size={18}/></button><button className="top-profile" onClick={()=>go('profile')} aria-label="Open profile">A+</button><DevOnly><span className={'api-indicator '+(apiState==='connected'?'connected':'')}><i/>{apiState==='connected'?'API connected':apiState==='checking'?'Connecting API…':'API unavailable'}</span></DevOnly></div></header>
      {loadError&&<div className="form-error" role="status">{loadError}</div>}{authIssue&&<div className="form-error" role="alert">{authIssue}</div>}
      <div className="page-content">{pageNode}</div>
      <footer className="app-footer"><span>Ads+ Studio © 2026</span><span>One place to manage your advertising</span><span>Made for advertisers</span></footer>
    </main>
    <div className="feedback-widget-root">
      {feedbackOpen && <FeedbackPanel value={feedbackText} onChange={value=>{setFeedbackText(value);setFeedbackStatus(null);}} onClose={()=>setFeedbackOpen(false)} onSubmit={handleFeedbackSubmit} sending={feedbackSending} status={feedbackStatus}/>}
      <button className="floating-feedback" onClick={()=>setFeedbackOpen(value=>!value)} aria-expanded={feedbackOpen}>{feedbackOpen?<X size={17}/>:<MessageCircle size={17}/>} Feedback</button>
    </div>
    <nav ref={mobileNavRef} className="mobile-nav" aria-label="Mobile navigation">
      <span ref={mobileNavIndicatorRef} className="mobile-nav-indicator" aria-hidden="true"/>
      {MOBILE_NAV.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            data-mobile-nav-id={item.id}
            aria-current={page === item.id ? 'page' : undefined}
            className={page === item.id ? 'active' : ''}
            onClick={(event) => {
              popTab(event.currentTarget);
              go(item.id);
            }}
          >
            <span className="mobile-nav-content" data-nav-content>
              <Icon size={19}/>
              <span>{item.label}</span>
            </span>
          </button>
        );
      })}
    </nav>
  </div>;
}
