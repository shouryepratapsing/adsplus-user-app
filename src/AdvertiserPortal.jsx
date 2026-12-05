import React, { useCallback, useEffect, useState } from 'react';
import { authClient } from './auth-client.js';
import { readApiConfig } from './adsplus-api.js';
import { ArrowLeft, ArrowUpRight, BadgeCheck, Building2, CalendarDays, CircleAlert, ExternalLink, LogOut, Plus, RefreshCw, ShieldCheck, Wallet } from 'lucide-react';
import './advertiser.css';


function money(paise) {
  try {
    const value = BigInt(paise || 0);
    return '₹' + (value / 100n).toLocaleString('en-IN') + '.' + String(value % 100n).padStart(2, '0');
  } catch { return '₹0.00'; }
}
function toPaise(value) {
  const raw = String(value ?? '').trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) throw new Error('Enter rupees with up to 2 decimal places.');
  const [whole, fraction = ''] = raw.split('.');
  const result = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (result <= 0n) throw new Error('Amount must be greater than zero.');
  return result.toString();
}
function dateInput(date) {
  const value = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return value.toISOString().slice(0, 16);
}
function displayDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
function errorMessage(error) {
  const messages = {
    advertiser_account_not_provisioned: 'This Google email is not yet linked to an advertiser profile. Ask an Ads+ administrator to add it in the Advertisers section.',
    advertiser_account_ambiguous: 'Multiple advertiser profiles use this email. Contact Ads+ administration.',
    campaign_locked_for_ad_changes: 'Ads can only be submitted to draft or paused campaigns.',
    campaign_not_found: 'This campaign does not belong to your advertiser account.'
  };
  return messages[error.code] || error.message || 'Something went wrong. Please try again.';
}

export default function AdvertiserPortal() {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('checking');
  const [advertiser, setAdvertiser] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [ads, setAds] = useState([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [campaignOpen, setCampaignOpen] = useState(false);
  const [adCampaignId, setAdCampaignId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMode, setAuthMode] = useState('signin');

  const request = useCallback(async (activeUser, path, options = {}) => {
    const { apiBaseUrl } = await readApiConfig();
    if (!apiBaseUrl) throw new Error('Ads+ API is not configured for this deployment.');
    const response = await fetch(apiBaseUrl + path, {
      method: options.method || 'GET',
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {})
      },
      credentials: 'include',
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: 'no-store'
    });
    const payload = response.status === 204 ? {} : await response.json().catch(() => ({}));
    if (!response.ok) {
      const failure = new Error(payload.error || 'request_failed');
      failure.status = response.status;
      failure.code = payload.error;
      throw failure;
    }
    return payload;
  }, []);

  const loadWorkspace = useCallback(async activeUser => {
    if (!activeUser) return;
    setStatus('loading');
    setError('');
    try {
      const profile = await request(activeUser, '/v1/advertiser/me');
      const [summary, campaignResponse, adResponse] = await Promise.all([
        request(activeUser, '/v1/advertiser/dashboard'),
        request(activeUser, '/v1/advertiser/campaigns?limit=100&offset=0'),
        request(activeUser, '/v1/advertiser/ads?limit=100&offset=0')
      ]);
      setAdvertiser(profile.advertiser);
      setMetrics(summary.metrics);
      setCampaigns(campaignResponse.items || []);
      setAds(adResponse.items || []);
      setStatus('ready');
    } catch (failure) {
      setError(errorMessage(failure));
      setStatus(failure.code === 'advertiser_account_not_provisioned' || failure.code === 'advertiser_account_ambiguous' ? 'no_access' : 'error');
    }
  }, [request]);

  useEffect(() => {
    let active = true;
    authClient.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) throw sessionError;
      const activeUser = data?.user || null;
      setUser(activeUser);
      setNotice('');
      if (activeUser) loadWorkspace(activeUser);
      else { setStatus('signed_out'); setAdvertiser(null); }
    }).catch(failure => {
      if (!active) return;
      setError(failure?.message || 'Could not restore your Ads+ session.');
      setStatus('error');
    });
    return () => { active = false; };
  }, [loadWorkspace]);

  const submitCampaign = async event => {
    event.preventDefault();
    if (busy || !user) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true); setError('');
    try {
      const starts = new Date(data.get('starts_at'));
      const ends = new Date(data.get('ends_at'));
      if (Number.isNaN(starts.getTime()) || Number.isNaN(ends.getTime()) || ends <= starts) {
        throw new Error('Campaign end date must be after its start date.');
      }
      await request(user, '/v1/advertiser/campaigns', {
        method: 'POST',
        body: {
          name: data.get('name'),
          pricing_model: 'cpm',
          rate_paise: toPaise(data.get('rate')),
          budget_paise: toPaise(data.get('budget')),
          daily_cap_per_device: Number(data.get('daily_cap_per_device')),
          starts_at: starts.toISOString(),
          ends_at: ends.toISOString()
        }
      });
      setCampaignOpen(false);
      setNotice('Campaign request submitted as a draft. Ads+ admin approval is required.');
      await loadWorkspace(user);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  };

  const submitAd = async event => {
    event.preventDefault();
    if (busy || !user) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true); setError('');
    try {
      await request(user, '/v1/advertiser/ads', {
        method: 'POST',
        body: {
          campaign_id: adCampaignId,
          title: data.get('title'),
          body: data.get('body'),
          cta_text: data.get('cta_text'),
          target_url: data.get('target_url')
        }
      });
      setAdCampaignId('');
      setNotice('Sponsored link submitted as paused. Ads+ admin review is required.');
      await loadWorkspace(user);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  };

  const signIn = async () => {
    setError('');
    try {
      const result = await authClient.signIn.social({ provider: 'google', callbackURL: window.location.href });
      if (result?.error) throw new Error(result.error.message || 'Google sign-in failed.');
    } catch (failure) { setError(failure.message || 'Google sign-in is not configured yet.'); }
  };

  const signInWithEmail = async event => {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      if (authMode === 'signup') {
        const result = await authClient.signUp.email({ email: email.trim(), password, name: email.split('@')[0] });
        if (result?.error) throw new Error(result.error.message || 'Could not create your account.');
        setNotice('Account created. Verify your email, then sign in.');
      } else {
        const result = await authClient.signIn.email({ email: email.trim(), password });
        if (result?.error) throw new Error(result.error.message || 'Email or password is incorrect.');
        const session = await authClient.getSession();
        const activeUser = session?.data?.user || null;
        if (!activeUser) throw new Error('Could not restore your Ads+ session.');
        setUser(activeUser);
        await loadWorkspace(activeUser);
      }
    } catch (failure) { setError(failure.message || 'Could not sign in.'); }
    finally { setBusy(false); }
  };

  const doSignOut = async () => {
    try { await authClient.signOut(); setUser(null); setStatus('signed_out'); setAdvertiser(null); }
    catch (failure) { setError(failure.message || 'Could not sign out.'); }
  };

  if (status === 'checking' || status === 'loading') {
    return <div className="adv-gate"><div className="adv-gate-card"><span className="adv-brand-mark">A<span>+</span></span><h1>Advertiser Studio</h1><p>Loading your secure workspace…</p><span className="adv-spinner" /></div></div>;
  }
  if (!user) {
    return <div className="adv-gate"><div className="adv-gate-card"><a className="adv-brand" href="/"><span className="adv-brand-mark">A<span>+</span></span><strong>Ads<span>+</span></strong></a><span className="adv-eyebrow">ADVERTISER STUDIO</span><h1>Put your brand in the conversation.</h1><p>Sign in with the verified Google email registered to your Ads+ advertiser profile.</p><button className="adv-primary adv-wide" onClick={signIn} disabled={busy}>Continue with Google</button><div className="adv-auth-divider">OR CONTINUE WITH EMAIL</div><form className="adv-auth-form" onSubmit={signInWithEmail}><label>Email<input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" required/></label><label>Password<input type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} minLength={10} required/></label><button className="adv-primary adv-wide" disabled={busy}>{busy ? 'Please wait…' : authMode === 'signup' ? 'Create account' : 'Sign in'}</button></form><button className="adv-back adv-auth-toggle" onClick={() => setAuthMode(authMode === 'signup' ? 'signin' : 'signup')}>{authMode === 'signup' ? 'Already have an account? Sign in' : 'New to Ads+? Create an account'}</button>{notice && <p className="adv-success">{notice}</p>}{error && <p className="adv-error">{error}</p>}<a className="adv-back" href="/">← Back to your Ads+ account</a></div></div>;
  }
  if (status === 'no_access') {
    return <div className="adv-gate"><div className="adv-gate-card"><span className="adv-brand-mark">A<span>+</span></span><span className="adv-eyebrow">ACCOUNT SETUP REQUIRED</span><h1>One more step.</h1><p>You are signed in as <strong>{user.email}</strong>, but this email is not provisioned as an advertiser.</p><div className="adv-notice">Ask an Ads+ administrator to add this verified email under Admin → Advertisers. Then return here and sign in again.</div><button className="adv-secondary adv-wide" onClick={doSignOut}>Sign out</button><a className="adv-back" href="/">← Back to Ads+</a></div></div>;
  }
  if (status === 'error') {
    return <div className="adv-gate"><div className="adv-gate-card"><span className="adv-brand-mark">A<span>+</span></span><h1>Workspace unavailable</h1><p>{error}</p><button className="adv-primary adv-wide" onClick={() => loadWorkspace(user)}>Try again</button><a className="adv-back" href="/">← Back to Ads+</a></div></div>;
  }

  return <div className="adv-layout">
    <aside className="adv-sidebar">
      <a className="adv-brand" href="/"><span className="adv-brand-mark">A<span>+</span></span><strong>Ads<span>+</span></strong></a>
      <small className="adv-side-label">ADVERTISER WORKSPACE</small>
      <div className="adv-company"><span>{(advertiser?.name || 'A').slice(0,1).toUpperCase()}</span><div><strong>{advertiser?.name}</strong><small>{advertiser?.contact_email}</small></div></div>
      <div className="adv-review-note"><ShieldCheck size={17}/><strong>Review-first delivery</strong><p>Campaigns and ads remain inactive until Ads+ approval and budget confirmation.</p></div>
      <a href="/" className="adv-back">← Back to Ads+ account</a>
      <button className="adv-signout" onClick={doSignOut}><LogOut size={15}/> Sign out</button>
    </aside>
    <main className="adv-main">
      <header className="adv-topbar"><div><span className="adv-eyebrow">OVERVIEW</span><h1>Advertiser Studio</h1><p>Create and track sponsored-link campaign requests.</p></div><div className="adv-top-actions"><span>{user.email}</span><button className="adv-icon-button" title="Refresh" onClick={() => loadWorkspace(user)}><RefreshCw size={17}/></button><button className="adv-secondary adv-small" onClick={() => signOut(auth)}>Sign out</button></div></header>
      {notice && <div className="adv-success" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss">×</button></div>}
      {error && <div className="adv-notice" role="alert"><CircleAlert size={17}/>{error}<button onClick={() => setError('')} aria-label="Dismiss">×</button></div>}
      <section className="adv-metrics">
        <article><span>Total campaigns</span><strong>{metrics?.campaigns_total || '0'}</strong><small>All your requests</small></article>
        <article><span>Draft review</span><strong>{metrics?.campaigns_draft || '0'}</strong><small>Waiting for approval</small></article>
        <article><span>Active campaigns</span><strong>{metrics?.campaigns_active || '0'}</strong><small>Approved by Ads+ admin</small></article>
        <article><span>Proposed budget</span><strong>{money(metrics?.budget_total_paise)}</strong><small>Not a payment or charge</small></article>
      </section>
      <section className="adv-panel">
        <div className="adv-panel-head"><div><span className="adv-eyebrow">CAMPAIGNS</span><h2>Your campaign requests</h2><p>Only campaigns belonging to your advertiser profile are shown.</p></div><button className="adv-primary" onClick={() => { setError(''); setCampaignOpen(true); }}> <Plus size={16}/> New campaign</button></div>
        <div className="adv-table-wrap"><table><thead><tr><th>Campaign</th><th>Status</th><th>Budget</th><th>Spent</th><th>Ads</th><th>Schedule</th><th>Action</th></tr></thead><tbody>
          {campaigns.length ? campaigns.map(c => <tr key={c.id}><td><strong>{c.name}</strong><small>{String(c.pricing_model).toUpperCase()} · {money(c.rate_paise) + ' / verified impression'}</small></td><td><span className={'adv-status ' + c.status}>{c.status}</span></td><td>{money(c.budget_paise)}</td><td>{money(c.spent_paise)}</td><td>{c.ads_count || '0'}</td><td>{displayDate(c.starts_at)} – {displayDate(c.ends_at)}</td><td>{['draft','paused'].includes(c.status) ? <button className="adv-table-action" onClick={() => { setError(''); setAdCampaignId(c.id); }}>Add link ad</button> : <span className="adv-muted">Admin managed</span>}</td></tr>) : <tr><td colSpan="7" className="adv-empty">No campaign requests yet. Create your first draft.</td></tr>}
        </tbody></table></div>
      </section>
      <section className="adv-panel">
        <div className="adv-panel-head"><div><span className="adv-eyebrow">CREATIVES</span><h2>Your sponsored links</h2><p>Only sponsored-link ads are supported in this release.</p></div></div>
        <div className="adv-table-wrap"><table><thead><tr><th>Ad</th><th>Campaign</th><th>Status</th><th>Destination</th></tr></thead><tbody>
          {ads.length ? ads.map(ad => <tr key={ad.id}><td><strong>{ad.title}</strong><small>{ad.body}</small></td><td>{ad.campaign_name}</td><td><span className={'adv-status ' + ad.status}>{ad.status}</span></td><td><a href={ad.target_url} target="_blank" rel="noreferrer">Preview <ExternalLink size={12}/></a></td></tr>) : <tr><td colSpan="4" className="adv-empty">Your submitted link ads will appear here.</td></tr>}
        </tbody></table></div>
      </section>
      <p className="adv-footer-note">Ads+ never activates a campaign from this portal. Budget funding, compliance review and launch approval remain with Ads+ administration.</p>
    </main>

    {campaignOpen && <div className="adv-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setCampaignOpen(false); }}><form className="adv-modal" onSubmit={submitCampaign}><div className="adv-modal-head"><div><span className="adv-eyebrow">CAMPAIGN REQUEST</span><h2>New campaign</h2></div><button type="button" onClick={() => setCampaignOpen(false)} aria-label="Close">×</button></div><p>Campaigns are saved as drafts until Ads+ review.</p><label>Campaign name<input name="name" required maxLength="120" placeholder="December product launch"/></label><div className="adv-form-grid"><label>Billing basis<input value="Verified impression" disabled /></label><label>Cost per verified impression (₹)<input name="rate" inputMode="decimal" defaultValue="1.00" required pattern="\d+(\.\d{1,2})?"/></label></div><div className="adv-form-grid"><label>Proposed budget (₹)<input name="budget" inputMode="decimal" defaultValue="100.00" required pattern="\d+(\.\d{1,2})?"/></label><label>Daily cap/device<input name="daily_cap_per_device" type="number" min="1" max="10000" defaultValue="10" required/></label></div><div className="adv-form-grid"><label>Starts at<input name="starts_at" type="datetime-local" defaultValue={dateInput(new Date(Date.now()+5*60000))} required/></label><label>Ends at<input name="ends_at" type="datetime-local" defaultValue={dateInput(new Date(Date.now()+7*86400000))} required/></label></div><div className="adv-modal-actions"><button className="adv-secondary" type="button" onClick={() => setCampaignOpen(false)}>Cancel</button><button className="adv-primary" disabled={busy}>{busy ? 'Submitting…' : 'Submit draft'}</button></div></form></div>}

    {adCampaignId && <div className="adv-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setAdCampaignId(''); }}><form className="adv-modal" onSubmit={submitAd}><div className="adv-modal-head"><div><span className="adv-eyebrow">SPONSORED LINK</span><h2>Add link creative</h2></div><button type="button" onClick={() => setAdCampaignId('')} aria-label="Close">×</button></div><p>Only HTTPS destinations are accepted. Ads are submitted paused.</p><label>Ad title<input name="title" maxLength="80" required/></label><label>Description<textarea name="body" maxLength="200" rows="3" required/></label><div className="adv-form-grid"><label>Link label<input name="cta_text" maxLength="24" defaultValue="Learn more" required/></label><label>Destination URL<input name="target_url" type="url" placeholder="https://example.com" required/></label></div><div className="adv-modal-actions"><button className="adv-secondary" type="button" onClick={() => setAdCampaignId('')}>Cancel</button><button className="adv-primary" disabled={busy}>{busy ? 'Submitting…' : 'Submit link ad'}</button></div></form></div>}
  </div>;
}
