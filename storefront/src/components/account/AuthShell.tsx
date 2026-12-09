import type { ReactNode } from 'react';

/** The narrow, centred frame every sign-in form sits in. */
export function AuthShell({ eyebrow, title, intro, children, foot }: {
  eyebrow: string;
  title: string;
  intro?: ReactNode;
  children: ReactNode;
  foot?: ReactNode;
}) {
  return (
    <section className="section-lg scheme-alabaster auth-band">
      <div className="auth">
        <header className="stack-sm" style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="t-h1">{title}</h1>
          {intro && <p className="t-sm" style={{ color: 'var(--color-ink-soft)' }}>{intro}</p>}
        </header>
        <div className="auth__card">{children}</div>
        {foot && <div className="auth__foot t-sm">{foot}</div>}
      </div>
    </section>
  );
}
