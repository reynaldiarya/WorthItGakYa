const idNumber = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
const idRupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const idDate = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'UTC' });

export const formatNumber = (value: number) => idNumber.format(value);
export const rupiah = (value: number | null) => (value === null ? '-' : idRupiah.format(value));
export const formatDate = (date: string | null) => (date ? idDate.format(new Date(date)) : '-');
