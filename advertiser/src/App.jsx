import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowDownLeft, ArrowRight, ArrowUpRight, Bell, CalendarDays,
  Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleHelp,
  Clock3, Copy, CreditCard, ExternalLink, Eye, FileText, Filter, Globe2,
  HelpCircle, Home, LayoutDashboard, LifeBuoy, Menu, MessageCircle, Monitor,
  MoreHorizontal, Pause, Play, Plus, Search, Settings2, ShieldCheck,
  Smartphone, Sparkles, Wallet, X, Zap, ChartNoAxesCombined, Megaphone,
  MousePointerClick, TrendingUp, Users, Building2, Link2, CircleDollarSign,
  ReceiptText, Send, Languages, Target, PanelLeftClose
} from 'lucide-react';
import { getAdvertiserPublicConfig } from './api.js';

const NAV = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'WORKSPACE' },
  { id: 'campaigns', label: 'Campaigns', icon: Megaphone, group: 'WORKSPACE' },
  { id: 'create', label: 'Create ad', icon: Plus, group: 'WORKSPACE', strong: true },
  { id: 'analytics', label: 'Analytics', icon: ChartNoAxesCombined, group: 'INSIGHTS' },
  { id: 'audience', label: 'Audience', icon: Users, group: 'INSIGHTS' },
  { id: 'wallet', label: 'Billing & wallet', icon: Wallet, group: 'BILLING' },
  { id: 'transactions', label: 'Transactions', icon: ReceiptText, group: 'BILLING' },
  { id: 'settings', label: 'Settings', icon: Settings2, group: 'ACCOUNT' },
  { id: 'help', label: 'Help & support', icon: LifeBuoy, group: 'ACCOUNT' }
];

function Brand() {function Brand() {
  return <div className="brand-lockup">
    <span className="brand-mark">A<span>+</span></span>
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

function StatCard({ label, value, change, icon: Icon, note }) {
  return <article className="stat-card">
    <div className="stat-top"><span>{label}</span><span className="stat-icon"><Icon size={17}/></span></div>
    <strong>{value}</strong>
    <div className="stat-foot">{change && <span className="positive"><TrendingUp size={13}/>{change}</span>}<span>{note}</span></div>
  </article>;
}

function Overview({ config, apiState, go }) {
  const placements = config?.placements || {};
  const placementRows = ['ChatGPT','Claude','Gemini'];
  return <div className="page-stack">
    <div className="welcome-row"><div><div className="eyebrow">ADVERTISER WORKSPACE</div><h1>Welcome to Ads+ Studio <span>✦</span></h1><p>Live platform configuration from Ads+ API.</p></div><Button icon={Plus} onClick={() => go('create')}>Create campaign</Button></div>
    <div className="demo-notice"><span className="notice-icon"><ShieldCheck size={16}/></span><div><strong>{apiState === 'connected' ? 'Connected to Ads+ API' : 'API connection unavailable'}</strong><p>{apiState === 'connected' ? 'Platform settings below are fetched from the staging API. Account data appears after advertiser sign-in is added.' : 'Could not load live platform configuration. Check the API service and try refreshing.'}</p></div><span className="notice-tag">{apiState === 'connected' ? 'LIVE CONFIG' : 'OFFLINE'}</span></div>
    <div className="stats-grid">
      <StatCard label="Campaigns" value="—" note="Sign-in required" icon={Megaphone}/>
      <StatCard label="Verified impressions" value="—" note="Live account data unavailable" icon={Eye}/>
      <StatCard label="Total spend" value="—" note="Live account data unavailable" icon={Wallet}/>
      <StatCard label="Wallet balance" value="—" note="Sign-in required" icon={CreditCard}/>
    </div>
    <div className="content-grid">
      <section className="panel performance-panel"><div className="panel-heading"><div><h2>Network availability</h2><p>Placement flags returned by the API</p></div></div>
        <div className="platform-performance">{placementRows.map(name => <div className="platform-performance-row" key={name}><span>{name}</span><div className="progress-track"><i style={{width: placements[name] ? '100%' : '0%'}}/></div><strong>{placements[name] ? 'Enabled' : 'Disabled'}</strong></div>)}</div>
      </section>
      <section className="panel wallet-panel"><div className="panel-heading"><div><h2>Campaign settings</h2><p>Fetched from API</p></div><span className="wallet-badge"><Settings2 size={15}/></span></div>
        <div className="balance-amount">{config?.campaigns_enabled ? 'Enabled' : 'Paused'}</div><div className="balance-caption">Campaign creation status</div><div className="wallet-divider"/>
        <div className="wallet-mini-row"><span>Minimum budget</span><strong>{config?.minimum_budget_paise ? money(config.minimum_budget_paise / 100) : 'Not set'}</strong></div>
        <div className="wallet-mini-row"><span>Impression rate</span><strong>{config?.rate_paise ? money(config.rate_paise / 100) : 'Not configured'}</strong></div>
      </section>
    </div>
    <section className="panel"><div className="panel-heading"><div><h2>Your campaigns</h2><p>Private account records load after authentication is connected.</p></div><button className="text-action" onClick={() => go('campaigns')}>Open campaigns <ArrowRight size={14}/></button></div><div className="empty-cell">No account data loaded. Sign-in integration is the next required step.</div></section>
  </div>;
}

function CampaignTable({ campaigns, compact = false }) {
  return <div className="table-scroll"><table className="data-table"><thead><tr><th>Campaign</th><th>Status</th><th>Platforms</th><th>Budget</th><th>Spend</th>{!compact && <th>Impressions</th>}<th>Dates</th><th/></tr></thead><tbody>
    {campaigns.map((c) => <tr key={c.id}><td><div className="campaign-cell"><span className="campaign-avatar">{(c.brand || c.name).slice(0,1)}</span><span><strong>{c.name}</strong><small>{c.brand || 'Your business'} · {c.id}</small></span></div></td><td><Status value={c.status}/></td><td><div className="platform-chips">{(c.platforms || []).map((p) => <span key={p}>{p}</span>)}</div></td><td>{money(c.budget)}</td><td>{money(c.spend)}</td>{!compact && <td>{number(c.impressions)}</td>}<td className="date-cell">{c.date}</td><td><button className="icon-button" aria-label="More campaign options"><MoreHorizontal size={17}/></button></td></tr>)}
    {!campaigns.length && <tr><td colSpan="8" className="empty-cell">No campaigns yet. Create your first campaign to get started.</td></tr>}
  </tbody></table></div>;
}

function Campaigns({ go }) {
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">YOUR ADVERTISING</div><h1>Campaigns</h1><p>Your real campaigns will appear here after advertiser sign-in.</p></div><Button icon={Plus} onClick={() => go('create')}>New campaign</Button></div><section className="panel"><div className="empty-cell">No demo campaigns are shown. Connect an advertiser account to load campaigns from the API.</div></section></div>;
}

function CreateCampaign({ onCancel }) {
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">CAMPAIGN BUILDER</div><h1>Create a campaign</h1><p>Campaign creation is connected to the API but requires an authenticated advertiser account.</p></div></div><section className="panel"><div className="settings-heading"><span className="settings-icon"><ShieldCheck size={18}/></span><div><h2>Sign-in integration pending</h2><p>Login/signup was intentionally left out. Once authentication is added, this page will submit campaign drafts to the advertiser API.</p></div></div><div className="hint-banner"><ShieldCheck size={17}/><span>No local demo draft will be created, and no fake campaign will be added to your account.</span></div><div className="wizard-footer"><button className="back-link" onClick={onCancel}>Back to campaigns</button></div></section></div>;
}

function Analytics() {
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">MEASURE WHAT MATTERS</div><h1>Analytics</h1><p>Verified impression and spend reports are account-specific.</p></div></div><section className="panel"><div className="empty-cell">No sample charts or invented metrics. Live analytics will load from /v1/advertiser/analytics after sign-in.</div></section></div>;
}

function WalletPage({ go }) {
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">BILLING CENTER</div><h1>Billing & wallet</h1><p>Your actual wallet ledger is private to your advertiser account.</p></div><Button variant="outline" icon={ArrowRight} onClick={() => go('transactions')}>Transactions</Button></div><section className="panel"><div className="empty-cell">Wallet balance is not shown until an authenticated API request is available. Payment top-up remains disabled until Razorpay test credentials are configured.</div></section></div>;
}

function Transactions() {
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">ACCOUNT ACTIVITY</div><h1>Transactions</h1><p>Only verified wallet ledger entries will be displayed.</p></div></div><section className="panel"><div className="empty-cell">No demo transactions. Live ledger will load from /v1/advertiser/transactions after sign-in.</div></section></div>;
}

function Audience() {
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">CAMPAIGN PREFERENCES</div><h1>Audience & placements</h1><p>See available network preferences before creating a campaign.</p></div></div>
    <section className="panel audience-intro"><span className="audience-orb"><Globe2 size={20}/></span><div><h2>Reach people where they work with AI</h2><p>Ads+ supports sponsored link placements across its participating assistant surfaces. Availability depends on extension coverage, eligibility and live inventory.</p></div></section>
    <div className="platform-cards">{[['ChatGPT','OpenAI','◎','live'],['Claude','Anthropic','✳','live'],['Gemini','Google','✦','live']].map(([name,company,mark,state])=><article className="platform-card" key={name}><span className={'platform-logo '+name.toLowerCase()}>{mark}</span><div><strong>{name}</strong><small>{company}</small></div><span className="platform-state">Network option</span><p>Sponsored text and link format. Real delivery remains subject to active inventory.</p></article>)}</div>
    <section className="panel"><div className="panel-heading"><div><h2>Targeting options</h2><p>Preferences shown in the campaign builder</p></div></div><div className="targeting-grid"><div><Globe2 size={17}/><strong>Country / region</strong><span>Country-level preference</span></div><div><Languages size={17}/><strong>Language</strong><span>Language preference</span></div><div><Users size={17}/><strong>Audience category</strong><span>Interest category preference</span></div><div><Monitor size={17}/><strong>Device type</strong><span>Availability depends on device selectors</span></div></div><div className="hint-banner"><ShieldCheck size={17}/><span>Audience settings are preferences in this preview. We won't claim person-level targeting or platform-level delivery until matching selectors are connected to ad serving.</span></div></section>
  </div>;
}

function Settings() {
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">WORKSPACE PREFERENCES</div><h1>Settings</h1><p>Business profile settings are loaded from your advertiser account.</p></div></div><section className="panel settings-panel"><div className="settings-heading"><span className="settings-icon"><Building2 size={18}/></span><div><h2>Advertiser profile</h2><p>Sign-in integration is required to securely load or edit your business profile.</p></div></div><div className="settings-footnote">No sample business name, email or website is displayed.</div></section></div>;
}

function Help() {
  const [open,setOpen] = useState(0);
  const faqs = [
    ['When will an ad start running?','A campaign must be created by an authenticated advertiser, funded, reviewed and approved by Ads+ administrators before delivery.'],
    ['How is an impression counted?','The Ads+ extension verifies an impression after the sponsored placement has been visible for at least five seconds.'],
    ['Can I choose ChatGPT, Claude or Gemini?','The API exposes placement flags for ChatGPT, Claude and Gemini. Availability depends on the live configuration.'],
    ['Can I add money to this wallet?','Wallet top-ups require advertiser sign-in and configured Razorpay credentials. Payments are not enabled until those checks pass.']
  ];
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">WE'RE HERE TO HELP</div><h1>Help & support</h1><p>Information about Ads+ advertiser services.</p></div></div><section className="panel faq-panel"><div className="faq-title"><span className="settings-icon"><CircleHelp size={19}/></span><div><h2>Frequently asked questions</h2><p>Product and billing information.</p></div></div>{faqs.map(([q,a],i)=><div className="faq-item" key={q}><button onClick={()=>setOpen(open===i?-1:i)}><strong>{q}</strong><ChevronDown className={open===i?'rotated':''} size={17}/></button>{open===i&&<p>{a}</p>}</div>)}</section></div>;
}

export default function App() {
  const [page,setPage] = useState('overview');
  const [menuOpen,setMenuOpen] = useState(false);
  const [config,setConfig] = useState(null);
  const [apiState,setApiState] = useState('checking');
  const [loadError,setLoadError] = useState('');

  const loadConfig = async () => {
    setApiState('checking'); setLoadError('');
    try { const data = await getAdvertiserPublicConfig(); setConfig(data); setApiState(data?.ok ? 'connected' : 'offline'); }
    catch (error) { setApiState('offline'); setLoadError(error.message || 'API unavailable'); }
  };
  useEffect(() => { loadConfig(); }, []);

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
    return <Help/>;
  }, [page,config,apiState]);
  const groups = ['WORKSPACE','INSIGHTS','BILLING','ACCOUNT'];
  return <div className="studio-shell">
    <aside className={'sidebar '+(menuOpen?'open':'')}>
      <div className="sidebar-top"><Brand/><button className="sidebar-close" onClick={()=>setMenuOpen(false)}><X size={18}/></button></div>
      <div className="workspace-switch"><span className="workspace-avatar">A+</span><span><strong>Advertiser workspace</strong><small>Ads+ Studio</small></span><ChevronDown size={14}/></div>
      {groups.map((group)=><div className="nav-group" key={group}><span className="nav-caption">{group}</span>{NAV.filter((n)=>n.group===group).map((item)=>{const Icon=item.icon;return <button key={item.id} className={'nav-item '+(page===item.id?'selected ':'')+(item.strong?'nav-create':'')} onClick={()=>go(item.id)}><Icon size={17}/><span>{item.label}</span>{item.strong&&<span className="nav-plus"><Plus size={12}/></span>}</button>;})}</div>)}
      <div className="sidebar-bottom"><div className="sidebar-help"><span><LifeBuoy size={16}/></span><strong>Need help?</strong><p>Find answers to campaign and billing questions.</p><button onClick={()=>go('help')}>Visit help center <ArrowRight size={13}/></button></div><div className="sidebar-profile"><span className="profile-avatar">A+</span><span><strong>Advertiser</strong><small>Sign-in pending</small></span><MoreHorizontal size={17}/></div></div>
    </aside>
    {menuOpen&&<button className="sidebar-scrim" aria-label="Close navigation" onClick={()=>setMenuOpen(false)}/>}
    <main className="main-column">
      <header className="topbar"><div className="topbar-left"><button className="mobile-menu" onClick={()=>setMenuOpen(true)}><Menu size={19}/></button><div className="breadcrumb"><span>Ads+ Studio</span><ChevronRight size={13}/><strong>{titleFor(page)}</strong></div></div><div className="topbar-actions"><span className={'api-indicator '+(apiState==='connected'?'connected':'')}><i/>{apiState==='connected'?'API connected':apiState==='checking'?'Connecting API…':'API unavailable'}</span><button className="icon-button notification-button" aria-label="Refresh API status" onClick={loadConfig}><Activity size={17}/></button><button className="top-profile" onClick={()=>go('settings')}>A+</button></div></header>
      {loadError&&<div className="form-error" role="status">{loadError}</div>}
      <div className="page-content">{pageNode}</div>
      <footer className="app-footer"><span>Ads+ Studio © 2026</span><span>Live API configuration · Account sign-in pending</span><span>Made for advertisers</span></footer>
    </main>
    <nav className="mobile-nav">{['overview','campaigns','create','analytics','wallet'].map((id)=>{const item=NAV.find((n)=>n.id===id);const Icon=item.icon;return <button key={id} className={page===id?'active':''} onClick={()=>go(id)}><Icon size={18}/><span>{id==='overview'?'Home':id==='create'?'Create':id==='wallet'?'Wallet':item.label}</span></button>;})}</nav>
  </div>;
}export default function App() {
  const [page,setPage] = useState('overview');
  const [menuOpen,setMenuOpen] = useState(false);
  const [toast,setToast] = useState('');
  const [campaigns,setCampaigns] = useState(readDemoCampaigns);
  const [apiState,setApiState] = useState('checking');

  useEffect(() => {
    let active = true;
    getAdvertiserPublicConfig().then((config) => {
      if (active) setApiState(config?.ok ? 'connected' : 'preview');
    }).catch(() => { if (active) setApiState('preview'); });
    return () => { active = false; };
  }, []);

  const go = (next) => {
    setPage(next);
    setMenuOpen(false);
    window.history.replaceState({ studioPage: next }, '', next === 'overview' ? '/' : '/' + next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveDemoCampaign = (form) => {
    const item = {
      id: 'DEMO-' + Date.now().toString().slice(-6),
      name: form.name,
      brand: form.brand,
      status: 'Draft',
      budget: Number(form.budget),
      spend: 0,
      impressions: 0,
      clicks: 0,
      platforms: form.platforms,
      date: form.startDate + ' – ' + form.endDate,
      demo: true
    };
    const current = (() => { try { return JSON.parse(localStorage.getItem('adsplus-studio-demo-campaigns') || '[]'); } catch { return []; } })();
    const next = [item,...(Array.isArray(current)?current:[])];
    try { localStorage.setItem('adsplus-studio-demo-campaigns', JSON.stringify(next.slice(0,20))); } catch {}
    setCampaigns([item,...campaigns]);
    setToast('Demo draft saved on this device. No live campaign was created.');
    setPage('campaigns');
  };

  const pageNode = useMemo(() => {
    if (page==='overview') return <Overview campaigns={campaigns} go={go}/>;
    if (page==='campaigns') return <Campaigns campaigns={campaigns} go={go}/>;
    if (page==='create') return <CreateCampaign onSave={saveDemoCampaign} onCancel={()=>go('campaigns')}/>;
    if (page==='analytics') return <Analytics/>;
    if (page==='wallet') return <WalletPage go={go}/>;
    if (page==='transactions') return <Transactions/>;
    if (page==='audience') return <Audience/>;
    if (page==='settings') return <Settings/>;
    return <Help/>;
  }, [page,campaigns]);

  const groups = ['WORKSPACE','INSIGHTS','BILLING','ACCOUNT'];
  return <div className="studio-shell">
    <aside className={'sidebar '+(menuOpen?'open':'')}>
      <div className="sidebar-top"><Brand/><button className="sidebar-close" onClick={()=>setMenuOpen(false)}><X size={18}/></button></div>
      <div className="workspace-switch"><span className="workspace-avatar">N</span><span><strong>Northstar Studio</strong><small>Advertiser workspace</small></span><ChevronDown size={14}/></div>
      {groups.map((group)=><div className="nav-group" key={group}><span className="nav-caption">{group}</span>{NAV.filter((n)=>n.group===group).map((item)=>{const Icon=item.icon;return <button key={item.id} className={'nav-item '+(page===item.id?'selected ':'')+(item.strong?'nav-create':'')} onClick={()=>go(item.id)}><Icon size={17}/><span>{item.label}</span>{item.strong&&<span className="nav-plus"><Plus size={12}/></span>}</button>;})}</div>)}
      <div className="sidebar-bottom"><div className="sidebar-help"><span><LifeBuoy size={16}/></span><strong>Need help?</strong><p>Find answers to campaign and billing questions.</p><button onClick={()=>go('help')}>Visit help center <ArrowRight size={13}/></button></div><div className="sidebar-profile"><span className="profile-avatar">N</span><span><strong>Northstar Studio</strong><small>Preview workspace</small></span><MoreHorizontal size={17}/></div></div>
    </aside>
    {menuOpen&&<button className="sidebar-scrim" aria-label="Close navigation" onClick={()=>setMenuOpen(false)}/>}
    <main className="main-column">
      <header className="topbar"><div className="topbar-left"><button className="mobile-menu" onClick={()=>setMenuOpen(true)}><Menu size={19}/></button><div className="breadcrumb"><span>Ads+ Studio</span><ChevronRight size={13}/><strong>{titleFor(page)}</strong></div></div><div className="topbar-actions"><span className={'api-indicator '+(apiState==='connected'?'connected':'')}><i/>{apiState==='connected'?'Public API reachable':'Preview workspace'}</span><button className="icon-button notification-button" aria-label="Notifications"><Bell size={17}/><i/></button><button className="top-profile" onClick={()=>go('settings')}>N</button></div></header>
      <div className="page-content">{pageNode}</div>
      <footer className="app-footer"><span>Ads+ Studio © 2026</span><span>Preview workspace · No real spend</span><span>Made for advertisers</span></footer>
    </main>
    <nav className="mobile-nav">{['overview','campaigns','create','analytics','wallet'].map((id)=>{const item=NAV.find((n)=>n.id===id);const Icon=item.icon;return <button key={id} className={page===id?'active':''} onClick={()=>go(id)}><Icon size={18}/><span>{id==='overview'?'Home':id==='create'?'Create':id==='wallet'?'Wallet':item.label}</span></button>;})}</nav>
    {toast&&<div className="toast"><CheckCircle2 size={16}/>{toast}<button onClick={()=>setToast('')}><X size={14}/></button></div>}
  </div>;
}