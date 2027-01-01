import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Plus, X, Hash, Type, Gift, Check, CopyPlus, Link2 } from 'lucide-react';
import { Button, DateInput, Field, Input, LiquidSelect, Segmented, Sheet, TextArea, cx, useConfirm } from '@/ui';
import { COUPON_FORMATS, COUPON_TYPES, hasValue } from '@/domain/constants';
import { usedAmount } from '@/domain/coupon';
import { useCouponActions } from '../useCouponActions';
import { CategoryPicker, NewCategoryButton } from './CategoryPicker';
import { CvvField } from './CvvField';
import { StoreInput } from './StoreInput';
import { BrandsLink } from '../brands/BrandsLink';
import { useCouponForm } from './useCouponForm';
import { duplicateForm, findSameCode } from '@/domain/couponForm';
import { isExpired, isUsed } from '@/domain/coupon';
import { displayStore } from '@/domain/links';
import { endOfMonthIso } from '@/domain/format';
import { isBuyme } from '@/domain/brands';
import { PhotoButton, usePhotoField } from '../photo/PhotoButton';

/** "יום | חודש", small, on the expiry label's row. */
function ExpiryModeToggle({ month, onChange }) {
  return (
    <div role="radiogroup" aria-label="סוג התוקף" className="-my-0.5 flex rounded-full bg-navy/[0.05] p-px text-[10.5px] font-medium">
      {[
        [false, 'יום'],
        [true, 'חודש'],
      ].map(([m, label]) => (
        <button
          key={label}
          type="button"
          role="radio"
          aria-checked={month === m}
          onClick={() => onChange(m)}
          className={cx('rounded-full px-2 leading-[16px] transition-colors', month === m ? 'bg-surface text-navy shadow-btn2' : 'text-mute/60')}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/**
 * Add / edit a coupon. Errors show next to their field and the form scrolls to the first one.
 * Adding also offers "add and duplicate": save, and open a new form already filled in, ready for the next code.
 */
export function CouponFormSheet({ coupon, family, user, categories, stores, coupons = [], onClose, prefill, onDuplicate }) {
  const editing = !!coupon;
  const actions = useCouponActions(family, user);
  const body = useRef(null);
  const { f, set, errors, hasErrors, unsaved, pickable, toggleCategory, submit } = useCouponForm(coupon, categories, body, prefill);
  const photo = usePhotoField(family.id, coupon);
  const [more, setMore] = useState(!!(coupon?.source || coupon?.notes || prefill?.source || prefill?.notes));
  const formRef = useRef(f);
  formRef.current = f;
  // a duplicated form only needs the next code: put the cursor there once the sheet has slid in
  useEffect(() => {
    if (!prefill) return undefined;
    const t = setTimeout(() => body.current?.querySelector('#code')?.focus(), 380);
    return () => clearTimeout(t);
  }, [prefill]);

  const confirm = useConfirm();
  /** `again`: "add and duplicate" — then a new form opens with the same details, ready for the next code. */
  const save = (again = false) =>
    submit(
      async (data) => {
        // the same voucher twice? Any coupon of the family (any store, the archive too) with this code. When
        // editing, only if the code was changed.
        const same = !editing || data.code !== (coupon.code || '') ? findSameCode(coupons, data.code, coupon?.id) : null;
        if (same) {
          const where = same.store ? ` (${displayStore(same.store)})` : '';
          const state = isUsed(same) ? ', שכבר מומש' : isExpired(same) ? ', שפג תוקפו' : '';
          const ok = await confirm({
            title: 'קוד השובר כבר קיים',
            message: `כבר יש במשפחה שובר עם הקוד הזה: "${same.title}"${where}${state}. ${editing ? 'לשמור' : 'להוסיף'} בכל זאת?`,
            confirmText: editing ? 'שמירה בכל זאת' : 'הוספה בכל זאת',
            cancelText: 'חזרה לעריכה',
          });
          if (!ok) {
            body.current?.querySelector('#code')?.focus();
            return;
          }
        }
        // where to use it is optional, but easy to forget: ask before saving without it
        if (!data.store) {
          const ok = await confirm({
            title: 'לא צוין איפה אפשר לממש',
            message: 'השדה "איפה אפשר לממש" ריק. לשמור את הקופון בכל זאת?',
            confirmText: 'שמירה בכל זאת',
            cancelText: 'חזרה למילוי',
          });
          if (!ok) {
            body.current?.querySelector('#store')?.focus();
            return;
          }
        }
        if (again) {
          actions.save(data, coupon, categories, photo.change, 'נשמר. הזינו את הקוד של הקופון הבא');
          onDuplicate?.(duplicateForm(formRef.current));
          return;
        }
        actions.save(data, coupon, categories, photo.change);
        onClose();
      },
      { hasPhoto: !!photo.preview },
    );

  // to month-only: the chosen day becomes its month's last day; back to a day: keeps that date
  const setExpiryMonth = (month) => {
    set('expiryMonth')(month);
    if (month && f.expiry) set('expiry')(endOfMonthIso(f.expiry));
  };

  const used = editing ? usedAmount(coupon) : 0;
  const unit = f.type === 'money' ? '₪' : f.type === 'percent' ? '%' : null;

  return (
    <Sheet
      tall
      title={editing ? 'עריכת קופון' : 'קופון חדש'}
      onClose={onClose}
      unsaved={unsaved || !!photo.change}
      dragFromContent={false}
      footer={
        <div className="flex gap-2">
          <Button variant="primary" size="lg" className="flex-1" onClick={() => save()} icon={editing ? Check : Plus} data-testid="coupon-save">
            {editing ? 'שמור שינויים' : 'הוסף קופון'}
          </Button>
          {!editing && onDuplicate && (
            <Button variant="secondary" size="lg" onClick={() => save(true)} icon={CopyPlus} data-testid="coupon-save-duplicate">
              הוסף ושכפל
            </Button>
          )}
          {/* editing: a new coupon with the same details (changes made here are saved first) */}
          {editing && onDuplicate && (
            <Button
              variant="secondary"
              size="lg"
              onClick={() => (unsaved || photo.change ? save(true) : onDuplicate(duplicateForm(f)))}
              icon={CopyPlus}
              data-testid="coupon-duplicate"
            >
              שכפול
            </Button>
          )}
        </div>
      }
    >
      {/* everything but "more details" fits one phone screen without scrolling */}
      <div ref={body} className="form-compact -mt-1 space-y-2.5">
        {/* name and type share a row: the type is a compact drop-down on the left */}
        <div className="grid grid-cols-[1fr_7.25rem] items-start gap-2">
          <Field id="title" label="שם הקופון" error={errors.title}>
            <Input id="title" icon={Type} className="!py-2" value={f.title} onChange={set('title')} placeholder={f.type === 'product' ? 'למשל: ארוחת מקרויאל' : 'למשל: שובר לזארה'} error={errors.title} enterKeyHint="next" />
          </Field>
          <Field id="type" label="סוג">
            <LiquidSelect id="type" label="סוג הקופון" value={f.type} onChange={set('type')} options={COUPON_TYPES} />
          </Field>
        </div>

        {/* the chains whose logo appears by itself: handy right when choosing the store's name */}
        <Field
          id="store"
          label={
            <>
              איפה אפשר לממש <span className="font-light text-mute/45">(לא חובה)</span>
            </>
          }
          aside={<BrandsLink />}
          error={errors.store}
        >
          <StoreInput value={f.store} onChange={set('store')} stores={stores} error={errors.store} />
        </Field>

        <Field
          id="category"
          label={
            <>
              קטגוריות <span className="font-light text-mute/45">(אפשר לבחור כמה)</span>
            </>
          }
          aside={<NewCategoryButton adding={f.addingCategory} onAdding={set('addingCategory', 'category')} />}
          error={errors.category}
        >
          <CategoryPicker
            categories={pickable}
            selected={f.categories}
            onToggle={toggleCategory}
            adding={f.addingCategory}
            newName={f.newCategory}
            onNewName={set('newCategory', 'category')}
            error={errors.category}
          />
        </Field>

        {/* amount and expiry share a row; without an amount the expiry takes the whole row */}
        <div className={cx('grid gap-3', hasValue(f.type) && 'grid-cols-2')}>
          {hasValue(f.type) && (
            <Field id="value" label={f.type === 'money' ? 'סכום' : 'אחוז הנחה'} error={errors.value} hint={editing && f.type === 'money' && used > 0 ? `כבר נוצלו ₪${used}` : undefined}>
              <Input
                id="value"
                type="number"
                inputMode="decimal"
                min="0"
                value={f.value}
                onChange={set('value')}
                placeholder={f.type === 'money' ? '200' : 'לא חובה'}
                unit={unit}
                error={errors.value}
              />
            </Field>
          )}
          {/* some vouchers say only "valid until 12/27": pick a month instead of a day */}
          <Field id="expiry" label="בתוקף עד" aside={<ExpiryModeToggle month={f.expiryMonth} onChange={setExpiryMonth} />}>
            <DateInput id="expiry" month={f.expiryMonth} value={f.expiry} onChange={set('expiry')} placeholder={f.expiryMonth ? 'חודש / שנה' : 'ללא תוקף'} />
          </Field>
        </div>

        {/* the voucher photo (e.g. its barcode) attaches beside the code */}
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <Field id="code" label="קוד / מספר שובר" error={errors.code}>
              <Input
                id="code"
                icon={Hash}
                dir="ltr"
                className="text-left font-mono tracking-wider placeholder:text-right placeholder:font-sans placeholder:tracking-normal"
                value={f.code}
                onChange={set('code')}
                placeholder="למשל: 1445-3680"
                error={errors.code}
                autoCapitalize="characters"
                autoComplete="off"
              />
            </Field>
          </div>
          <PhotoButton field={photo} />
        </div>

        {/* a BuyMe voucher: the link to it in BuyMe, which lists the chains it can be used at (no label row: the
            placeholder says what it is, so the form still fits one screen) */}
        {isBuyme(f) && (
          <Field id="link" error={errors.link}>
            <Input
              id="link"
              icon={Link2}
              type="url"
              inputMode="url"
              dir="ltr"
              className="text-left placeholder:text-right"
              value={f.link}
              onChange={set('link')}
              placeholder="קישור לשובר (לא חובה)"
              aria-label="קישור לשובר ב-BuyMe"
              error={errors.link}
              autoComplete="off"
            />
          </Field>
        )}

        {/* the verification-code switch, with digital / physical in small on its left */}
        <CvvField
          on={f.hasCvv}
          onToggle={set('hasCvv', 'cvv')}
          value={f.cvv}
          onChange={set('cvv')}
          error={errors.cvv}
          aside={<Segmented size="sm" name="דיגיטלי או פיזי" value={f.format} onChange={set('format')} options={COUPON_FORMATS} className="w-[7.5rem] shrink-0" />}
        />

        <button type="button" className="flex items-center gap-1 text-[13px] font-medium text-gold-dark" onClick={() => setMore((m) => !m)} aria-expanded={more}>
          פרטים נוספים
          <ChevronDown className={cx('h-4 w-4 transition-transform', more && 'rotate-180')} strokeWidth={1.75} />
        </button>
        {more && (
          <div className="space-y-3">
            <Field id="source" label="התקבל מ-">
              <Input id="source" icon={Gift} value={f.source} onChange={set('source')} placeholder="למשל: מתנה מהעבודה, יום הולדת" />
            </Field>
            <Field id="notes" label="הערות">
              <TextArea id="notes" value={f.notes} onChange={set('notes')} placeholder="מינימום קנייה, רק בסניפים…" />
            </Field>
          </div>
        )}
        {hasErrors && (
          <p className="flex items-center gap-1.5 rounded-[10px] bg-danger/5 px-3 py-2 text-[12px] text-danger">
            <X className="h-3.5 w-3.5" strokeWidth={2} /> יש להשלים את השדות המסומנים
          </p>
        )}
      </div>
    </Sheet>
  );
}
