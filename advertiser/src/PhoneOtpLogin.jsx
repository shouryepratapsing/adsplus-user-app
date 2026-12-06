import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { authClient } from './auth-client.js';

function errorMessage(error) {
  const code = error?.code || error?.status;
  if (code === 'TOO_MANY_REQUESTS' || code === 429) return 'Too many attempts. Try again after the OTP window expires.';
  if (code === 'PHONE_NUMBER_VERIFICATION_FAILED' || code === 400 || code === 401) return 'That OTP is incorrect or expired. Check the same code and try again.';
  return 'Phone sign-in could not be completed. Check the number and try again.';
}

export default function PhoneOtpLogin({ disabled }) {
  const [phone, setPhone] = useState('+91');
  const [otp, setOtp] = useState('');
  const [challengeStarted, setChallengeStarted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const cleanPhone = phone.trim().replace(/[\s().-]/g, '');
  const validPhone = /^\+91[6-9]\d{9}$/.test(cleanPhone);

  const requestOtp = async () => {
    setError('');
    setStatus('');
    if (!validPhone) {
      setError('Enter a valid 10-digit Indian mobile number with +91.');
      return;
    }
    setBusy(true);
    try {
      const result = await authClient.phoneNumber.sendOtp({ phoneNumber: cleanPhone });
      if (result?.error) throw result.error;
      setChallengeStarted(true);
      setStatus('OTP sent. The same OTP stays valid for 7 minutes; resend will reuse that code.');
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setError('');
    setStatus('');
    if (!challengeStarted || !/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit OTP sent to your mobile.');
      return;
    }
    setBusy(true);
    try {
      const result = await authClient.phoneNumber.verify({ phoneNumber: cleanPhone, code: otp });
      if (result?.error) throw result.error;
      const session = await authClient.getSession();
      if (session?.error || !session?.data?.user) throw new Error('session_unavailable');
      window.dispatchEvent(new Event('adsplus-auth-changed'));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  return <div className="auth-form phone-otp-form">
    <div className="auth-field">
      <label htmlFor="auth-phone-number">Mobile number</label>
      <div className="auth-well">
        <input id="auth-phone-number" type="tel" value={phone} onChange={e => setPhone(e.target.value)} autoComplete="tel" placeholder="+919876543210" disabled={busy || disabled || challengeStarted} />
      </div>
    </div>
    {challengeStarted && <div className="auth-field">
      <label htmlFor="auth-phone-otp">6-digit OTP</label>
      <div className="auth-well">
        <input id="auth-phone-otp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} disabled={busy || disabled} />
      </div>
    </div>}
    {error && <p className="auth-message is-error" role="alert">{error}</p>}
    {status && <p className="auth-message is-status" role="status">{status}</p>}
    {!challengeStarted
      ? <button className="auth-submit" type="button" onClick={requestOtp} disabled={busy || disabled || !validPhone}>{busy ? 'Sending…' : 'Send OTP'} <ArrowRight size={16}/></button>
      : <>
          <button className="auth-submit" type="button" onClick={verify} disabled={busy || disabled || otp.length !== 6}>{busy ? 'Verifying…' : 'Verify & sign in'} <ArrowRight size={16}/></button>
          <button type="button" className="auth-email-link" onClick={requestOtp} disabled={busy || disabled}>Resend same OTP</button>
        </>}
    <p className="auth-footnote">Ads+ keeps one active OTP per mobile number for 7 minutes. Repeated resend taps never create a second code.</p>
  </div>;
}
