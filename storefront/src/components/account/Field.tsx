import { useState, type ComponentProps, type ReactNode } from 'react';
import { IconEye, IconEyeOff } from '@/components/primitives/Icon';
import { cx } from '@/lib/utils';

/* A labelled input with its hint and error wired to it for screen readers.
   The error only shows once the field has been touched or the form submitted,
   so nobody is told off for an email they have not finished typing.

   A password field gets a show/hide toggle, so a customer can check what they
   typed before submitting. Every other field renders exactly as it always did. */
export function Field({ id, label, error, hint, className, optional, ...input }: {
  id: string;
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
} & ComponentProps<'input'>) {
  const [shown, setShown] = useState(false);
  const described = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined;
  const isPassword = input.type === 'password';
  const field = (
    <input id={id} className={cx('input', error && 'input-error')} aria-invalid={!!error || undefined}
           aria-describedby={described} {...input} type={isPassword && shown ? 'text' : input.type} />
  );
  return (
    <div className={className}>
      <label className="field-label" htmlFor={id}>
        {label}{optional && <span className="field-optional"> (optional)</span>}
      </label>
      {isPassword ? (
        <div className="input-reveal">
          {field}
          {/* type="button", or Enter in the field would toggle instead of submitting. */}
          <button type="button" className="input-reveal__btn" aria-controls={id} aria-pressed={shown}
                  aria-label={shown ? 'Hide password' : 'Show password'} disabled={input.disabled}
                  onClick={() => setShown((s) => !s)}>
            {shown ? <IconEyeOff size={18} /> : <IconEye size={18} />}
          </button>
        </div>
      ) : field}
      {hint && !error && <p id={`${id}-hint`} className="field-hint">{hint}</p>}
      {error && <p id={`${id}-error`} className="field-error">{error}</p>}
    </div>
  );
}
