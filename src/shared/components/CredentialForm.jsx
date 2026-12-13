import { useState } from 'react';
import { languages } from '../../content';
import { apiRequest } from '../api';
import { validPassword } from '../password';

function PasswordField({ copy, name, label, value, onChange, disabled }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-field">
      <label>
        <span>{label}</span>
        <input name={name} type={visible ? 'text' : 'password'} required disabled={disabled}
          autoComplete={name === 'newPassword' ? 'new-password' : 'current-password'}
          value={value} onChange={(event) => onChange(event.target.value)} />
      </label>
      <button className="auth-link" type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}>
        {visible ? copy.hide : copy.show}
      </button>
    </div>
  );
}

export function CredentialForm({ lang, mode, email, onEmail, onSuccess, loading }) {
  const copy = languages[lang].login;
  const [password, setPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const disabled = loading || !!busy;
  const needsCode = !['login', 'change'].includes(mode);
  const newPassword = !['login', 'code'].includes(mode);
  const invalid = newPassword && !validPassword(password);

  async function request(action) {
    setBusy(action);
    setError('');
    try {
      const sending = action === 'send';
      const path = mode === 'code' ? '/auth/email-code/verify' : '/auth/password/' + mode;
      const body = sending ? { email, purpose: mode === 'code' ? 'login' : mode } : { email };
      if (!sending) {
        if (needsCode) body.code = code;
        if (mode !== 'code') body.password = password;
        if (mode === 'change') body.currentPassword = currentPassword;
      }
      const data = await apiRequest(sending ? '/auth/email-code/start' : path, {
        method: 'POST', body: JSON.stringify(body), csrf: !sending && ['set', 'change'].includes(mode),
      });
      if (sending) {
        setCode('');
        setSent(true);
      } else {
        onSuccess(data.user);
      }
    } catch (err) {
      setError(copy.errors[err.code] || copy.errorFallback);
    } finally {
      setBusy('');
    }
  }

  return (
    <form className="email-code-form" onSubmit={(event) => {
      event.preventDefault();
      if (!disabled && !invalid && (!needsCode || sent)) request('submit');
    }}>
      <label>
        <span>{copy.emailLabel}</span>
        <input autoComplete="username" name="email" type="email" required disabled={disabled}
          readOnly={!onEmail} value={email} onChange={(event) => {
            onEmail?.(event.target.value);
            setSent(false);
            setError('');
            setCode('');
          }} />
      </label>
      {needsCode && (
        <div className="login-code-row">
          <label>
            <span>{copy.codeLabel}</span>
            <input autoComplete="one-time-code" disabled={disabled || !sent} inputMode="numeric" maxLength={6}
              name="code" pattern="[0-9]{6}" placeholder={copy.codePlaceholder} required value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} />
          </label>
          <button className="button button-secondary login-code-button" disabled={disabled || !email}
            type="button" onClick={() => request('send')}>
            {busy === 'send' ? copy.sendingCode : sent ? copy.resendCode : copy.sendCode}
          </button>
        </div>
      )}
      {sent && <p className="login-hint" role="status">{copy.codeSent}</p>}
      {mode === 'change' && <PasswordField copy={copy} name="currentPassword" label={copy.current}
        value={currentPassword} onChange={setCurrentPassword} disabled={disabled} />}
      {mode !== 'code' && <PasswordField copy={copy} name={newPassword ? 'newPassword' : 'password'}
        label={newPassword ? copy.newPassword : copy.passwordLabel} value={password} onChange={setPassword} disabled={disabled} />}
      {newPassword && <small className="password-rule" data-valid={!invalid}>{copy.rule}</small>}
      {error && <p className="login-error" role="alert">{error}</p>}
      <button className="button button-primary login-submit" disabled={disabled || !email || invalid ||
        (needsCode && code.length !== 6) || (mode !== 'code' && !password) || (mode === 'change' && !currentPassword)} type="submit">
        <span>{busy === 'submit' ? copy.submitting : copy.actions[mode]}</span>
      </button>
    </form>
  );
}
