/* 📮 A parcel with documents on its way to the client. Plain functions (no Angular). */

export interface Parcel {
  no: string;
  num: string;
  /** the state as 17TRACK calls it */
  st: string;
  carrier?: string;
  /** the last thing that happened, in the carrier's words */
  text?: string;
  /** the day it was delivered, or '' */
  delivered: string;
}

const WAY = ['InTransit', 'OutForDelivery'];
const TROUBLE = ['DeliveryFailure', 'Exception', 'Expired'];

/** translation key of the state */
export function parcelKey(p: Parcel): string {
  if (p.delivered) return 'parcel.st.done';
  if (WAY.includes(p.st)) return 'parcel.st.way';
  if (p.st === 'AvailableForPickup') return 'parcel.st.pickup';
  return TROUBLE.includes(p.st) ? 'parcel.st.trouble' : 'parcel.st.wait';
}
/** the page where the parcel can be looked at by hand */
export const parcelUrl = (p: Parcel): string =>
  'https://t.17track.net/en#nums=' + encodeURIComponent(p.num);
