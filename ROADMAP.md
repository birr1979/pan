# PAN website roadmap

## Now: finish moving off WordPress
- [x] Stripe payment links for membership dues (done 2026-12-13, created with the WordPress key)
  - North America, Australia, Europe: $10/month, $110/year, $20 sign-up fee (old WordPress plans 6, 4)
  - South America, Asia: $5/month, $50/year, $15 sign-up fee (plans 7, 8)
  - Africa: $2/month, $22/year, $5 sign-up fee (plans 9, 10)
- [x] Member list exported from the WordPress database (private archive folder, never in this repo)
- [ ] Download the members-only materials from WordPress
- [x] Website forms (Contact us, Register, BiTec, jobs, directory, tickets) send through Web3Forms to BOTH pan@polyalumninetwork.com and polyalumninetwork@gmail.com (two keys in `formKey`, 2026-12-13)
- [ ] Test one Contact us message arrives in both pan@ and Gmail
- [x] DMARC record added 2026-12-13 (_dmarc TXT: p=none, reports to polyalumninetwork@gmail.com)
- [x] Zoho Mail free plan set up 2026-12-13: domain verified, account "Poly Alumni Network" with pan@polyalumninetwork.com (login also via polyalumninetwork@gmail.com). Mail still arrives at AwardSpace until cutover
- [ ] Zoho: turn on two-step sign-in and add a recovery phone
- [ ] Stripe: recover the owner's Stripe login (needed for payouts, refunds, webhooks)
- [ ] Owner deletes the private .sql and the full-site zip from ~/Downloads (copies are in the private archive)
- [ ] Owner reviews the new site at https://www.birrprotech.com/pan/ and gives the go for cutover

## Next session (open items from 2026-12-13)
- [ ] Send the team email (fix: "migrated to a preview site, ready for cutover"; "PAN is now open for collaboration") and collect feedback on https://www.birrprotech.com/pan/
- [ ] Test "Install the PAN app" on a real Android phone (one tap) and a real iPhone (Add to Home Screen guide)
- [ ] Test one Contact us message arrives in BOTH pan@ and Gmail
- [ ] Add other admins in Dashboard > Settings > Admins (each gets a temporary password, sent privately)
- [ ] Confirm the default theme: Settings currently says Heritage (green); switch back to PAN Blue if that was a test
- [ ] Note when the GitHub key expires; before then paste a new one in Dashboard > Settings > GitHub key
- [ ] Fill real figures for the home-page numbers row (Settings), if wanted
- [ ] Dashboard ideas: edit the history milestones (content/history.json) and rename admins (labels) from the browser

## Cutover day (only after the owner's go), in this order
1. [ ] Back up WordPress one last time (files + database) into the private archive
2. [ ] Zoho > Email Migration: copy old pan@ mail from AwardSpace (IMAP mail.polyalumninetwork.com)
3. [ ] AwardSpace DNS: replace the MX records with Zoho's (mx.zoho.com 10, mx2.zoho.com 20, mx3.zoho.com 50, or what Zoho's DNS Mapping page shows)
4. [ ] AwardSpace DNS: change SPF to `v=spf1 include:zohomail.com ~all` (as shown by Zoho) and add Zoho's DKIM TXT record
5. [ ] Test pan@ both ways in Zoho; run Email Migration again to catch mail that arrived during the switch
6. [ ] AwardSpace DNS: point polyalumninetwork.com at GitHub Pages (A records 185.199.108.153, .109, .110, .111; www CNAME birr1979.github.io). Keep MX, SPF, DMARC, DKIM and Zoho TXT records
7. [ ] Repo: add `CNAME` file and set the custom domain in Settings > Pages; turn on Enforce HTTPS once the certificate is issued
8. [ ] Check the live site, forms, dues links, admin sign-in and old URLs (redirects) on polyalumninetwork.com
9. [ ] Stripe: delete the WordPress webhook, roll the live secret key (old key is in the WordPress database backup), decide on archiving old WordPress-era products (existing subscriptions keep running)
10. [ ] Shut down WordPress; drop AwardSpace hosting to a domain-only plan (AwardSpace confirmed DNS stays manageable)
11. [ ] A few weeks later: read DMARC reports; if clean, change DMARC to p=quarantine

## Next: modernize (once everything is imported)
- [x] PWA: manifest, icons, offline service worker, installable (2026-12-13)
- [ ] Member login (free: Supabase or Firebase), linked to Stripe so paid members get members-only pages
- [ ] Make it dynamic: content and member features that update without a rebuild (e.g. events, news and directory from a data source; member sign-in)
- [x] Modern refresh, first pass: glass header, cards, pill buttons, gradients, scroll fade-in (2026-12-13)
- [x] Admin dashboard: board, news, photos, settings (2026-12-13)
- [x] Themes (PAN Blue, Heritage, Night, Royal, Auto) with theme-coloured logo; sparkle effects; gallery/news thumbnails; events calendar with countdown and add-to-calendar; home numbers row (fill real figures in Settings) (2026-12-13)
- [x] Redesign 2026-12-13: new look (serif headings, floating menu, light page headers, price cards, bento home, photo strip, join panel, new footer); menu regrouped into About / Membership / Events / Community with descriptions and animation; several admins with shared GitHub key
- [ ] Next ideas: image optimization (WebP/AVIF, sizes), video poster images, performance and accessibility audit
- [ ] Motto "From Friendship To National Impact!" carried through the new design
