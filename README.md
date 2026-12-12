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
