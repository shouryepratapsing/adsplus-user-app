import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { authClient } from './auth-client.js';
import PhoneOtpLogin from './PhoneOtpLogin.jsx';
import './auth.css';

function messageFor(error) {
  const code = error?.code || error?.status;
  if (code === 'INVALID_EMAIL_OR_PASSWORD' || code === 401) return 'Email or password is incorrect.';
  if (code === 'EMAIL_NOT_VERIFIED' || code === 403) return 'Verify your email address before signing in. Check your inbox for the verification link.';
  if (code === 'TOO_MANY_REQUESTS' || code === 429) return 'Too many attempts. Try again later.';
  if (code === 'PASSWORD_COMPROMISED') return 'Choose a password that has not appeared in known data breaches.';
  // Never surface raw provider errors: they can disclose account state or internal details.
  return 'Sign-in could not be completed. Check your details and try again.';
}

export default function AuthPage() {
  const [resetToken,setResetToken]=useState(()=>new URLSearchParams(window.location.search).get('token')||'');
  const [mode,setMode]=useState(()=>new URLSearchParams(window.location.search).get('token')?'reset':'signin');
  const [name,setName]=useState('');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [confirmPassword,setConfirmPassword]=useState('');
  const [showPassword,setShowPassword]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [status,setStatus]=useState('');
  const [method,setMethod]=useState('email');

  const checks=useMemo(()=>[
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()),
    password.length>=6,
    password.length>=10,
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
    mode!=='signup'||name.trim().length>=2,
    mode!=='signup'||password===confirmPassword
  ],[email,password,confirmPassword,name,mode]);
  const dialScore=checks.filter(Boolean).length;
  const clearMessages=()=>{setError('');setStatus('');};

  const handleSubmit=async event=>{
    event.preventDefault();clearMessages();
    const cleanEmail=email.trim().toLowerCase();
    if(mode!=='reset'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)){setError('Enter a valid email address.');return;}
    if(mode==='reset'){
      if(!resetToken){setError('This password-reset link is invalid or expired. Request a new link.');return;}
      if(password.length<10){setError('Use a password with at least 10 characters.');return;}
      if(password!==confirmPassword){setError('Your passwords do not match.');return;}
    }
    if(mode==='signup'){
      if(name.trim().length<2){setError('Enter your business or workspace name.');return;}
      if(password.length<10){setError('Use a password with at least 10 characters.');return;}
      if(password!==confirmPassword){setError('Your passwords do not match.');return;}
    }
    setBusy(true);
    try{
      if(mode==='reset'){
        const result=await authClient.resetPassword({newPassword:password,token:resetToken});
        if(result?.error)throw result.error;
        setMode('signin');setResetToken('');setPassword('');setConfirmPassword('');
        window.history.replaceState({},document.title,window.location.pathname);
        setStatus('Your password has been reset. Sign in with your new password.');
      }else if(mode==='signup'){
        try{localStorage.setItem('adsplus.advertiser.pendingBusinessName',name.trim());}catch{}
        const result=await authClient.signUp.email({name:name.trim(),email:cleanEmail,password});
        if(result?.error)throw result.error;
        setMode('signin');setPassword('');setConfirmPassword('');
        setStatus('Verification email sent. Verify your email, then sign in to Ads+ Studio.');
      }else{
        const result=await authClient.signIn.email({email:cleanEmail,password});
        if(result?.error)throw result.error;
        window.dispatchEvent(new Event('adsplus-auth-changed'));
      }
    }catch(err){setError(messageFor(err));}
    finally{setBusy(false);}
  };

  const googleSignIn=async()=>{
    clearMessages();setBusy(true);
    try{
      if(mode==='signup'&&name.trim())try{localStorage.setItem('adsplus.advertiser.pendingBusinessName',name.trim());}catch{}
      const result=await authClient.signIn.social({provider:'google',callbackURL:window.location.origin+'/'});
      if(result?.error)throw result.error;
    }catch(err){setError(messageFor(err));setBusy(false);}
  };

  const forgotPassword=async()=>{
    clearMessages();
    const cleanEmail=email.trim().toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)){setError('Enter your email address first.');return;}
    setBusy(true);
    try{
      const result=await authClient.requestPasswordReset({email:cleanEmail,redirectTo:window.location.origin+'/'});
      if(result?.error)throw result.error;
      setStatus('If an account exists for this email, a password-reset link has been sent.');
    }catch(err){setError(messageFor(err));}
    finally{setBusy(false);}
  };

  const onPointerMove=event=>{
    const rect=event.currentTarget.getBoundingClientRect();
    const x=Math.max(-1,Math.min(1,((event.clientX-rect.left)/rect.width)*2-1));
    const y=Math.max(-1,Math.min(1,((event.clientY-rect.top)/rect.height)*2-1));
    event.currentTarget.style.setProperty('--gx',(50+x*24)+'%');
    event.currentTarget.style.setProperty('--gy',(34+y*25)+'%');
    event.currentTarget.style.setProperty('--slab-x',(x*8).toFixed(1)+'px');
    event.currentTarget.style.setProperty('--slab-y',(y*9).toFixed(1)+'px');
  };
  const onPointerLeave=event=>{
    event.currentTarget.style.setProperty('--gx','50%');
    event.currentTarget.style.setProperty('--gy','34%');
    event.currentTarget.style.setProperty('--slab-x','0px');
    event.currentTarget.style.setProperty('--slab-y','0px');
  };

  return <main className="auth-scene" onPointerMove={onPointerMove} onPointerLeave={onPointerLeave}>
    <section className="auth-slab" data-mode={mode}>
      <div className="auth-slab-top"><div className="auth-wordmark"><span className="auth-pip"/><span>ADS+ STUDIO</span></div><div className="auth-security-tag"><ShieldCheck size={12}/> SECURE ACCESS</div></div>
      {mode!=='reset'&&<div className="auth-groove-wrap"><div className="auth-groove" role="group" aria-label="Choose sign in or sign up"><span className="auth-groove-thumb" data-mode={mode}/><button type="button" data-mode="signin" aria-pressed={mode==='signin'} onClick={()=>{setMode('signin');setMethod('email');clearMessages();}}>Sign In</button><button type="button" data-mode="signup" aria-pressed={mode==='signup'} onClick={()=>{setMode('signup');setMethod('email');clearMessages();}}>Sign Up</button></div></div>}
      <div className="auth-dial-wrap" aria-label={'Form checks: '+dialScore+' of '+checks.length}><div className="auth-dial" style={{'--dial-angle':(-135+(dialScore/checks.length)*270)+'deg'}}><div className="auth-detents">{checks.map((ok,index)=><span key={index} className={'auth-detent '+(ok?'is-on':'')} style={{'--i':index}}/>)}</div><div className="auth-dial-cap"><LockKeyhole size={16}/></div></div><span className="auth-dial-caption">{dialScore}/{checks.length} CHECKS</span></div>
      <div className="auth-heading"><span className="auth-eyebrow">ADVERTISER WORKSPACE</span><h1>{mode==='reset'?'Set a new password.':mode==='signup'?'Create your workspace.':'Welcome back.'}</h1><p>{mode==='reset'?'Choose a new password for your Ads+ Studio account.':mode==='signup'?'Set up your advertiser account in a few steps.':'Sign in to manage your Ads+ campaigns.'}</p></div>
      {mode==='signin'&&<div className="auth-method-toggle"><button type="button" aria-pressed={method==='email'} onClick={()=>{setMethod('email');clearMessages();}}>Email</button><button type="button" aria-pressed={method==='phone'} onClick={()=>{setMethod('phone');clearMessages();}}>Mobile OTP</button></div>}
      {mode==='signin'&&method==='phone' ? <PhoneOtpLogin disabled={busy}/> : <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {mode==='signup'&&<div className="auth-field"><label htmlFor="auth-business-name">Business / workspace name</label><div className="auth-well"><UserRound size={16}/><input id="auth-business-name" value={name} onChange={e=>setName(e.target.value)} placeholder="Your business name" autoComplete="organization" disabled={busy}/></div></div>}
        {mode!=='reset'&&<div className="auth-field"><label htmlFor="auth-email">Email address</label><div className="auth-well"><Mail size={16}/><input id="auth-email" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com" autoComplete="email" required disabled={busy}/></div></div>}
        <div className="auth-field"><label htmlFor="auth-password">{mode==='reset'?'New password':'Password'}</label><div className="auth-well"><KeyRound size={16}/><input id="auth-password" type={showPassword?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 10 characters" autoComplete={mode==='signin'?'current-password':'new-password'} required disabled={busy}/><button type="button" className="auth-eye" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?'Hide password':'Show password'}>{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></div>
        {(mode==='signup'||mode==='reset')&&<div className="auth-field"><label htmlFor="auth-confirm">Confirm password</label><div className="auth-well"><LockKeyhole size={16}/><input id="auth-confirm" type={showPassword?'text':'password'} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Re-enter password" autoComplete="new-password" required disabled={busy}/></div></div>}
        {error&&<p className="auth-message is-error" role="alert">{error}</p>}{status&&<p className="auth-message is-status" role="status"><CheckCircle2 size={14}/>{status}</p>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy?<span className="auth-spinner"/>:<>{mode==='reset'?'Reset password':mode==='signup'?'Create account':'Sign In'} <ArrowRight size={16}/></>}</button>
      </form>}
      {mode==='signin'&&<button type="button" className="auth-email-link" onClick={forgotPassword} disabled={busy}>Forgot password?</button>}
      {mode!=='reset'&&<div className="auth-alternatives"><div className="auth-divider"><span>OR CONTINUE WITH</span></div><button type="button" className="auth-google" onClick={googleSignIn} disabled={busy}><svg className="auth-google-mark" viewBox="0 0 48 48" role="img" aria-label="Google"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11c-.5 2.5-2 4.6-4.2 6l6.4 5C41 35.7 43.6 30.6 43.6 24.5z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.4-5c-1.8 1.2-4.1 2-7.1 2-5.4 0-10-3.6-11.6-8.5l-6.6 5.1C9.2 39.4 16 44 24 44z"/><path fill="#FBBC05" d="M12.4 27.7a12 12 0 0 1 0-7.4l-6.6-5.1a20 20 0 0 0 0 17.6l6.6-5.1z"/><path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.9 29.5 4 24 4 16 4 9.2 8.6 5.8 15.2l6.6 5.1C14 15.6 18.6 12 24 12z"/></svg>Continue with Google</button></div>}
      <div className="auth-footnote auth-copyright">© 2026 Ads+. All rights reserved.</div>
    </section>
  </main>;
}
