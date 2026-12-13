# PAN website roadmap

## Now: finish moving off WordPress
- [x] Stripe payment links for membership dues (done 2026-12-13, created with the WordPress key; roll that key in Stripe after WordPress is shut down): Claude creates them once the owner saves a Stripe restricted key (write: Products, Prices, Payment Links only) as a new line in creds.rtf; then add them to `payLinks` in `content/site.json`, test, push, and delete the key in Stripe
  - North America, Australia, Europe: $10/month, $110/year, $20 sign-up fee (old WordPress plans 6, 4)
  - South America, Asia: $5/month, $50/year, $15 sign-up fee (plans 7, 8)
  - Africa: $2/month, $22/year, $5 sign-up fee (plans 9, 10)
- [ ] Export the member list from WordPress (keep it private, not in this repo)
- [ ] Download the members-only materials from WordPress
- [ ] Point polyalumninetwork.com at GitHub Pages (DNS at AwardSpace; keep the MX/SPF email records) and set the custom domain in Settings > Pages
- [ ] Remove the WordPress webhook in Stripe after WordPress is shut down
- [ ] Before cancelling AwardSpace hosting: test pan@ email both ways, confirm DNS and email survive a domain-only plan (or move DNS + email routing to Cloudflare), back up WordPress
- [ ] Add a DMARC record

## Next: modernize (once everything is imported)
- [x] PWA: manifest, icons, offline service worker, installable (2026-12-13)
- [ ] Member login (free: Supabase or Firebase), linked to Stripe so paid members get members-only pages
- [ ] Make it dynamic: content and member features that update without a rebuild (e.g. events, news and directory from a data source; member sign-in)
- [x] Modern refresh, first pass: glass header, cards, pill buttons, gradients, scroll fade-in (2026-12-13)
- [x] Admin dashboard: board, news, photos, settings (2026-12-13)
- [ ] Modern refresh, next: dark mode, gallery thumbnails/WebP, events calendar, home page statistics (real numbers needed), image optimization (WebP/AVIF, sizes), video poster images, performance and accessibility audit
- [ ] Motto "From Friendship To National Impact!" carried through the new design
