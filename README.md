## Cerbos Hub Documentation

Copyright Zenauth Ltd.

### Synapse release feed (Antora)

This repository contains the extension. To enable it, make this checkout
available to the site build and register it in
[`cerbos/cerbos`'s Antora playbook](https://github.com/cerbos/cerbos/blob/main/docs/antora-playbook.yml).
Set `require` to the extension path relative to that playbook:

```yaml
antora:
  extensions:
    - require: ./cloud-docs/antora/synapse-release-feed.js
```

Keep the existing Synapse collector and set `site.url` to the canonical docs
site URL. The extension publishes `release-notes.atom` alongside the Synapse
release notes. It uses the AsciiDoc release sections' version, date, and anchor;
rebuilding docs or editing the body of an existing note does not add an entry.
No feed is published by this component repository alone.

Run the extension tests with `node --test antora/synapse-release-feed.test.js`.
After enabling it, build the site, check the generated Atom links against the
rendered release-note anchors, then verify the public HTTPS URL before sharing
it with subscribers.
