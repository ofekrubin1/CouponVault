// The app shell is rebuilt for every family (App keys it by family id), and starts on the coupons tab. A family
// picked from Settings should stay in Settings: the switch notes the tab here and the new shell opens on it.
let next = null;

/** Call right before switching family: the shell of the next family opens on `tab`. */
export const reopenOn = (tab) => {
  next = tab;
};

/** The tab a new shell starts on (read only: React may run a state initializer twice). */
export const startTab = () => next || 'home';

/** Once the new shell is up. */
export const clearReopen = () => {
  next = null;
};
