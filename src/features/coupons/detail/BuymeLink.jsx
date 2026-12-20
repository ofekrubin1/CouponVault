import { ExternalLink } from 'lucide-react';
import { buymeHref } from '@/domain/brands';
import { BrandMark } from '../BrandMark';

/**
 * On a BuyMe voucher: opens it in BuyMe (the app, on a phone that has it), where it lists the chains it can be
 * used at. Without a saved link, opens BuyMe itself.
 */
export function BuymeLink({ coupon }) {
  const link = (coupon.link || '').trim();
  const href = buymeHref(link, navigator.userAgent);
  const app = href.startsWith('intent:'); // Android hands it to the app: no empty tab left behind
  return (
    <a
      href={href}
      target={app ? undefined : '_blank'}
      rel="noopener noreferrer"
      data-testid="buyme-link"
      className="glass-card flex items-center gap-3 rounded-[18px] px-3.5 py-3 active:scale-[0.99]"
    >
      <BrandMark domain="buyme.co.il" size={36} testId="buyme-logo" />
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-ink">{link ? 'פתיחת השובר ב-BuyMe' : 'פתיחת BuyMe'}</span>
        <span className="block text-[12px] text-mute/60">
          {link ? 'שם רואים באילו רשתות אפשר לממש' : 'אפשר להוסיף את הקישור לשובר בעריכה'}
        </span>
      </span>
      <ExternalLink className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} />
    </a>
  );
}
