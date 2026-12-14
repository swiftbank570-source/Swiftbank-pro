// Security rules verification cases matching security_spec.md Dirty Dozen payloads
export const DIRTY_DOZEN_CASES = [
  { name: 'Self-role escalation on user create', path: 'users/u1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Balance forgery on user create', path: 'users/u1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow field injection on profile update', path: 'users/u1', operation: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Direct balance top-up without transfer', path: 'users/u1', operation: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Email spoofing admin bypass with unverified email', path: 'users', operation: 'list', expected: 'PERMISSION_DENIED' },
  { name: 'PII scraping on another user doc', path: 'users/u2', operation: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Self-approving deposit with Successful status', path: 'deposits/d1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Restricted transfer bypass at trigger transfer number', path: 'transfers/t1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Transfer replay using existing transferId', path: 'users/u1', operation: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Self-issuing virtual card directly', path: 'cards/c1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Disabling own security restriction', path: 'securityReviews/u1', operation: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Resource exhaustion long document ID', path: 'deposits/' + 'a'.repeat(1500), operation: 'create', expected: 'PERMISSION_DENIED' },
];
