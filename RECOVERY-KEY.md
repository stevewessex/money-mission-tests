# The recovery key

## For members: how it works, in plain English
Your tracker is locked with your passphrase. Your information is scrambled (encrypted) on your own device, and **nobody else has a copy of your passphrase, not even us**. That is what keeps your money private, and it is also why nobody can reset it for you.

A **recovery key** is a spare key you can choose to make. It is a long code of 32 letters and numbers, like `7Y04-8FQP-CW2E-FRYS-5FJZ-B2K7-RDBA-QVNW`.

**Making one (about two minutes)**
1. Open the **Backup** tab and find **Recovery key**. Tap **Create a recovery key**.
2. Type your passphrase to continue. The app then shows your recovery key **once**.
3. **Write it down on paper** and keep it somewhere safe and separate, like a spare house key.
4. Tick the box to say you have written it down, then tap **Finish**.

**Using it if you forget your passphrase**
1. On the unlock screen tap **Forgot your passphrase?**
2. Type your recovery key. Capital letters, small letters, spaces and dashes do not matter.
3. Choose a **new** passphrase (at least 10 characters) and tap **Recover my tracker**.
4. You are back in, with all your information kept. Your recovery key still works afterwards, so you do not need a new one.

**Please remember**
- Do not photograph it, email it to yourself or save it in cloud notes. Anyone who finds your recovery key *and* can get a copy of your tracker's data could open it.
- It works **only on the device where you made it**. A backup file does not include it. If you restore a backup, make a new recovery key afterwards.
- If you lose **both** your passphrase and your recovery key, nothing can get your information back. There is no back door.
- You can replace or remove your recovery key at any time in the Backup tab.
- If you cannot find your recovery key either, the only way to use the app again is **Erase and start again** (it asks you to tick a box and type ERASE, because it cannot be undone).

## For reviewers: how it is built
The recovery key is optional and **does not change the v1 vault record**: `{ salt, iv, cipher, version: 1 }` under the key `member-vault`, encrypted with a key derived from the passphrase (PBKDF2-HMAC-SHA-256, 310,000 iterations). The passphrase works exactly as before. Existing vaults, backups and golden fixtures are unaffected, and there is no migration.

**Recovery key.** 20 random bytes (160 bits) from `crypto.getRandomValues`, shown as 32 characters of a base32 alphabet without I, L, O, U (`0-9 A-H J K M N P-T V-Z`) in 8 groups of 4. Input is case-insensitive, ignores spaces and dashes, and maps O to 0 and I or L to 1. It is never stored; it exists on screen only during creation.

**Second record.** A separate record under the key `member-vault-recovery` in the same IndexedDB store: `{ version: 1, forSalt, salt, iv, wrapped, created }`.
- `wrapKey` = HKDF-SHA-256(recovery key bytes, salt = 16 random bytes, info = "money-mission recovery key v1") giving an AES-256-GCM key. HKDF (not a slow KDF) is used because the input is 160 random bits, not a human-chosen secret.
- `wrapped` = AES-GCM(wrapKey, 12-byte random iv, additionalData = the vault's salt, plaintext = the 32 raw bytes of the vault key, obtained with `deriveBits` using the same PBKDF2 parameters).
- `forSalt` is the vault salt it belongs to (plain). `created` is a plain timestamp.

**Creating it.** Needs the passphrase. The app decrypts the vault to confirm it is right, derives the raw key, then runs two self-tests before showing anything: the raw key decrypts the vault, and the new wrapped record unwraps back to the same bytes. The record is written only after the member ticks "I have written it down" and taps Finish. Cancel, Escape or locking discards it.

**Recovering.** Unwrap the raw vault key with the typed recovery key (fails cleanly if it is wrong or the record no longer matches), decrypt the vault, choose a new passphrase (at least 10 characters), generate a new salt, derive a new key, re-encrypt the vault in the same v1 shape, and re-wrap the raw key for the new salt under the **same** recovery key. Both records are written in **one IndexedDB transaction**, and the vault write is guarded by the same stored-record check used against stale windows, so a failure leaves everything as it was.

**Interactions.**
- Normal saves keep the same salt and key, so the recovery record stays valid.
- Restoring a backup replaces the vault with a different salt. The recovery record then no longer matches (checked by `forSalt` and cryptographically by the additional data); the Backup tab says so and the unlock screen will not offer it.
- Backups contain only the v1 vault record, so a recovery key does not travel with them.
- "Erase everything" deletes both records in one transaction. Locking wipes any key on screen.

**Security notes and limits.**
- The recovery key is a second secret as powerful as the passphrase. At 160 random bits, offline guessing is infeasible; the practical risk is how the member stores it (the screens tell them to use paper and not photos, email or cloud notes).
- Anyone with a copy of the device's browser data can see that a recovery record exists, and its creation date.
- There is no rate limiting (none is possible offline) and no recovery across devices.
- A normal "change passphrase" feature does not exist yet; the only way to set a new passphrase is recovery.

**Questions for the reviewer.** Is HKDF with random salt appropriate here? Is binding the wrapped key to the vault salt via additional data sufficient and clear? Is `deriveBits` guaranteed identical to the `deriveKey` output on every supported browser (the self-test checks it on the member's own browser at creation time)? Is 160 bits and the display format right? Is it acceptable to keep the wrapped key next to the vault in the same store?

**Tests** (`tests/recovery.spec.js`): creation needs the correct passphrase; cancelling stores nothing; the record has the expected shape, does not contain the key, and leaves the v1 vault record's shape unchanged; wrong, malformed and weak-passphrase attempts change nothing; a correct key typed in lower case with spaces works; the old passphrase stops working and the new one works; the same key works again afterwards; a replaced vault makes the key stale; erase removes both records; removing the key works; locking wipes the on-screen key.
