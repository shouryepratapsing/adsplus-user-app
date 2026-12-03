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

const DEMO_CAMPAIGNS = [
  { id: 'cmp-2084', name: 'Winter product launch', brand: 'Northstar Studio', status: 'Active', budget: 25000, spend: 8420, impressions: 84620, clicks: 1620, platforms: ['ChatGPT', 'Claude'], date: 'Dec 01 – Dec 18' },
  { id: 'cmp-2083', name: 'Website traffic — India', brand: 'Aster Living', status: 'In review', budget: 12000, spend: 0, impressions: 0, clicks: 0, platforms: ['ChatGPT', 'Gemini'], date: 'Dec 04 – Dec 20' },
  { id: 'cmp-2082', name: 'New collection awareness', brand: 'Morrow Supply', status: 'Paused', budget: 18000, spend: 11450, impressions: 108220, clicks: 2144, platforms: ['Claude', 'Gemini'], date: 'Nov 22 – Dec 10' },
  { id: 'cmp-2081', name: 'Founder newsletter', brand: 'Build Weekly', status: 'Completed', budget: 8000, spend: 8000, impressions: 72600, clicks: 1388, platforms: ['ChatGPT'], date: 'Nov 10 – Nov 28' }
];

const DEMO_TRANSACTIONS = [
  { id: 'TXN-89420', title: 'Wallet top-up', detail: 'UPI · demo transaction', date: 'Dec 02, 2026', amount: 15000, type: 'credit', status: 'Demo' },
  { id: 'TXN-89304', title: 'Winter product launch', detail: 'Verified ad delivery', date: 'Dec 02, 2026', amount: -1840, type: 'debit', status: 'Recorded' },
  { id: 'TXN-89182', title: 'New collection awareness', detail: 'Verified ad delivery', date: 'Dec 01, 2026', amount: -2600, type: 'debit', status: 'Recorded' },
  { id: 'TXN-88811', title: 'Wallet top-up', detail: 'Card · demo transaction', date: 'Nov 29, 2026', amount: 10000, type: 'credit', status: 'Demo' }
];

const money = (value) => '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number(value || 0));
const number = (value) => new Intl.NumberFormat('en-IN').format(Number(value || 0));
const titleFor = (page) => NAV.find((item) => item.id === page)?.label || 'Overview';
const readDemoCampaigns = () => {
  try {
    const saved = JSON.parse(localStorage.getItem('adsplus-studio-demo-campaigns') || '[]');
    return Array.isArray(saved) ? [...saved, ...DEMO_CAMPAIGNS] : DEMO_CAMPAIGNS;
  } catch { return DEMO_CAMPAIGNS; }
};

function Brand() {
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

function TrendChart() {
  return <div className="trend-chart">
    <div className="chart-y"><span>12k</span><span>9k</span><span>6k</span><span>3k</span><span>0</span></div>
    <svg viewBox="0 0 760 220" preserveAspectRatio="none" role="img" aria-label="Demo impressions trend chart">
      <defs><linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8a674e" stopOpacity=".20"/><stop offset="100%" stopColor="#8a674e" stopOpacity="0"/></linearGradient></defs>
      {[24,70,116,162,208].map((y) => <line key={y} x1="0" x2="760" y1={y} y2={y} className="grid-line"/>)}
      <path d="M0 178 C35 170 48 160 76 166 S120 149 152 156 S196 120 228 138 S272 124 304 132 S348 86 380 104 S424 95 456 110 S500 69 532 83 S576 63 608 75 S652 40 684 54 S728 26 760 32 L760 220 L0 220Z" fill="url(#chartFill)"/>
      <path d="M0 178 C35 170 48 160 76 166 S120 149 152 156 S196 120 228 138 S272 124 304 132 S348 86 380 104 S424 95 456 110 S500 69 532 83 S576 63 608 75 S652 40 684 54 S728 26 760 32" className="chart-line"/>
      <circle cx="760" cy="32" r="5" className="chart-point"/>
    </svg>
    <div className="chart-x"><span>Nov 26</span><span>Nov 28</span><span>Nov 30</span><span>Dec 02</span><span>Dec 03</span></div>
  </div>;
}

function Overview({ campaigns, go }) {
  const active = campaigns.filter((item) => item.status === 'Active').length;
  const spend = DEMO_CAMPAIGNS.reduce((sum, item) => sum + item.spend, 0);
  const impressions = DEMO_CAMPAIGNS.reduce((sum, item) => sum + item.impressions, 0);
  const clicks = DEMO_CAMPAIGNS.reduce((sum, item) => sum + item.clicks, 0);
  return <div className="page-stack">
    <div className="welcome-row">
      <div><div className="eyebrow">THURSDAY, DECEMBER 3, 2026</div><h1>Good evening, advertiser <span>✦</span></h1><p>Here's what's happening with your campaigns today.</p></div>
      <Button icon={Plus} onClick={() => go('create')}>Create campaign</Button>
    </div>
    <div className="demo-notice"><span className="notice-icon"><Sparkles size={16}/></span><div><strong>You're exploring Ads+ Studio</strong><p>This is a preview workspace with sample data. Campaigns and payments here are not live.</p></div><span className="notice-tag">PREVIEW MODE</span></div>
    <div className="stats-grid">
      <StatCard label="Total ad spend" value={money(spend)} change="+12.8%" note="vs. previous period" icon={Wallet}/>
      <StatCard label="Verified impressions" value={number(impressions)} change="+18.4%" note="vs. previous period" icon={Eye}/>
      <StatCard label="Clicks" value={number(clicks)} change="+8.2%" note="vs. previous period" icon={MousePointerClick}/>
      <StatCard label="Active campaigns" value={String(active).padStart(2,'0')} note="Across AI platforms" icon={Megaphone}/>
    </div>
    <div className="content-grid">
      <section className="panel performance-panel">
        <div className="panel-heading"><div><h2>Performance</h2><p>Verified impressions across your campaigns</p></div><select className="small-select" defaultValue="7"><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select></div>
        <div className="chart-legend"><span><i className="legend-dot"/><b>Impressions</b></span><span className="muted-legend">Sample analytics</span></div>
        <TrendChart/>
      </section>
      <section className="panel wallet-panel">
        <div className="panel-heading"><div><h2>Available balance</h2><p>Preview wallet</p></div><span className="wallet-badge"><Wallet size={15}/></span></div>
        <div className="balance-amount">{money(25000)}</div>
        <div className="balance-caption">Available for future campaigns</div>
        <div className="wallet-divider"/>
        <div className="wallet-mini-row"><span>Reserved for campaigns</span><strong>{money(8500)}</strong></div>
        <div className="wallet-mini-row"><span>Spent this month</span><strong>{money(17870)}</strong></div>
        <Button variant="outline" size="wide" icon={ArrowDownLeft} onClick={() => go('wallet')}>Manage wallet</Button>
      </section>
    </div>
    <section className="panel">
      <div className="panel-heading"><div><h2>Campaigns at a glance</h2><p>Keep track of your latest activity</p></div><button className="text-action" onClick={() => go('campaigns')}>View all <ArrowRight size={14}/></button></div>
      <CampaignTable campaigns={campaigns.slice(0,4)} compact/>
    </section>
    <div className="bottom-grid">
      <section className="panel">
        <div className="panel-heading"><div><h2>Recent transactions</h2><p>Your latest wallet activity</p></div><button className="text-action" onClick={() => go('transactions')}>All transactions <ArrowRight size={14}/></button></div>
        <div className="transaction-list">{DEMO_TRANSACTIONS.slice(0,3).map((t) => <TransactionRow key={t.id} item={t}/>)}</div>
      </section>
      <section className="panel tips-panel">
        <div className="tips-icon"><Sparkles size={18}/></div><div className="eyebrow">QUICK TIP</div><h3>Start with a focused audience</h3><p>Clear audience choices help your campaign learn faster. Begin with one market and expand after reviewing results.</p><button className="text-action" onClick={() => go('audience')}>Explore audience settings <ArrowRight size={14}/></button>
      </section>
    </div>
  </div>;
}

function CampaignTable({ campaigns, compact = false }) {
  return <div className="table-scroll"><table className="data-table"><thead><tr><th>Campaign</th><th>Status</th><th>Platforms</th><th>Budget</th><th>Spend</th>{!compact && <th>Impressions</th>}<th>Dates</th><th/></tr></thead><tbody>
    {campaigns.map((c) => <tr key={c.id}><td><div className="campaign-cell"><span className="campaign-avatar">{(c.brand || c.name).slice(0,1)}</span><span><strong>{c.name}</strong><small>{c.brand || 'Your business'} · {c.id}</small></span></div></td><td><Status value={c.status}/></td><td><div className="platform-chips">{(c.platforms || []).map((p) => <span key={p}>{p}</span>)}</div></td><td>{money(c.budget)}</td><td>{money(c.spend)}</td>{!compact && <td>{number(c.impressions)}</td>}<td className="date-cell">{c.date}</td><td><button className="icon-button" aria-label="More campaign options"><MoreHorizontal size={17}/></button></td></tr>)}
    {!campaigns.length && <tr><td colSpan="8" className="empty-cell">No campaigns yet. Create your first campaign to get started.</td></tr>}
  </tbody></table></div>;
}

function Campaigns({ campaigns, go }) {
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const filters = ['All', 'Active', 'In review', 'Paused', 'Completed', 'Draft'];
  const visible = campaigns.filter((c) => (filter === 'All' || c.status === filter) && (c.name + ' ' + (c.brand || '')).toLowerCase().includes(query.toLowerCase()));
  return <div className="page-stack">
    <div className="page-title-row"><div><div className="eyebrow">YOUR ADVERTISING</div><h1>Campaigns</h1><p>Manage every campaign from one place.</p></div><Button icon={Plus} onClick={() => go('create')}>New campaign</Button></div>
    <section className="panel">
      <div className="table-tools"><div className="filter-pills">{filters.map((f) => <button key={f} className={filter===f?'selected':''} onClick={() => setFilter(f)}>{f}</button>)}</div><div className="table-search"><Search size={15}/><input placeholder="Search campaigns" value={query} onChange={(e)=>setQuery(e.target.value)}/></div></div>
      <CampaignTable campaigns={visible}/>
    </section>
  </div>;
}

const EMPTY_FORM = {
  name: '', brand: '', objective: 'Website traffic', website: '', description: '',
  country: 'India', language: 'English', platforms: ['ChatGPT','Claude','Gemini'],
  audience: 'All interested audiences', title: '', body: '', targetUrl: '',
  cta: 'Visit website', budget: '1000', dailyLimit: '200',
  startDate: '2026-12-04', endDate: '2026-12-14'
};

function CreateCampaign({ onSave, onCancel }) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const steps = ['Basics', 'Audience', 'Ad creative', 'Budget', 'Review'];
  const patch = (key, value) => setForm((old) => ({ ...old, [key]: value }));
  const togglePlatform = (platform) => patch('platforms', form.platforms.includes(platform) ? form.platforms.filter((p)=>p!==platform) : [...form.platforms, platform]);
  const next = () => {
    setError('');
    if (step===0 && (!form.name.trim() || !form.brand.trim() || !form.website.trim())) return setError('Campaign name, business name and website are required.');
    if (step===1 && !form.platforms.length) return setError('Select at least one platform preference.');
    if (step===2 && (!form.title.trim() || !form.body.trim() || !form.targetUrl.trim())) return setError('Add an ad headline, description and destination URL.');
    if (step===3 && (Number(form.budget)<100 || Number(form.dailyLimit)<1 || !form.startDate || !form.endDate || form.endDate<form.startDate)) return setError('Check your budget and campaign dates.');
    if (step<4) setStep(step+1); else { setSaving(true); onSave(form); }
  };
  const input = (label, key, placeholder, type='text', hint='') => <label className="field"><span>{label}</span><input type={type} value={form[key]} placeholder={placeholder} onChange={(e)=>patch(key,e.target.value)}/>{hint && <small>{hint}</small>}</label>;
  return <div className="page-stack create-page">
    <div className="page-title-row"><div><div className="eyebrow">CAMPAIGN BUILDER</div><h1>Create a campaign</h1><p>Five simple steps. Your progress stays in this preview workspace.</p></div><button className="back-link" onClick={onCancel}><X size={16}/> Cancel</button></div>
    <section className="panel wizard-panel">
      <div className="stepper">{steps.map((s,i)=><button key={s} className={'stepper-step '+(i===step?'current':i<step?'done':'')} onClick={()=>i<step&&setStep(i)}><span>{i<step?<Check size={14}/>:i+1}</span><b>{s}</b></button>)}</div>
      <div className="wizard-body">
        {step===0 && <><div className="wizard-title"><span className="wizard-icon"><Building2 size={19}/></span><div><h2>Let's start with the basics</h2><p>Give your campaign a name and tell us what you want to achieve.</p></div></div><div className="form-grid">{input('Campaign name *','name','e.g. Summer product launch')}{input('Business / brand name *','brand','Your business name')}<label className="field"><span>Campaign objective</span><select value={form.objective} onChange={(e)=>patch('objective',e.target.value)}><option>Website traffic</option><option>Brand awareness</option><option>Product promotion</option><option>Lead generation · traffic-based</option></select></label>{input('Business website *','website','https://example.com','url') }<label className="field full"><span>What are you promoting? <i>Optional</i></span><textarea rows="3" value={form.description} onChange={(e)=>patch('description',e.target.value)} placeholder="A short description of your business or offer"/></label></div></>}
        {step===1 && <><div className="wizard-title"><span className="wizard-icon"><Target size={19}/></span><div><h2>Choose your audience</h2><p>Select where you'd like your campaign to be considered for delivery.</p></div></div><div className="form-grid"><label className="field"><span>Country</span><select value={form.country} onChange={(e)=>patch('country',e.target.value)}><option>India</option><option>United States</option><option>United Kingdom</option><option>Canada</option><option>Australia</option><option>Worldwide</option></select></label><label className="field"><span>Language</span><select value={form.language} onChange={(e)=>patch('language',e.target.value)}><option>English</option><option>Hindi</option><option>English + Hindi</option><option>All available</option></select></label><label className="field full"><span>Platform preferences</span><div className="platform-picker">{['ChatGPT','Claude','Gemini'].map((p)=> <button key={p} type="button" className={form.platforms.includes(p)?'platform-option picked':'platform-option'} onClick={()=>togglePlatform(p)}><span className={'platform-logo '+p.toLowerCase()}>{p==='ChatGPT'?'◎':p==='Claude'?'✳':'✦'}</span><span><strong>{p}</strong><small>{p==='ChatGPT'?'OpenAI assistant':p==='Claude'?'Anthropic assistant':'Google assistant'}</small></span><i>{form.platforms.includes(p)&&<Check size={13}/>}</i></button>)}</div><small>These are campaign preferences. Platform-level delivery filters require matching inventory selectors to be enabled.</small></label><label className="field full"><span>Audience category</span><select value={form.audience} onChange={(e)=>patch('audience',e.target.value)}><option>All interested audiences</option><option>Business & entrepreneurship</option><option>Technology & software</option><option>Education & learning</option><option>Shopping & lifestyle</option><option>Travel & hospitality</option></select><small>Interest categories are stored as campaign preferences, not guaranteed individual-user targeting.</small></label></div></>}
        {step===2 && <><div className="wizard-title"><span className="wizard-icon"><FileText size={19}/></span><div><h2>Make your ad stand out</h2><p>Write a clear headline and a short description. Keep the promise honest.</p></div></div><div className="form-grid">{input('Ad headline *','title','A clear, useful headline') }<label className="field"><span>Call to action</span><select value={form.cta} onChange={(e)=>patch('cta',e.target.value)}><option>Visit website</option><option>Learn more</option><option>Explore now</option><option>Get started</option><option>Shop now</option></select></label><label className="field full"><span>Sponsored description *</span><textarea rows="4" maxLength="200" value={form.body} onChange={(e)=>patch('body',e.target.value)} placeholder="Explain what people will find when they visit your website."/><small>{form.body.length}/200 characters</small></label>{input('Destination URL *','targetUrl','https://example.com/offer','url','Use a secure HTTPS website.')}</div><div className="preview-wrap"><div className="preview-label">LIVE AD PREVIEW <span>Sponsored placement</span></div><div className="ad-preview"><span className="sponsored-label">Sponsored</span><strong>{form.brand || 'Your brand'}</strong><h3>{form.title || 'Your ad headline will appear here'}</h3><p>{form.body || 'Your sponsored description will appear in this space.'}</p><a>{form.cta} <ArrowUpRight size={13}/></a><small>{form.targetUrl || 'yourwebsite.com'}</small></div></div></>}
        {step===3 && <><div className="wizard-title"><span className="wizard-icon"><Wallet size={19}/></span><div><h2>Set your budget & schedule</h2><p>Choose a spending cap that fits your plan. You can adjust it before launch.</p></div></div><div className="form-grid">{input('Total campaign budget (₹) *','budget','1000','number','Minimum shown here is a demo value, not a live pricing quote.')}{input('Daily budget preference (₹) *','dailyLimit','200','number','A preference only; automated daily spend caps are not enabled yet.')}{input('Start date *','startDate','','date')}{input('End date *','endDate','','date')}</div><div className="budget-summary"><div><span>Campaign budget</span><strong>{money(form.budget)}</strong></div><div><span>Daily preference</span><strong>{money(form.dailyLimit)}</strong></div><div><span>Billing model</span><strong>Verified impression</strong></div></div><div className="hint-banner"><ShieldCheck size={17}/><span>Final rate and expected delivery are confirmed by Ads+ when inventory pricing is configured. This preview does not reserve funds or start delivery.</span></div></>}
        {step===4 && <><div className="wizard-title"><span className="wizard-icon"><CheckCircle2 size={19}/></span><div><h2>Review your campaign</h2><p>Check the details before saving this preview draft.</p></div></div><div className="review-grid"><div><span>Campaign</span><strong>{form.name}</strong></div><div><span>Business</span><strong>{form.brand}</strong></div><div><span>Objective</span><strong>{form.objective}</strong></div><div><span>Website</span><strong>{form.website}</strong></div><div><span>Platforms</span><strong>{form.platforms.join(', ')}</strong></div><div><span>Country & language</span><strong>{form.country} · {form.language}</strong></div><div><span>Total budget</span><strong>{money(form.budget)}</strong></div><div><span>Schedule</span><strong>{form.startDate} – {form.endDate}</strong></div></div><div className="ad-preview review-ad"><span className="sponsored-label">Sponsored</span><strong>{form.brand}</strong><h3>{form.title}</h3><p>{form.body}</p><a>{form.cta} <ArrowUpRight size={13}/></a><small>{form.targetUrl}</small></div><div className="hint-banner"><ShieldCheck size={17}/><span>Saving creates a local demo draft only. It will not charge your wallet, submit to the live review queue or activate an ad.</span></div></>}
      </div>
      {error && <div className="form-error">{error}</div>}
      <div className="wizard-footer"><button className="back-link" onClick={()=>step===0?onCancel():setStep(step-1)}>{step===0?'Cancel':<><ChevronLeft size={16}/> Back</>}</button><div><span className="step-caption">STEP {step+1} OF 5</span><Button icon={step===4?CheckCircle2:ArrowRight} onClick={next}>{step===4?'Save demo draft':'Continue'}</Button></div></div>
    </section>
  </div>;
}

function Analytics() {
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">MEASURE WHAT MATTERS</div><h1>Analytics</h1><p>Understand how your sponsored placements are performing.</p></div><select className="date-select" defaultValue="30"><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></div>
    <div className="stats-grid"><StatCard label="Verified impressions" value="310,440" change="+18.4%" note="vs. previous period" icon={Eye}/><StatCard label="Clicks" value="5,152" change="+8.2%" note="vs. previous period" icon={MousePointerClick}/><StatCard label="Click-through rate" value="1.66%" change="+0.12%" note="vs. previous period" icon={Activity}/><StatCard label="Total spend" value={money(27870)} change="+12.8%" note="vs. previous period" icon={Wallet}/></div>
    <section className="panel performance-panel"><div className="panel-heading"><div><h2>Impression performance</h2><p>Daily verified impressions · sample data</p></div><span className="report-tag">DEMO REPORT</span></div><TrendChart/></section>
    <section className="panel"><div className="panel-heading"><div><h2>Platform performance</h2><p>Illustrative comparison from sample data</p></div></div><div className="platform-performance">{[['ChatGPT',58,'179,880'],['Claude',27,'83,820'],['Gemini',15,'46,740']].map(([name,pct,count])=><div className="platform-performance-row" key={name}><span>{name}</span><div className="progress-track"><i style={{width:pct+'%'}}/></div><strong>{count}</strong><small>{pct}%</small></div>)}</div></section>
  </div>;
}

function WalletPage({ go }) {
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">BILLING CENTER</div><h1>Billing & wallet</h1><p>Track available funds and campaign reservations.</p></div><Button icon={ArrowDownLeft} onClick={()=>go('transactions')}>View transactions</Button></div>
    <div className="wallet-summary-grid"><section className="balance-card"><div className="balance-card-top"><span>PREVIEW WALLET BALANCE</span><Wallet size={18}/></div><strong>{money(25000)}</strong><p>Available funds · sample data</p><div className="balance-card-bottom"><span><i/> Preview account</span><span>INR · ₹</span></div></section><StatCard label="Reserved budget" value={money(8500)} note="For active campaigns" icon={ShieldCheck}/><StatCard label="Spent this month" value={money(17870)} change="+9.4%" note="Sample data" icon={TrendingUp}/></div>
    <section className="panel billing-panel"><div><div className="eyebrow">ADD FUNDS</div><h2>Top up your advertising wallet</h2><p>UPI, cards and net banking will be available after payment gateway configuration and account verification.</p></div><div className="topup-controls"><div className="amount-choices">{[500,1000,2500,5000].map((n)=><button key={n} type="button" onClick={(e)=>e.currentTarget.classList.toggle('chosen')}>{money(n)}</button>)}</div><Button icon={CreditCard} disabled onClick={()=>{}}>Payment setup pending</Button></div><div className="payment-methods"><span>UPI</span><span>Visa / Mastercard</span><span>Net banking</span><span>Secure checkout planned</span></div></section>
    <section className="panel"><div className="panel-heading"><div><h2>Recent wallet activity</h2><p>Demo ledger preview</p></div><button className="text-action" onClick={()=>go('transactions')}>Full history <ArrowRight size={14}/></button></div><div className="transaction-list">{DEMO_TRANSACTIONS.map((item)=><TransactionRow key={item.id} item={item}/>)}</div></section>
  </div>;
}

function TransactionRow({ item }) {
  const credit = item.type === 'credit';
  return <div className="transaction-row"><span className={'transaction-icon '+(credit?'credit':'debit')}>{credit?<ArrowDownLeft size={16}/>:<ArrowUpRight size={16}/>}</span><div className="transaction-copy"><strong>{item.title}</strong><small>{item.detail} · {item.date}</small></div><strong className={'transaction-amount '+(credit?'credit-text':'')}>{credit?'+':'−'}{money(Math.abs(item.amount))}</strong><span className="transaction-status">{item.status}</span></div>;
}

function Transactions() {
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">ACCOUNT ACTIVITY</div><h1>Transactions</h1><p>A clear record of wallet credits and campaign spending.</p></div><Button variant="outline" icon={FileText} onClick={()=>window.alert('CSV export will be connected to the authenticated API.')}>Export report</Button></div>
    <section className="panel"><div className="table-tools"><div className="filter-pills"><button className="selected">All activity</button><button>Credits</button><button>Spending</button></div><button className="export-filter"><Filter size={15}/> Filters <ChevronDown size={13}/></button></div><div className="transaction-list transaction-page">{DEMO_TRANSACTIONS.map((item)=><TransactionRow key={item.id} item={item}/>)}</div><div className="table-footnote">Demo records only · No real payment or debit has occurred.</div></section>
  </div>;
}

function Audience() {
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">CAMPAIGN PREFERENCES</div><h1>Audience & placements</h1><p>See available network preferences before creating a campaign.</p></div></div>
    <section className="panel audience-intro"><span className="audience-orb"><Globe2 size={20}/></span><div><h2>Reach people where they work with AI</h2><p>Ads+ supports sponsored link placements across its participating assistant surfaces. Availability depends on extension coverage, eligibility and live inventory.</p></div></section>
    <div className="platform-cards">{[['ChatGPT','OpenAI','◎','live'],['Claude','Anthropic','✳','live'],['Gemini','Google','✦','live']].map(([name,company,mark,state])=><article className="platform-card" key={name}><span className={'platform-logo '+name.toLowerCase()}>{mark}</span><div><strong>{name}</strong><small>{company}</small></div><span className="platform-state">Network option</span><p>Sponsored text and link format. Real delivery remains subject to active inventory.</p></article>)}</div>
    <section className="panel"><div className="panel-heading"><div><h2>Targeting options</h2><p>Preferences shown in the campaign builder</p></div></div><div className="targeting-grid"><div><Globe2 size={17}/><strong>Country / region</strong><span>Country-level preference</span></div><div><Languages size={17}/><strong>Language</strong><span>Language preference</span></div><div><Users size={17}/><strong>Audience category</strong><span>Interest category preference</span></div><div><Monitor size={17}/><strong>Device type</strong><span>Availability depends on device selectors</span></div></div><div className="hint-banner"><ShieldCheck size={17}/><span>Audience settings are preferences in this preview. We won't claim person-level targeting or platform-level delivery until matching selectors are connected to ad serving.</span></div></section>
  </div>;
}

function Settings() {
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">WORKSPACE PREFERENCES</div><h1>Settings</h1><p>Manage your business details and workspace preferences.</p></div></div>
    <section className="panel settings-panel"><div className="settings-heading"><span className="settings-icon"><Building2 size={18}/></span><div><h2>Business profile</h2><p>Business information shown in campaign reviews.</p></div></div><div className="form-grid"><label className="field"><span>Business name</span><input defaultValue="Northstar Studio" disabled/></label><label className="field"><span>Business email</span><input defaultValue="hello@example.com" disabled/></label><label className="field"><span>Website</span><input defaultValue="https://example.com" disabled/></label><label className="field"><span>Country</span><input defaultValue="India" disabled/></label></div><div className="settings-footnote">Profile editing will be enabled after advertiser authentication is added.</div></section>
    <section className="panel settings-panel"><div className="settings-heading"><span className="settings-icon"><ShieldCheck size={18}/></span><div><h2>Security & access</h2><p>Advertiser sign-in and team members are not enabled in this preview.</p></div></div><div className="settings-list"><div><span>Login and signup</span><strong>Not added yet</strong></div><div><span>Team access</span><strong>Coming with authentication</strong></div><div><span>Two-step verification</span><strong>Not configured</strong></div></div></section>
  </div>;
}

function Help() {
  const [open,setOpen] = useState(0);
  const faqs = [
    ['When will an ad start running?','A campaign will only go live after advertiser authentication, wallet validation, creative moderation and admin approval are available. This preview does not deliver ads.'],
    ['How is an impression counted?','The current Ads+ extension verifies an impression after the sponsored placement has been visible for at least five seconds.'],
    ['Can I choose ChatGPT, Claude or Gemini?','The campaign builder stores platform preferences. Exact placement targeting will be activated only after the matching provider selectors are connected to the ad-serving API.'],
    ['Can I add money to this wallet?','Not in this preview. The Razorpay order and webhook flow must be configured and tested in staging before real payments are enabled.'],
    ['How do I get a refund?','Refund and cancellation policies will be published before live advertiser billing is enabled.']
  ];
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">WE'RE HERE TO HELP</div><h1>Help & support</h1><p>Answers to common campaign and billing questions.</p></div></div>
    <section className="panel faq-panel"><div className="faq-title"><span className="settings-icon"><CircleHelp size={19}/></span><div><h2>Frequently asked questions</h2><p>Quick answers to get you moving.</p></div></div>{faqs.map(([q,a],i)=><div className="faq-item" key={q}><button onClick={()=>setOpen(open===i?-1:i)}><strong>{q}</strong><ChevronDown className={open===i?'rotated':''} size={17}/></button>{open===i&&<p>{a}</p>}</div>)}</section>
    <section className="panel support-card"><span className="support-orb"><MessageCircle size={18}/></span><div><h2>Need a hand?</h2><p>Support channels will be connected before public launch.</p></div><span className="support-email">Support setup pending</span></section>
  </div>;
}

export default function App() {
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