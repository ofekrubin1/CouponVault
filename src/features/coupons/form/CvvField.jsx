import { Input, Switch } from '@/ui';

/**
 * Optional 3-digit verification code (like a credit card's), behind an on/off switch. `aside` sits on the left
 * of the switch row (the digital / physical choice); the code field opens beside the switch.
 */
export function CvvField({ on, onToggle, value, onChange, error, aside }) {
  // the code box opens on the switch's own row, so turning it on doesn't push the form down
  return (
    <div data-field="cvv">
      <div className="flex min-h-[38px] items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <label className="flex shrink-0 items-center gap-2 text-xs font-medium tracking-wide text-mute">
            <Switch checked={on} onChange={onToggle} label="קוד אימות" />
            קוד אימות
            {!on && <span className="font-light text-mute/45">(לא חובה)</span>}
          </label>
          {on && (
            <Input
              id="cvv"
              dir="ltr"
              inputMode="numeric"
              autoComplete="off"
              value={value}
              // digits only, at most 3 (no maxLength: a pasted "4a07" must be filtered before it's cut)
              onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 3))}
              placeholder="3 ספרות"
              aria-label="קוד אימות (3 ספרות)"
              error={error}
              className="w-[5.5rem] !px-2 !py-1.5 text-center font-mono tracking-[0.3em] placeholder:font-sans placeholder:text-[13px] placeholder:tracking-normal"
            />
          )}
        </div>
        {aside}
      </div>
      {error && (
        <p role="alert" className="mt-1 text-[12px] font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
