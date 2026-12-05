import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { authClient } from './auth-client.js';

const API_BASE = import.meta.env.VITE_ADSPLUS_API_URL || 'https://adsplus-api-staging.onrender.com';

export default function PhoneOtpLogin({ disabled }) {
  const [phone, setPhone] = useState('+91');
  const [otp, setOtp] = useState('');
  const [requestId, setRequestId] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    let active = true;
    let script;
    (async () => {
      try {
        const response = await fetch(API_BASE + '/v1/auth/phone-config', { credentials: 'include', cache: 'no-store' });
        const config = await response.json().catch(() => null);
        if (!response.ok || !config?.widgetId || !config?.tokenAuth) throw new Error('Phone login is temporarily unavailable.');
        const init = () => {
          if (typeof window.initSendOTP !== 'function') throw new Error('OTP service could not be initialized.');
          window.initSendOTP({ widgetId: config.widgetId, tokenAuth: config.tokenAuth, identifier: '', exposeMethods: true,
            captchaRenderId: 'adsplus-msg91-captcha' });
          if (active) setReady(true);
        };
        if (typeof window.initSendOTP === 'function') init();
        else {
          script = document.createElement('script');
          script.src = 'https://verify.msg91.com/otp-provider.js';
          script.async = true;
          script.onload = init;
          script.onerror = () => {
            script.src = 'https://verify.phone91.com/otp-provider.js';
            script.onerror = () => { if (active) setError('OTP service could not be loaded.'); };
          };
          document.head.appendChild(script);
        }
      } catch (e) { if (active) setError(e?.message || 'Phone login is temporarily unavailable.'); }
    })();
    return () => { active = false; if (script?.parentNode) script.parentNode.removeChild(script); };
  }, []);

  const cleanPhone = phone.trim().replace(/[\s().-]/g, '');
  const validPhone = /^\+[1-9]\d{7,14}$/.test(cleanPhone);
  const send = () => {
    setError(''); setStatus('');
    if (!validPhone) { setError('Enter a valid international phone number, including country code.'); return; }
    if (typeof window.sendOtp !== 'function') { setError('OTP service is still loading.'); return; }
    setBusy(true);
    window.sendOtp(cleanPhone.slice(1), data => {
      setBusy(false);
      if (data?.type !== 'success' || !data?.message) { setError('Could not send OTP. Try again.'); return; }
      setRequestId(data.message); setStatus('OTP sent. Check your phone.');
    }, () => { setBusy(false); setError('Could not send OTP. Try again later.'); });
  };
  const verify = () => {
    setError(''); setStatus('');
    if (!requestId || !/^\d{6}$/.test(otp)) { setError('Enter the 6-digit OTP.'); return; }
    if (typeof window.verifyOtp !== 'function') { setError('OTP service is not ready.'); return; }
    setBusy(true);
    window.verifyOtp(otp, async data => {
      try {
        const token = data?.message || data?.token || data?.accessToken;
        if (typeof token !== 'string' || token.length < 20) throw new Error('OTP verification failed.');
        const result = await authClient.phoneNumber.verify({ phoneNumber: cleanPhone, code: token });
        if (result?.error) throw new Error('Phone verification failed. Please try again.');
        const session = await authClient.getSession();
        if (session?.error || !session?.data?.user) throw new Error('Could not create a secure Ads+ session.');
        window.dispatchEvent(new Event('adsplus-auth-changed'));
      } catch (e) { setError(e?.message || 'Phone verification failed.'); }
      finally { setBusy(false); }
    }, () => { setBusy(false); setError('OTP is incorrect or expired. Request a new code.'); }, requestId);
  };
  const resend = () => {
    setError(''); setStatus('');
    if (!requestId || typeof window.retryOtp !== 'function') return;
    setBusy(true);
    window.retryOtp(null, data => {
      setBusy(false);
      if (data?.type === 'success') setStatus('A new OTP has been sent.');
      else setError('Could not resend OTP.');
    }, () => { setBusy(false); setError('Could not resend OTP yet.'); }, requestId);
  };

  return <div className="auth-form phone-otp-form">\n    <div id="adsplus-msg91-captcha" aria-label="Security verification" />
    <div className="auth-field"><label htmlFor="auth-phone-number">Mobile number</label><div className="auth-well"><input id="auth-phone-number" type="tel" value={phone} onChange={e=>setPhone(e.target.value)} autoComplete="tel" placeholder="+919876543210" disabled={busy || disabled}/></div></div>
    {requestId && <div className="auth-field"><label htmlFor="auth-phone-otp">6-digit OTP</label><div className="auth-well"><input id="auth-phone-otp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,6))} disabled={busy || disabled}/></div></div>}
    {error && <p className="auth-message is-error" role="alert">{error}</p>}
    {status && <p className="auth-message is-status" role="status">{status}</p>}
    {!requestId
      ? <button className="auth-submit" type="button" onClick={send} disabled={!ready || busy || disabled}>{busy?'Sending…':'Send OTP'} <ArrowRight size={16}/></button>
      : <><button className="auth-submit" type="button" onClick={verify} disabled={busy || disabled}>{busy?'Verifying…':'Verify & sign in'} <ArrowRight size={16}/></button><button type="button" className="auth-email-link" onClick={resend} disabled={busy || disabled}>Resend OTP</button></>}
    <p className="auth-footnote">MSG91 verifies the OTP; Ads+ independently verifies the returned token before issuing a secure session.</p>
  </div>;
}
