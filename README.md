# Poly Alumni Network (PAN) website

Static rebuild of polyalumninetwork.com. Every page URL from the old sitemap still works, either as a page or as a redirect.

## Edit and build

Needs Node 18 or newer, with no packages to install.

    node build.mjs     # builds the site into docs/
    node check.mjs     # checks all internal links and images
    python3 -m http.server 8080 -d docs    # preview at http://localhost:8080

| To change | Edit |
| --- | --- |
| Menu, footer, contact details, dues, payment links | `content/site.json` |
| A page | `content/pages/<url>.html` |
| News (copy an existing file to add a post) | `content/posts/<url>.html` |
| Board members, galleries, BiTec projects | `content/team.json`, `content/galleries.json`, `content/bitec-projects.json` |
| Redirects from old URLs | `content/redirects.json` |
| Design | `src/style.css`, `build.mjs` |
| Images and downloads | `static/` |

Do not edit `docs/` by hand. It is replaced on every build.

## Publish with GitHub Pages

Settings > Pages > Deploy from a branch, then choose the branch and the `/docs` folder.

## Before moving the domain

Login, registration, password reset and subscription checkout still run on the WordPress site.
Their address is `memberPortal` in `content/site.json`. Before pointing polyalumninetwork.com at this site,
move WordPress to another address (for example a `members.` subdomain), update `memberPortal` and rebuild.
Otherwise those links will loop back to this site.

Forms compose an email in the visitor's own mail app. Nothing is stored by this site.

## Site admin (edit board members)

Board members' details (name, roles, study, phone, link, photo) can be edited in the browser at `/admin/`
(the "Site admin" link in the footer). After signing in, an admin bar appears on every page and each board
member page gets an "Edit this member" link. Visitors who are not signed in see the normal site.

Saving writes `content/team.json` (and photos under `static/media/team/`) to GitHub. The workflow in
`.github/workflows/build.yml` then rebuilds `docs/`, and GitHub Pages publishes it about two minutes later.

One-time setup: make a GitHub fine-grained token for this repository only, with Contents: Read and write,
save it in a file named `.admin-token` (ignored by git), and run `node admin-setup.mjs`. It asks for the admin
email, reads the password from `creds.rtf` (or asks), and writes `static/admin.json`, which holds only the
token encrypted with that email and password. Run `node build.mjs`, commit, push. Run the setup again to
change the password or replace an expired token. Use a long password: `admin.json` is public, so a short
one can be guessed offline.
