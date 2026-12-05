import React, { useEffect, useState } from 'react';
import { authClient } from './auth-client.js';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://adsplus-api-staging.onrender.com';

export default function PhoneOtpLogin({ onAuthenticated, loading }) {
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
          window.initSendOTP({
            widgetId: config.widgetId,
            tokenAuth: config.tokenAuth,
            identifier: '',
            exposeMethods: true,
            captchaRenderId: 'adsplus-msg91-captcha'
          });
          if (active) setReady(true);
        };
        if (typeof window.initSendOTP === 'function') {
          init();
        } else {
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
      } catch (e) {
        if (active) setError(e?.message || 'Phone login is temporarily unavailable.');
      }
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
      setRequestId(data.message);
      setStatus('OTP sent. Check your phone.');
    }, () => { setBusy(false); setError('Could not send OTP. Try again later.'); });
  };

  const verify = () => {
    setError(''); setStatus('');
    if (!requestId || !/^\d{6}$/.test(otp)) { setError('Enter the 6-digit OTP.'); return; }
    if (typeof window.verifyOtp !== 'function') { setError('OTP service is not ready.'); return; }
    setBusy(true);
    window.verifyOtp(otp, async data => {
      try {
        const accessToken = data?.message || data?.token || data?.accessToken;
        if (typeof accessToken !== 'string' || accessToken.length < 20) throw new Error('OTP verification failed.');
        const result = await authClient.phoneNumber.verify({ phoneNumber: cleanPhone, code: accessToken });
        if (result?.error) throw new Error('Phone verification failed. Please try again.');
        const session = await authClient.getSession();
        if (session?.error || !session?.data?.user) throw new Error('Could not create a secure Ads+ session.');
        onAuthenticated(session.data.user);
      } catch (e) {
        setError(e?.message || 'Phone verification failed.');
      } finally { setBusy(false); }
    }, () => {
      setBusy(false);
      setError('OTP is incorrect or expired. Request a new code.');
    }, requestId);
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

  return <section className="auth-email-form phone-otp-form">\n    <div id="adsplus-msg91-captcha" aria-label="Security verification" />
    <label>Mobile number<input type="tel" value={phone} onChange={e => setPhone(e.target.value)} autoComplete="tel" placeholder="+919876543210" disabled={busy || loading} /></label>
    {requestId && <label>6-digit OTP<input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} disabled={busy || loading} /></label>}
    {error && <p className="auth-error" role="alert">{error}</p>}
    {status && <p className="auth-status" role="status">{status}</p>}
    {!requestId
      ? <button className="google-signin-button auth-submit" type="button" onClick={send} disabled={!ready || busy || loading}>{busy ? 'Sending…' : 'Send OTP'}</button>
      : <><button className="google-signin-button auth-submit" type="button" onClick={verify} disabled={busy || loading}>{busy ? 'Verifying…' : 'Verify & sign in'}</button><button className="auth-mode-toggle" type="button" onClick={resend} disabled={busy || loading}>Resend OTP</button></>}
    <small>OTP verification is completed by MSG91 and re-verified by Ads+ before a session is issued.</small>
  </section>;
}
