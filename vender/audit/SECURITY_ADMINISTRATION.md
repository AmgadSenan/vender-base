# Vender Base security administration (#48)

Review base: aaf20107a1419490b9027705b1d6c9ddaaf7d0e7.

## Native capabilities

Keep Odoo's native users, groups, implied groups, access-control lists, record rules, company access, identity rechecks, device logs/session revocation, password reset, TOTP, email MFA and passkeys. API keys authenticate as their user; they are not a separate authorization system. MFA can restrict password-based RPC authentication, but is not required to create every native API key. API keys and trusted/session devices have distinct lifecycles. Logging out devices does not replace API key revocation. Native programmatic key generation is disabled by default; review group-dependent expiry and administrator exceptions. Do not grant system privileges to integration users merely to create a long-lived key.

## Before making an instance externally accessible

- Replace development credentials (including the default administrator password and database credentials), use TLS with a correctly configured trusted reverse proxy, limit ingress, protect database and session storage, and keep database listing/manager disabled where not needed. The supplied Compose environment is local-loopback development, not an internet deployment prescription.
- Fresh profile: invite-only signup, password reset enabled. Keep public signup off unless the product explicitly needs it. Existing instances preserve existing signup settings; the local trial was originally configured for public signup, not silently migrated.
- Configure outgoing email and validate user email addresses and recovery procedures before enforcing email MFA. Prefer authenticator/passkey mechanisms where appropriate; verify HTTPS/origin requirements. Do not enable mandatory email MFA on the owner's existing account without a tested recovery path.
- Use the built-in user and group forms for least privilege; test real product ACL/record-rule/company boundaries separately. Create dedicated scoped integration users and time-limited keys; revoke unused keys separately from devices.
- Native session cookie/cleanup default is seven days. The optional system parameter `sessions.max_inactivity_seconds` controls the native cookie lifetime and server-side cleanup threshold; cleanup is periodic, not a guaranteed instant idle-lock policy. Zero/unset falls back to native default. No custom session engine or forced global timeout introduced. Use the existing device controls for immediate session revocation.
- Protect and test restoration of database+filestore backups, and maintain reviewed version pins and security updates.

## Changes

Correct inaccurate API-key setting text and add Arabic translations; clarify account-permission scope and separate key revocation in both user security views. Add warning to verify email delivery before enforcing email authentication. No new models, permissions, modules, credentials, or default-policy changes.

## Acceptance

Isolated Arabic database vender_security_qa, standard Base runtime. Initial run of 35 cases: three API-key message assertions mismatched the Arabic locale; the underlying refusals occurred. One native TOTP browser tour was skipped because websocket-client is not available. Pin the context language only in TestApiKeys to preserve the original English message assertions and all authorization checks. Rerun of 34 targeted cases: zero failures or errors (groups, user/company access, API-key management/ownership/limits, TOTP-enabled search, session information and settings). No complete browser MFA, passkey ceremony, SMTP delivery or end-to-end revocation suite is claimed.

Arabic translation validation: native XML and four PO files parsed successfully; verify translated view records for both user security forms, API-key guidance in settings, and email MFA warning. The original translation refresh was incomplete; use exact markup-bearing XML terms and the Vender-specific extra catalogue. A targeted database upgrade with i18n overwrite was used only on disposable QA, not the persistent trial. Existing custom translations should be reviewed before overwriting. The initial QA port 18102 was occupied; use 18112 instead. Persistent trial 18079 was healthy and unchanged. Standard one-shot shutdown health probes emitted cursor-closed messages; persistent QA was checked separately. No policy changes, no new modules, no runtime rebuild.
