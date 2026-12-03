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

const money = (value) => '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number(value || 0));
const number = (value) => new Intl.NumberFormat('en-IN').format(Number(value || 0));
const titleFor = (page) => NAV.find((item) => item.id === page)?.label || 'Overview';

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

function StatCard({ label, value, change, icon: Icon, note }) {
  return <article className="stat-card">
    <div className="stat-top"><span>{label}</span><span className="stat-icon"><Icon size={17}/></span></div>
    <strong>{value}</strong>
    <div className="stat-foot">{change && <span className="positive"><TrendingUp size={13}/>{change}</span>}<span>{note}</span></div>
  </article>;
}

function PerformanceChart() {
  return <section className="panel chart-panel">
    <div className="panel-heading">
      <div><h2>Performance overview</h2><p>Simple performance graph · preview</p></div>
      <span className="chart-range">Preview</span>
    </div>
    <div className="simple-chart">
      <div className="chart-scale"><span></span><span></span><span></span></div>
      <svg viewBox="0 0 640 170" preserveAspectRatio="none" role="img" aria-label="Illustrative up-and-down line graph preview, not live account data">
        <line className="chart-grid" x1="28" y1="24" x2="624" y2="24"/>
        <line className="chart-grid" x1="28" y1="82" x2="624" y2="82"/>
        <line className="chart-grid" x1="28" y1="142" x2="624" y2="142"/>
        <polyline className="chart-line" points="28,122 94,94 160,108 226,63 292,88 358,48 424,76 490,38 556,62 624,29"/>
        <circle className="chart-point" cx="624" cy="29" r="4"/>
      </svg>
      <div className="chart-days"><span>Recent</span><span>Latest</span></div>
    </div>
    <p className="chart-note">Illustrative line preview only. No account analytics are being reported until sign-in is connected.</p>
  </section>;
}

function Overview({ config, apiState, go }) {
  const placements = config?.placements || {};
  const placementRows = ['ChatGPT','Claude','Gemini'];
  return <div className="page-stack">
    <div className="welcome-row"><div><div className="eyebrow">ADVERTISER WORKSPACE</div><h1>Welcome to Ads+ Studio <span>✦</span></h1><p>Live platform configuration from Ads+ API.</p></div><Button icon={Plus} onClick={() => go('create')}>Create campaign</Button></div>
    <div className="demo-notice"><span className="notice-icon"><ShieldCheck size={16}/></span><div><strong>{apiState === 'connected' ? 'Connected to Ads+ API' : 'API connection unavailable'}</strong><p>{apiState === 'connected' ? 'Platform settings below are fetched from the staging API. Account data appears after advertiser sign-in is added.' : 'Could not load live platform configuration. Check the API service and try refreshing.'}</p></div><span className="notice-tag">{apiState === 'connected' ? 'LIVE CONFIG' : 'OFFLINE'}</span></div>
    <div className="stats-grid">
      <StatCard label="Campaigns" value="0" note="Account sign-in pending" icon={Megaphone}/>
      <StatCard label="Verified impressions" value="0" note="No account activity loaded" icon={Eye}/>
      <StatCard label="Total spend" value="₹0" note="Account sign-in pending" icon={Wallet}/>
      <StatCard label="Wallet balance" value="₹0" note="Account sign-in pending" icon={CreditCard}/>
    </div>
    <PerformanceChart/>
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
  return <div className="page-stack">
    <div className="page-title-row"><div><div className="eyebrow">YOUR ADVERTISING</div><h1>Campaigns</h1><p>Your campaign records will load after advertiser sign-in.</p></div><Button icon={Plus} onClick={() => go('create')}>New campaign</Button></div>
    <div className="stats-grid">
      <StatCard label="Total campaigns" value="0" note="No account records loaded" icon={Megaphone}/>
      <StatCard label="Active campaigns" value="0" note="No account records loaded" icon={Activity}/>
      <StatCard label="Total budget" value="₹0" note="Account sign-in pending" icon={Wallet}/>
      <StatCard label="Total spend" value="₹0" note="Account sign-in pending" icon={CircleDollarSign}/>
    </div>
    <section className="panel"><div className="empty-cell">No campaigns to show yet. Connect an advertiser account to load real campaign records.</div></section>
  </div>;
}

function CreateCampaign({ onCancel }) {
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">CAMPAIGN BUILDER</div><h1>Create a campaign</h1><p>Campaign creation is connected to the API but requires an authenticated advertiser account.</p></div></div><section className="panel"><div className="settings-heading"><span className="settings-icon"><ShieldCheck size={18}/></span><div><h2>Sign-in integration pending</h2><p>Login/signup was intentionally left out. Once authentication is added, this page will submit campaign drafts to the advertiser API.</p></div></div><div className="hint-banner"><ShieldCheck size={17}/><span>No local demo draft will be created, and no fake campaign will be added to your account.</span></div><div className="wizard-footer"><button className="back-link" onClick={onCancel}>Back to campaigns</button></div></section></div>;
}

function Analytics() {
  return <div className="page-stack">
    <div className="page-title-row"><div><div className="eyebrow">MEASURE WHAT MATTERS</div><h1>Analytics</h1><p>Live metrics will appear here when the advertiser account is connected.</p></div></div>
    <div className="stats-grid">
      <StatCard label="Verified impressions" value="0" note="No account data loaded" icon={Eye}/>
      <StatCard label="Clicks" value="0" note="No account data loaded" icon={MousePointerClick}/>
      <StatCard label="Total spend" value="₹0" note="Account sign-in pending" icon={Wallet}/>
    </div>
    <PerformanceChart/>
  </div>;
}

function WalletPage({ go }) {
  return <div className="page-stack">
    <div className="page-title-row"><div><div className="eyebrow">BILLING CENTER</div><h1>Billing & wallet</h1><p>Wallet records are private to your advertiser account.</p></div><Button variant="outline" icon={ArrowRight} onClick={() => go('transactions')}>Transactions</Button></div>
    <div className="stats-grid">
      <StatCard label="Wallet balance" value="₹0" note="Shown as zero until account data loads" icon={Wallet}/>
      <StatCard label="Reserved budget" value="₹0" note="Account sign-in pending" icon={CreditCard}/>
      <StatCard label="Payment orders" value="0" note="No account records loaded" icon={ReceiptText}/>
    </div>
    <section className="panel"><div className="panel-heading"><div><h2>Wallet status</h2><p>Live ledger requires advertiser authentication.</p></div></div><div className="empty-cell">No wallet transactions loaded. Payment top-up stays unavailable until sign-in and Razorpay configuration are complete.</div></section>
  </div>;
}

function Transactions() {
  return <div className="page-stack">
    <div className="page-title-row"><div><div className="eyebrow">ACCOUNT ACTIVITY</div><h1>Transactions</h1><p>Only verified wallet ledger entries are shown.</p></div></div>
    <div className="stats-grid">
      <StatCard label="Transactions" value="0" note="No account records loaded" icon={ReceiptText}/>
      <StatCard label="Credits" value="₹0" note="Account sign-in pending" icon={ArrowDownLeft}/>
      <StatCard label="Debits" value="₹0" note="Account sign-in pending" icon={ArrowUpRight}/>
    </div>
    <section className="panel"><div className="empty-cell">No transactions to show. Connect an advertiser account to load the live wallet ledger.</div></section>
  </div>;
}

function Audience({ config }) {
  const placements = config?.placements || {};
  const targeting = config?.targeting || {};
  const rows = [['ChatGPT','OpenAI','◎'],['Claude','Anthropic','✳'],['Gemini','Google','✦']];
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">CAMPAIGN PREFERENCES</div><h1>Audience & placements</h1><p>Availability and targeting capabilities from the Ads+ API.</p></div></div>
    <section className="panel audience-intro"><span className="audience-orb"><Globe2 size={20}/></span><div><h2>Network configuration</h2><p>These statuses reflect current server-side placement flags, not guaranteed delivery inventory.</p></div></section>
    <div className="platform-cards">{rows.map(([name,company,mark])=><article className="platform-card" key={name}><span className={'platform-logo '+name.toLowerCase()}>{mark}</span><div><strong>{name}</strong><small>{company}</small></div><span className="platform-state">{placements[name] ? 'Enabled' : 'Disabled'}</span><p>{placements[name] ? 'Placement flag is enabled in the API configuration.' : 'Placement flag is currently disabled in the API configuration.'}</p></article>)}</div>
    <section className="panel"><div className="panel-heading"><div><h2>Targeting capabilities</h2><p>Current API configuration</p></div></div><div className="targeting-grid"><div><Globe2 size={17}/><strong>Country / region</strong><span>{targeting.country ? 'Supported' : 'Unavailable'}</span></div><div><Languages size={17}/><strong>Language</strong><span>{targeting.language ? 'Supported' : 'Unavailable'}</span></div><div><Users size={17}/><strong>Audience category</strong><span>{targeting.audience_category || 'Unavailable'}</span></div><div><Monitor size={17}/><strong>Device type</strong><span>{targeting.device ? 'Supported' : 'Unavailable'}</span></div></div><div className="hint-banner"><ShieldCheck size={17}/><span>Audience category is a preference only where the API says preference_only. No person-level targeting is implied.</span></div></section>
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
    if (page==='audience') return <Audience config={config}/>;
    if (page==='settings') return <Settings/>;
    return <Help/>;
  }, [page,config,apiState]);
  const groups = ['WORKSPACE','INSIGHTS','BILLING','ACCOUNT'];
  return <div className="studio-shell">
    <aside className={'sidebar '+(menuOpen?'open':'')}>
      <div className="sidebar-top"><Brand/><button className="sidebar-close" onClick={()=>setMenuOpen(false)}><X size={18}/></button></div>
      <div className="workspace-switch"><img className="workspace-logo" src="/adsplus-logo.svg" alt=""/><span><strong>Advertiser workspace</strong><small>Ads+ Studio</small></span><ChevronDown size={14}/></div>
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
}
