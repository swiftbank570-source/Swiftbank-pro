export async function hashPin(pin: string, uid: string): Promise<string> {
  const data = new TextEncoder().encode(`swiftbank:${uid}:${pin}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateAccountNumber(): string {
  const randomDigits = Math.floor(10000000 + Math.random() * 90000000);
  return `30${randomDigits}`;
}

export function generateId(prefix = 'sb'): string {
  const rand = crypto.getRandomValues(new Uint32Array(2));
  return `${prefix}_${Date.now().toString(36)}_${rand[0].toString(36)}${rand[1].toString(36)}`;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatTimestamp(ts?: { toDate?: () => Date } | Date | null): string {
  if (!ts) return 'Just now';
  const date = typeof (ts as { toDate?: () => Date }).toDate === 'function'
    ? (ts as { toDate: () => Date }).toDate()
    : ts instanceof Date
      ? ts
      : new Date();
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function maskCardNumber(network: string, last4: string): string {
  if (network === 'American Express') {
    return `•••• •••••• •${last4}`;
  }
  return `•••• •••• •••• ${last4}`;
}

export function sortByCreatedDesc<T extends { createdAt?: { toMillis?: () => number } | null }>(
  items: T[],
): T[] {
  return [...items].sort((a, b) => {
    const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
    const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
    return tb - ta;
  });
}
