# crashr.linuz

Linux, learned by breaking it. A Linux course as notes and labs, published with GitHub Pages.

```
crashr.linuz/
├── _config.yml          # site settings, levels, status labels
├── _layouts/
│   ├── default.html     # header, footer
│   └── module.html      # module page with previous / next
├── _modules/            # one Markdown file per module
├── assets/css/site.css  # crashr design tokens
└── index.html           # dashboard
```

## Add or update a module

Each file in `_modules/` is one module. The dashboard reads its front matter:

| Field | Values |
|---|---|
| `order` | position on the dashboard and in previous / next |
| `level` | `fundamentals`, `administration`, `internals` (defined in `_config.yml`) |
| `status` | `planned`, `doing`, `done` |
| `summary` | one line shown on the card |
| `topics` | short tags shown on the card |

## Run locally

```sh
cd /Users/milicacosmin-sergiu/work/crashr.linuz
docker run --rm -it -p 4000:4000 -v "$PWD:/srv/jekyll" -w /srv/jekyll ruby:3.3 \
  sh -c 'gem install github-pages webrick --no-document && jekyll serve --host 0.0.0.0'
```

Open http://localhost:4000/crashr.linuz/.

## Publish

Settings → Pages → Deploy from a branch → `main`, `/ (root)`.

For a custom domain such as `linuz.crashr.xyz`: set it under Settings → Pages, add a `CNAME` DNS record to `cosminmilica.github.io`, and change `baseurl` in `_config.yml` to `""`.
