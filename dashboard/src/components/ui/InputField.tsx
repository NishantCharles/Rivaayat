import { type InputHTMLAttributes, forwardRef } from 'react'

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  hint?: string
}

const InputField = forwardRef<HTMLInputElement, Props>(
  ({ label, error, hint, id, required, className = '', ...rest }, ref) => {
    return (
      <div className="form-group">
        <label htmlFor={id} className={`label ${required ? 'label-required' : ''}`}>
          {label}
        </label>
        <input
          ref={ref}
          id={id}
          className={`input ${error ? 'input-error' : ''} ${className}`}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          required={required}
          {...rest}
        />
        {error && <p id={`${id}-error`} className="field-error">{error}</p>}
        {hint && !error && <p id={`${id}-hint`} className="field-hint">{hint}</p>}
      </div>
    )
  },
)

InputField.displayName = 'InputField'
export default InputField
