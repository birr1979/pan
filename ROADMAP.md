# PAN website roadmap

## Now: finish moving off WordPress
- [ ] Stripe payment links for membership dues (6 plans: monthly and yearly for 3 regions; old WordPress plans 6,4 / 7,8 / 9,10 incl. one-time sign-up fee) → add to `payLinks` in `content/site.json`
- [ ] Export the member list from WordPress (keep it private, not in this repo)
- [ ] Download the members-only materials from WordPress
- [ ] Point polyalumninetwork.com at GitHub Pages (DNS at AwardSpace; keep the MX/SPF email records) and set the custom domain in Settings > Pages
- [ ] Remove the WordPress webhook in Stripe after WordPress is shut down

## Next: modernize (once everything is imported)
- [ ] Make it a PWA: web app manifest, icons, offline service worker, "install" on phones
- [ ] Make it dynamic: content and member features that update without a rebuild (e.g. events, news and directory from a data source; member sign-in)
- [ ] Modern refresh: design pass, image optimization (WebP/AVIF, sizes), video poster images, performance and accessibility audit
- [ ] Motto "From Friendship To National Impact!" carried through the new design
