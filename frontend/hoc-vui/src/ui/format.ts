const nf = new Intl.NumberFormat('vi-VN');
export const num = (n: number) => nf.format(n);

export function greeting(d = new Date()) {
  const h = d.getHours();
  if (h < 11) return 'Chào buổi sáng';
  if (h < 13) return 'Chào buổi trưa';
  if (h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

export function hours(minutes: number) {
  return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(minutes / 60)} giờ`;
}

export function relDay(iso: string, now = new Date()) {
  const d = new Date(iso);
  const time = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86400000);
  if (diff === 0) return `Hôm nay, ${time}`;
  if (diff === 1) return `Hôm qua, ${time}`;
  return `${d.toLocaleDateString('vi-VN')}, ${time}`;
}
