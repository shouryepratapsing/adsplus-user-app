import React, { useState } from 'react';
import { authClient } from './auth-client.js';

function errorMessage(error) {
  const code = error?.code || error?.status;
  if (code === 'TOO_MANY_REQUESTS' || code === 429) return 'Too many attempts. Try again after the OTP window expires.';
  if (code === 'PHONE_NUMBER_VERIFICATION_FAILED' || code === 400 || code === 401) return 'That OTP is incorrect or expired. Check the same code and try again.';
  return 'Phone sign-in could not be completed. Check the number and try again.';
}

export default function PhoneOtpLogin({ onAuthenticated, loading }) {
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
      onAuthenticated(session.data.user);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  return <section className="auth-email-form phone-otp-form">
    <label>Mobile number<input type="tel" value={phone} onChange={e => setPhone(e.target.value)} autoComplete="tel" placeholder="+919876543210" disabled={busy || loading || challengeStarted} /></label>
    {challengeStarted && <label>6-digit OTP<input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} disabled={busy || loading} /></label>}
    {error && <p className="auth-error" role="alert">{error}</p>}
    {status && <p className="auth-status" role="status">{status}</p>}
    {!challengeStarted
      ? <button className="google-signin-button auth-submit" type="button" onClick={requestOtp} disabled={busy || loading || !validPhone}>{busy ? 'Sending…' : 'Send OTP'}</button>
      : <>
          <button className="google-signin-button auth-submit" type="button" onClick={verify} disabled={busy || loading || otp.length !== 6}>{busy ? 'Verifying…' : 'Verify & sign in'}</button>
          <button className="auth-mode-toggle" type="button" onClick={requestOtp} disabled={busy || loading}>Resend same OTP</button>
        </>}
    <small>Ads+ keeps one active OTP per mobile number for 7 minutes. Repeated resend taps never create a second code.</small>
  </section>;
}
