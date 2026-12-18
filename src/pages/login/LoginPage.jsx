import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { externalLoginPath, languages } from '../../content';
import { apiBase } from '../../shared/api';
import { CredentialForm } from '../../shared/components/CredentialForm';
import { Icon } from '../../shared/components/Icon';
import { pathFor } from '../../shared/routing';

function safeReturnTo(value) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || /[\r\n\\]/.test(value)) {
    return '';
  }
  return value;
}

function SignedInPanel({ lang, auth }) {
  const copy = languages[lang];
  const user = auth.user;

  return (
    <article className="login-form content-card login-minimal-card signed-in-panel">
      <span className="status-pill status-ready">{copy.login.signedIn}</span>
      <h2>{copy.login.welcome}</h2>
      <dl>
        <div>
          <dt>{copy.login.accountLabel}</dt>
          <dd>{user.email}</dd>
        </div>
        <div>
          <dt>{copy.login.roleLabel}</dt>
          <dd>{user.role}</dd>
        </div>
        <div>
          <dt>{copy.login.providerLabel}</dt>
          <dd>{user.authProvider}</dd>
        </div>
      </dl>
      {auth.error ? <p className="login-error">{auth.error}</p> : null}
      <div className="login-panel-actions">
        <a className="button button-primary" href={pathFor(lang, 'profile')} rel="noopener noreferrer" target="_blank">
          <span>{copy.login.profileCta}</span>
          <Icon type="external" />
        </a>
        <Link className="button button-secondary" to={pathFor(lang, 'home')}>
          <span>{copy.login.homeCta}</span>
          <Icon type="arrow" />
        </Link>
        <button className="button button-secondary" type="button" onClick={auth.logout}>
          <span>{copy.login.logout}</span>
        </button>
      </div>
    </article>
  );
}

export function LoginPage({ lang, auth }) {
  const copy = languages[lang];
  const [email, setEmail] = useState('');
  const [mode, setMode] = useState('login');
  const [resetDone, setResetDone] = useState(false);
  const signingIn = mode === 'login' || mode === 'code';
  function switchMode(next) {
    setResetDone(false);
    setMode(next);
  }
  const returnTo = useMemo(() => safeReturnTo(new URLSearchParams(window.location.search).get('return_to')), []);

  const destination = returnTo || pathFor(lang, 'profile');

  useEffect(() => {
    if (auth.user && returnTo) {
      window.location.replace(returnTo);
    }
  }, [auth.user, returnTo]);

  function complete(user) {
    if (mode === 'reset') {
      setMode('login');
      setResetDone(true);
      return;
    }
    auth.setUser(user);
    window.location.assign(destination);
  }

  if (auth.user) {
    if (returnTo) {
      return null;
    }
    return (
      <section className="page-section login-page auth-page login-atmosphere">
        <div className="login-minimal-shell" data-reveal>
          <SignedInPanel auth={auth} lang={lang} />
        </div>
      </section>
    );
  }

  return (
    <section className="page-section login-page auth-page login-atmosphere">
      <div className="login-minimal-shell" data-reveal>
        <article className="login-form content-card login-entry-panel login-minimal-card">
          <div>
            <span className="card-kicker">{copy.login.eyebrow}</span>
            <h1>{signingIn ? copy.login.title : copy.login.actions[mode]}</h1>
            {signingIn && <p>{copy.login.intro}</p>}
          </div>

          {signingIn && (
            <>
              {externalLoginPath && (
                <>
                  <a
                    className="button button-primary external-login-submit"
                    href={`${apiBase}${externalLoginPath}?return_to=${encodeURIComponent(destination)}`}
                  >
                    <span>{copy.login.externalSubmit}</span>
                    <Icon type="external" />
                  </a>
                  <div className="login-divider" aria-hidden="true"><span />{copy.login.separator}<span /></div>
                </>
              )}
              <div className="login-modes">
                {['login', 'code'].map((key) => (
                  <button key={key} type="button" aria-pressed={mode === key} onClick={() => switchMode(key)}>
                    {copy.login.tabs[key]}
                  </button>
                ))}
              </div>
            </>
          )}
          {resetDone && <p className="login-hint" role="status">{copy.login.resetDone}</p>}
          <CredentialForm key={mode} mode={mode} lang={lang} email={email} onEmail={setEmail}
            loading={auth.loading} onSuccess={complete} />
          <div className="login-options">
            {(signingIn ? ['register', 'reset'] : ['login']).map((key) => (
              <button key={key} className="auth-link" type="button" onClick={() => switchMode(key)}>
                {copy.login.links[key]}
              </button>
            ))}
          </div>
          <p className="sso-login-note">{copy.login.sessionBody}</p>
        </article>
      </div>
    </section>
  );
}
