import { useState } from 'react';
import { Copy, Share2, RefreshCw, Check, Pencil, X, Users, KeyRound, ChevronLeft } from 'lucide-react';
import { Card, Input, useConfirm, useToast } from '@/ui';
import { regenerateInvite, renameFamily, setCurrentFamily } from '@/data';
import { familyTitle, inviteExpiry, inviteMessage, isInviteExpired } from '@/domain/family';
import { reopenOn } from '@/app/reopenTab';
import { FamilyActions } from '@/features/families';
import { Count, SectionTitle, SubTitle, iconBtn } from '../SectionTitle';
import { Members, LeaveFamilyButton } from './MembersSection';

/**
 * Everything about families in one card: "my families" on top (tap one to switch); the highlighted one is the
 * current family, and its details follow right under it: invite code, members / join requests, leaving. Then
 * create / join another.
 */
export function FamilySection({ user, family, families, requests = [] }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(family.name);
  const expired = isInviteExpired(family);
  const until = inviteExpiry(family);

  const save = () => {
    if (!name.trim()) return;
    renameFamily(family.id, name);
    setEditing(false);
    toast('השם עודכן');
  };
  const copy = (text, msg) => navigator.clipboard?.writeText(text).then(() => toast(msg), () => toast('ההעתקה נכשלה', 'error'));
  const share = async () => {
    const text = inviteMessage(family, window.location.origin);
    if (!navigator.share) return copy(text, 'ההזמנה הועתקה');
    try {
      await navigator.share({ title: 'CouponVault', text });
    } catch {
      /* cancelled */
    }
  };
  const regenerate = async () => {
    const ok = await confirm({ title: 'ליצור קוד חדש?', message: 'הקוד הנוכחי יפסיק לעבוד. מי שכבר במשפחה לא יושפע.', confirmText: 'צור קוד חדש' });
    if (!ok) return;
    regenerateInvite(family);
    toast('נוצר קוד הזמנה חדש');
  };

  const startEdit = (e) => {
    e.stopPropagation();
    setName(family.name); // someone else may have renamed it meanwhile
    setEditing(true);
  };

  return (
    <Card gold data-testid="family-card">
      <SectionTitle icon={Users} aside={<Count n={families.length} />}>
        המשפחות שלי
      </SectionTitle>

      <ul className="space-y-1.5" data-testid="my-families">
        {families.map((f) => {
          const on = f.id === family.id;
          if (on && editing) {
            return (
              <li key={f.id} className="flex gap-2">
                <div className="flex-1">
                  <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus onKeyDown={(e) => e.key === 'Enter' && save()} aria-label="שם המשפחה" />
                </div>
                <button type="button" className="glass-navy rounded-[12px] px-3 text-white" onClick={save} aria-label="שמור">
                  <Check className="h-4 w-4" strokeWidth={2} />
                </button>
                <button
                  type="button"
                  className="rounded-[12px] border border-surface/70 bg-surface/55 px-3 text-mute"
                  onClick={() => {
                    setEditing(false);
                    setName(family.name);
                  }}
                  aria-label="ביטול"
                >
                  <X className="h-4 w-4" strokeWidth={2} />
                </button>
              </li>
            );
          }
          if (on) {
            return (
              <li key={f.id} className="chip-on flex items-center gap-2 rounded-[12px] border py-1.5 pl-1.5 pr-3" data-current="true">
                <Check className="h-4 w-4 shrink-0 text-accent" strokeWidth={2.2} />
                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold" data-testid="family-name">
                  {f.name}
                </span>
                <span className="text-[11px] font-light text-accent/80">{f.members.length} חברים</span>
                <button type="button" className="rounded-full p-2 text-accent/80 active:scale-95" onClick={startEdit} aria-label="שינוי שם המשפחה">
                  <Pencil className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </li>
            );
          }
          return (
            <li key={f.id}>
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-[12px] border border-surface/80 bg-surface/55 px-3 py-2.5 text-right text-ink"
                onClick={() => {
                  setEditing(false);
                  reopenOn('settings'); // stay here: its details show under the list
                  setCurrentFamily(user.uid, f.id);
                  toast(`עברת ל"${f.name}"`);
                }}
              >
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{f.name}</span>
                <span className="text-[11px] font-light text-mute/50">{f.members.length} חברים</span>
                <ChevronLeft className="h-4 w-4 text-mute/30" strokeWidth={1.75} />
              </button>
            </li>
          );
        })}
      </ul>

      {/* the highlighted family's details, joined to the list */}
      <div className="mt-3 rounded-[16px] border border-accent/15 bg-surface/35 p-4" data-testid="family-details">
        <div className="rounded-[14px] border border-surface/80 bg-surface/45 p-3.5 shadow-inset">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-mute/70">
            <KeyRound className="h-3.5 w-3.5 text-gold-dark" strokeWidth={1.75} /> קוד הזמנה ל{familyTitle(family.name)}
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span dir="ltr" className={`font-mono text-[22px] font-semibold tracking-[0.18em] ${expired ? 'text-mute/40 line-through' : 'text-navy'}`} data-testid="invite-code">
              {family.inviteCode}
            </span>
            <div className="flex gap-1.5">
              <button type="button" className={iconBtn} aria-label="העתק קוד" onClick={() => copy(family.inviteCode, 'הקוד הועתק')}>
                <Copy className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <button type="button" className={iconBtn} aria-label="שתף הזמנה" onClick={share}>
                <Share2 className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <button type="button" className={iconBtn} aria-label="קוד חדש" onClick={regenerate}>
                <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>
          <p className={`mt-2 text-[11px] ${expired ? 'font-semibold text-danger' : 'font-light text-mute/55'}`} data-testid="invite-expiry">
            {expired ? 'הקוד פג תוקף. צרו קוד חדש (🔄) כדי להזמין' : until ? `בתוקף עד ${until.toLocaleDateString('he-IL')} · מי שמצטרף צריך אישור של חבר במשפחה` : 'בתוקף ל-7 ימים · מי שמצטרף צריך אישור של חבר במשפחה'}
          </p>
        </div>
        <Members user={user} family={family} requests={requests} />
        <LeaveFamilyButton user={user} family={family} families={families} />
      </div>

      <SubTitle>משפחה נוספת</SubTitle>
      <FamilyActions user={user} families={families} compact />
    </Card>
  );
}
