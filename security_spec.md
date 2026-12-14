# Swift Bank Firestore Security Specification

## 1. Data Invariants
1. **User Identity & Privilege Isolation**: A user document at `/users/{userId}` can only be created with `role == 'user'`, `balance == 0`, `accountStatus == 'active'`, and `transferCount == 0`. Users can never modify `role`, `accountStatus`, `accountNumber`, or arbitrarily inflate `balance`.
2. **Atomic Transfers**: A user can only decrement their own `balance` by creating a new `/transfers/{transferId}` document in the same atomic transaction (`!exists` before, `existsAfter` after, `incoming.balance == existing.balance - transfer.amount >= 0`). Local transfer credits to `/users/{recipientId}` are only permitted when linked to the newly created transfer from `request.auth.uid`.
3. **Security Review Enforcement**: A transfer cannot be created if the sender's `/users/{uid}.accountStatus != 'active'` or if `/securityReviews/{uid}.isRestricted == true` and `transferNumber == triggerTransferNumber`.
4. **Verified Deposits Only**: Users can create `/deposits/{depositId}` only with `status == 'Pending'`. Only verified admins can approve deposits and credit balances.
5. **Admin-Gated Cards**: Users can only submit `/cardApplications/{appId}` with `status == 'Pending'` and `agreedToTerms == true`. Only admins can create or update `/cards/{cardId}` (and no real CVVs or full card numbers are stored).
6. **PII Isolation**: `/users/{userId}` is never globally readable or listable by non-admins. Local transfer name lookups use `/accountLookup/{accountNumber}` which contains only `uid`, `fullName`, and `accountNumber` (and forbids `list`).
7. **Chat Thread Isolation**: `/messages/{userId}` and `/messages/{userId}/items/{messageId}` are strictly restricted to the thread owner (`userId == request.auth.uid`) or verified admins.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Role Escalation**: User creates `/users/{uid}` with `role: "admin"`. -> `PERMISSION_DENIED`
2. **Balance Forgery on Create**: User creates `/users/{uid}` with `balance: 1000000`. -> `PERMISSION_DENIED`
3. **Shadow Field Injection on Profile Update**: User updates `/users/{uid}` with `{"fullName": "Alice", "isVerified": true}`. -> `PERMISSION_DENIED`
4. **Direct Balance Top-Up**: User updates `/users/{uid}` setting `balance: 5000` without a valid atomic transfer. -> `PERMISSION_DENIED`
5. **Email Spoofing Admin Bypass**: Attacker signs in with admin email where `email_verified: false` and tries to list `/users`. -> `PERMISSION_DENIED`
6. **PII Scraping**: Signed-in user runs `list` on `/users` or `get` on `/users/otherUid`. -> `PERMISSION_DENIED`
7. **Self-Approving Deposit**: User creates `/deposits/{id}` with `status: "Successful"`. -> `PERMISSION_DENIED`
8. **Restricted Transfer Bypass**: User under security review at `triggerTransferNumber: 1` submits transfer #1 directly to Firestore. -> `PERMISSION_DENIED`
9. **Transfer Replay Attack**: User tries to debit/credit using an already-existing `lastTransferId`. -> `PERMISSION_DENIED`
10. **Self-Issuing Virtual Card**: User writes directly to `/cards/{cardId}`. -> `PERMISSION_DENIED`
11. **Disabling Own Security Hold**: Restricted user updates `/securityReviews/{uid}` setting `isRestricted: false`. -> `PERMISSION_DENIED`
12. **Resource Exhaustion ID Poisoning**: User writes a 1,500-character document ID to `/deposits/{longId}`. -> `PERMISSION_DENIED`
