# Standalone messaging and notifications (#50)

Base 9cb47cc6e7db7a5e17ed6df95bda60fba2ce98b5.

Retain native Discuss, mail.thread, message and notification ACLs, activity types/plans/roles, email templates, SMTP/IMAP, native mail queue and bus retention. No additional module or parallel notification engine. Add an administrator-only shortcut to the existing mail.mail action in General Settings; use existing filters for outgoing and failed mail. Add localized delivery configuration guidance. Mask four provider credentials in settings (Klipy, Google Translate, SFU and Twilio token); UI masking is not encryption or an access-control change.

Fresh defaults leave optional provider configuration off and publisher warranty cron inactive. Internal messaging does not require SMTP or commercial IAP. External email requires configured and tested SMTP/IMAP as applicable; calls, GIFs, translation, web push and link previews can involve external systems. Existing native link-preview behavior and throttle parameter are unchanged. No claim that all external network requests are disabled by default.

## Acceptance

Fresh Arabic 15-module profile, isolated database vender_messaging_qa, standard runtime, port 18122. Native targeted tests: 20 passed, 0 failures/errors. Includes channel/subchannel membership ACLs, activity integrity/access, mocked SMTP and mail read access, template ACL/editor restrictions, offline publisher, bus retention, settings and fresh defaults. Arabic delivery label verified in database and visible settings. Browser login and settings shortcut opened native email list; no JS errors or horizontal overflow on inspected desktop screens. No real external mail delivery, WebSocket/browser multi-user notification, voice/video, push or external provider end-to-end tests. No product or persistent trial updates.

Original task-only worktree suffered 5335 unexpected content differences after connection interruption, including empty/truncated files; exact cause not proven. Storage space was available. Preserved it without destructive restoration, created verified clean worktree vender-base-mail-qa-v2 and new task branch. Only intended messaging files are included.
