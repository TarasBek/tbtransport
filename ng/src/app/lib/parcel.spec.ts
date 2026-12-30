import { parcelKey, parcelUrl } from './parcel';

test('the state of a parcel in plain words', () => {
  const key = (st: string, delivered = '') => parcelKey({ no: 'R', num: '1', st, delivered });
  expect(key('NotFound')).toBe('parcel.st.wait');
  expect(key('OutForDelivery')).toBe('parcel.st.way');
  expect(key('AvailableForPickup')).toBe('parcel.st.pickup');
  expect(key('Exception')).toBe('parcel.st.trouble');
  expect(key('Delivered', '2026-12-30')).toBe('parcel.st.done');
  expect(parcelUrl({ no: 'R', num: '12 3', st: '', delivered: '' })).toMatch(/nums=12%203$/);
});
