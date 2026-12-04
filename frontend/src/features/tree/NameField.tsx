import { useId } from 'react'
import { fieldClass } from '../../components/formFields'
import { useT } from '../../i18n'

/**
 * Every item name is 1 to 20 characters: the map prints the whole name, long text belongs in the description. The
 * server counts code points after stripping; the API validation counts UTF-16 units, so this counter (UTF-16, like
 * `maxLength`) is never more permissive than the server.
 */
export const NAME_MAX = 20

interface Props {
  value: string
  onChange: (value: string) => void
  invalid: boolean
}

/** The name input of the create and edit dialogs, with a live counter. */
export function NameField({ value, onChange, invalid }: Props) {
  const t = useT()
  const counter = useId()
  return (
    <div>
      <label className="block">
        {t('tree.field.title')}
        <input
          required
          autoFocus
          maxLength={NAME_MAX}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={invalid}
          aria-describedby={counter}
          className={fieldClass}
        />
      </label>
      <p id={counter} className="text-muted mt-1 text-right text-sm">
        {value.length}/{NAME_MAX}
      </p>
    </div>
  )
}
