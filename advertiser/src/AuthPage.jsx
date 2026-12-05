import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, LockKeyhole,
  Mail, MessageCircle, Phone, ShieldCheck, Sparkles, UserRound
} from 'lucide-react';
import {
  browserLocalPersistence, createUserWithEmailAndPassword, getRedirectResult,
  isSignInWithEmailLink, sendEmailVerification, sendSignInLinkToEmail,
  setPersistence, signInWithEmailAndPassword, signInWithEmailLink,
  signInWithPopup, signInWithRedirect, signOut, updateProfile
} from 'firebase/auth';
import { auth, googleProvider } from './firebase.js';
import './auth.css';

const EMAIL_KEY = 'adsplus.advertiser.emailForSignIn';
const NAME_KEY = 'adsplus.advertiser.pendingBusinessName';

function messageFor(error) {
  const code = error?.code || '';
  if (code === 'auth/unauthorized-domain') return 'This website is not yet authorised in Firebase Authentication. Add advertiser.adsplusprof.me to the authorised domains.';
  if (code === 'auth/operation-not-allowed') return 'This sign-in method is not enabled yet in Firebase Authentication settings.';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') return 'Email or password is incorrect.';
  if (code === 'auth/email-already-in-use') return 'This email already has an account. Switch to Sign in.';
  if (code === 'auth/weak-password') return 'Use a password with at least 6 characters.';
  if (code === 'auth/invalid-email') return 'Enter a valid email address.';
  if (code === 'auth/too-many-requests') return 'Too many attempts. Try again later.';
  if (code === 'auth/expired-action-code' || code === 'auth/invalid-action-code') return 'This email link has expired or was already used. Request a new one.';
  return error?.message || 'Sign-in could not be completed. Please try again.';
}

export default function AuthPage() {
  const [mode, setMode] = useState('signin');
  const [method, setMethod] = useState('password');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [linkNeedsEmail, setLinkNeedsEmail] = useState(false);

  const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const passwordLooksValid = password.length >= 6;
  const nameLooksValid = name.trim().length >= 2;
  const confirmLooksValid = password === confirmPassword && confirmPassword.length > 0;
  const checks = [
    emailLooksValid,
    passwordLooksValid,
    password.length >= 10,
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
    mode !== 'signup' || nameLooksValid,
    mode !== 'signup' || method !== 'password' || confirmLooksValid
  ];
  const dialScore = checks.filter(Boolean).length;
  const dialAngle = -135 + (dialScore / checks.length) * 270;

  const clearMessages = () => { setError(''); setStatus(''); };
  const rememberSignupName = () => {
    try {
      if (mode === 'signup' && name.trim()) localStorage.setItem(NAME_KEY, name.trim());
    } catch { /* Browser storage may be disabled. */ }
  };

  useEffect(() => {
    let active = true;
    const completePendingLink = async () => {
      try {
        await setPersistence(auth, browserLocalPersistence);
        if (isSignInWithEmailLink(auth, window.location.href)) {
          let savedEmail = '';
          try { savedEmail = localStorage.getItem(EMAIL_KEY) || ''; } catch { /* Ask for email below. */ }
          if (savedEmail) {
            await signInWithEmailLink(auth, savedEmail, window.location.href);
            try { localStorage.removeItem(EMAIL_KEY); } catch { /* Ignore. */ }
            window.history.replaceState({}, document.title, window.location.pathname);
          } else if (active) {
            setLinkNeedsEmail(true);
            setMethod('link');
            setStatus('Confirm the email address where you received this sign-in link.');
          }
        } else {
          await getRedirectResult(auth);
        }
      } catch (err) {
        if (active) setError(messageFor(err));
      }
    };
    completePendingLink();
    return () => { active = false; };
  }, []);

  const completeEmailLink = async (event) => {
    event.preventDefault();
    clearMessages();
    const cleanEmail = email.trim().toLowerCase();
    if (!emailLooksValid) {
      setError('Enter the same email address where the sign-in link was sent.');
      return;
    }
    setBusy(true);
    try {
      await signInWithEmailLink(auth, cleanEmail, window.location.href);
      try { localStorage.removeItem(EMAIL_KEY); } catch { /* Ignore. */ }
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch (err) {
      setError(messageFor(err));
    } finally {
      setBusy(false);
    }
  };

  const sendEmailLink = async () => {
    clearMessages();
    if (!emailLooksValid) {
      setError('Enter a valid email address first.');
      return;
    }
    if (mode === 'signup' && !nameLooksValid) {
      setError('Enter your business or workspace name.');
      return;
    }
    setBusy(true);
    try {
      rememberSignupName();
      const settings = { url: window.location.origin + '/', handleCodeInApp: true };
      await sendSignInLinkToEmail(auth, email.trim().toLowerCase(), settings);
      try { localStorage.setItem(EMAIL_KEY, email.trim().toLowerCase()); } catch { /* Cross-device completion will ask for email. */ }
      setStatus('One-time sign-in link sent. Open the email on this device to continue.');
    } catch (err) {
      setError(messageFor(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (linkNeedsEmail) return completeEmailLink(event);
    if (method === 'link') return sendEmailLink();
    clearMessages();
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (mode === 'signup') {
      if (!nameLooksValid) { setError('Enter your business or workspace name.'); return; }
      if (password.length < 6) { setError('Password must contain at least 6 characters.'); return; }
      if (!confirmLooksValid) { setError('Your passwords do not match.'); return; }
    }
    setBusy(true);
    try {
      if (mode === 'signup') {
        const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(credential.user, { displayName: name.trim() });
        rememberSignupName();
        await sendEmailVerification(credential.user, {
          url: window.location.origin + '/',
          handleCodeInApp: false
        });
        await signOut(auth);
        setMode('signin');
        setPassword('');
        setConfirmPassword('');
        setStatus('Verification email sent. Verify your email, then sign in to Ads+ Studio.');
      } else {
        const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
        if (!credential.user.emailVerified) {
          await sendEmailVerification(credential.user, {
            url: window.location.origin + '/',
            handleCodeInApp: false
          });
          await signOut(auth);
          setStatus('Please verify your email first. We sent a fresh verification email.');
        }
      }
    } catch (err) {
      setError(messageFor(err));
    } finally {
      setBusy(false);
    }
  };

  const googleSignIn = async () => {
    clearMessages();
    setBusy(true);
    try {
      try {
        await signInWithPopup(auth, googleProvider);
      } catch (err) {
        if (err?.code === 'auth/popup-blocked') {
          await signInWithRedirect(auth, googleProvider);
          return;
        }
        throw err;
      }
    } catch (err) {
      setError(messageFor(err));
    } finally {
      setBusy(false);
    }
  };

  const onPointerMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
    const y = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
    event.currentTarget.style.setProperty('--gx', (50 + x * 24) + '%');
    event.currentTarget.style.setProperty('--gy', (34 + y * 25) + '%');
    event.currentTarget.style.setProperty('--slab-x', (x * 8).toFixed(1) + 'px');
    event.currentTarget.style.setProperty('--slab-y', (y * 9).toFixed(1) + 'px');
  };
  const onPointerLeave = (event) => {
    event.currentTarget.style.setProperty('--gx', '50%');
    event.currentTarget.style.setProperty('--gy', '34%');
    event.currentTarget.style.setProperty('--slab-x', '0px');
    event.currentTarget.style.setProperty('--slab-y', '0px');
  };

  const activeTitle = linkNeedsEmail ? 'Confirm your email' : mode === 'signup' ? 'Create your workspace.' : 'Welcome back.';
  const activeSubtitle = linkNeedsEmail
    ? 'Use the same email address that received your sign-in link.'
    : mode === 'signup' ? 'Set up your advertiser account in a few steps.' : 'Sign in to manage your Ads+ campaigns.';

  return <main className="auth-scene" onPointerMove={onPointerMove} onPointerLeave={onPointerLeave}>
    <section className="auth-slab" data-mode={mode}>
      <div className="auth-slab-top">
        <div className="auth-wordmark"><span className="auth-pip"/><span>ADS+ STUDIO</span></div>
        <div className="auth-security-tag"><ShieldCheck size={12}/> SECURE ACCESS</div>
      </div>

      <div className="auth-groove-wrap">
        <div className="auth-groove" role="group" aria-label="Choose sign in or sign up">
          <span className="auth-groove-thumb" data-mode={mode}/>
          <button type="button" data-mode="signin" aria-pressed={mode==='signin'} onClick={()=>{setMode('signin');setMethod('password');setLinkNeedsEmail(false);clearMessages();}}>Sign In</button>
          <button type="button" data-mode="signup" aria-pressed={mode==='signup'} onClick={()=>{setMode('signup');setMethod('password');setLinkNeedsEmail(false);clearMessages();}}>Sign Up</button>
        </div>
      </div>

      <div className="auth-dial-wrap" aria-label={'Form checks: ' + dialScore + ' of 8'}>
        <div className="auth-dial" style={{'--dial-angle': dialAngle + 'deg'}}>
          <div className="auth-detents">{checks.map((ok,index)=><span key={index} className={'auth-detent '+(ok?'is-on':'')} style={{'--i':index}}/>)}</div>
          <div className="auth-dial-cap"><LockKeyhole size={16}/></div>
        </div>
        <span className="auth-dial-caption">{dialScore}/8 CHECKS</span>
      </div>

      <div className="auth-heading">
        <span className="auth-eyebrow">ADVERTISER WORKSPACE</span>
        <h1>{activeTitle}</h1>
        <p>{activeSubtitle}</p>
      </div>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {mode==='signup' && !linkNeedsEmail && <div className="auth-field auth-signup-only">
          <label htmlFor="auth-business-name">Business / workspace name</label>
          <div className="auth-well"><UserRound size={16}/><input id="auth-business-name" value={name} onChange={e=>setName(e.target.value)} placeholder="Your business name" autoComplete="organization" disabled={busy}/></div>
        </div>}

        <div className="auth-field">
          <label htmlFor="auth-email">Email address</label>
          <div className="auth-well"><Mail size={16}/><input id="auth-email" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com" autoComplete="email" required disabled={busy}/></div>
        </div>

        {!linkNeedsEmail && method==='password' && <>
          <div className="auth-field">
            <label htmlFor="auth-password">Password</label>
            <div className="auth-well"><KeyRound size={16}/><input id="auth-password" type={showPassword?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters" autoComplete={mode==='signup'?'new-password':'current-password'} required disabled={busy}/><button type="button" className="auth-eye" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?'Hide password':'Show password'}>{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></div>
          </div>
          {mode==='signup' && <div className="auth-field auth-signup-only">
            <label htmlFor="auth-confirm">Confirm password</label>
            <div className="auth-well"><LockKeyhole size={16}/><input id="auth-confirm" type={showPassword?'text':'password'} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Re-enter password" autoComplete="new-password" required disabled={busy}/></div>
          </div>}
        </>}

        {error && <p className="auth-message is-error" role="alert">{error}</p>}
        {status && <p className="auth-message is-status" role="status"><CheckCircle2 size={14}/>{status}</p>}

        <button className="auth-submit" type="submit" disabled={busy}>
          {busy ? <span className="auth-spinner"/> : <>{linkNeedsEmail?'Continue securely':method==='link'?'Send one-time email link':mode==='signup'?'Create account':'Sign In'} <ArrowRight size={16}/></>}
        </button>
      </form>

      {!linkNeedsEmail && <div className="auth-alternatives">
        <div className="auth-divider"><span>OR CONTINUE WITH</span></div>
        <button type="button" className="auth-google" onClick={googleSignIn} disabled={busy}>
          <svg className="auth-google-mark" viewBox="0 0 48 48" role="img" aria-label="Google">
            <path fill="#4285F4" d="M43.611 20.083H42V20H24v8h11.303c-.529 1.495-1.39 2.837-2.496 3.946l6.55 5.078C41.054 37.39 44 31.1 44 24c0-1.341-.138-2.65-.389-3.917z"/>
            <path fill="#34A853" d="M24 44c5.49 0 10.103-1.81 13.47-4.893l-6.55-5.078c-1.812 1.218-4.126 1.971-6.92 1.971-5.314 0-9.821-3.587-11.43-8.416l-6.72 5.18C9.2 39.62 16.004 44 24 44z"/>
            <path fill="#FBBC05" d="M12.57 27.584A12.04 12.04 0 0 1 12 24c0-1.246.2-2.444.57-3.584l-6.72-5.18A19.9 19.9 0 0 0 4 24c0 3.19.75 6.2 2.08 8.896l6.49-5.312z"/>
            <path fill="#EA4335" d="M24 12c3 0 5.72 1.03 7.86 3.05l5.85-5.85C34.15 5.58 29.51 4 24 4 16.004 4 9.2 8.38 5.85 15.104l6.72 5.312C14.18 15.587 18.686 12 24 12z"/>
          </svg> Continue with Google
        </button>
        <button type="button" className="auth-email-link" onClick={()=>{setMethod(method==='link'?'password':'link');clearMessages();}}>
          <Mail size={15}/>{method==='link'?'Use email and password':'Use a one-time email link instead'}
        </button>
        <button type="button" className="auth-phone-disabled" disabled title="Phone SMS OTP requires a Firebase billing account and is billed per SMS">
          <Phone size={15}/> Phone OTP <span>Unavailable on free plan</span>
        </button>
      </div>}

      <div className="auth-footnote auth-copyright"><span>© 2026 Ads+. All rights reserved.</span></div>
      <div className="auth-brand-footer"><Sparkles size={13}/> ADS+ · BUILT FOR ADVERTISERS</div>
    </section>
  </main>;
}
