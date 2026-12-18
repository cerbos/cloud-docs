'use strict'

const { posix: path } = require('node:path')

const releaseNotes = {
  component: 'synapse',
  version: '',
  module: 'ROOT',
  family: 'page',
  relative: 'release-notes.adoc',
}
const releaseHeading = /^(v\d+\.\d+\.\d+(?:-[\da-z.-]+)?) \((\d{4}-\d{2}-\d{2})\)$/i
const author = 'Cerbos'
const title = 'Cerbos Synapse release notes'

function collectReleases (sections) {
  const versions = new Set()
  const releases = []
  for (const section of sections) {
    const heading = section.getTitle()
    if (!/^v\d/.test(heading)) continue
    const match = releaseHeading.exec(heading)
    if (!match || !section.getId()) throw new Error('Invalid Synapse release heading or missing anchor: ' + heading)
    const [, version, date] = match
    const published = date + 'T00:00:00Z'
    const parsed = new Date(published)
    if (!Number.isFinite(+parsed) || parsed.toISOString().slice(0, 10) !== date) {
      throw new Error('Invalid Synapse release date: ' + date)
    }
    if (versions.has(version)) throw new Error('Duplicate Synapse release: ' + version)
    versions.add(version)
    releases.push({ version, published, anchor: section.getId() })
  }
  if (!releases.length) throw new Error('No dated Synapse releases found')
  return releases.sort((a, b) => b.published.localeCompare(a.published))
}

function xml (value) {
  return String(value).replace(/[<>&"']/g, (char) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;',
  })[char])
}

function renderAtom (releases, notesUrl, feedUrl) {
  const entries = releases.map(({ version, published, anchor }) => {
    const url = new URL(notesUrl)
    url.hash = anchor
    return [
      '  <entry>',
      '    <title>Cerbos Synapse ' + xml(version) + '</title>',
      '    <id>tag:cerbos.dev,2026:synapse/releases/' + xml(version) + '</id>',
      '    <published>' + published + '</published>',
      '    <updated>' + published + '</updated>',
      '    <link rel="alternate" href="' + xml(url.href) + '"/>',
      '  </entry>',
    ].join('\n')
  })
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    '  <title>' + title + '</title>',
    '  <id>' + xml(feedUrl) + '</id>',
    '  <updated>' + releases[0].published + '</updated>',
    '  <author><name>' + author + '</name></author>',
    '  <link rel="self" type="application/atom+xml" href="' + xml(feedUrl) + '"/>',
    '  <link rel="alternate" href="' + xml(notesUrl) + '"/>',
    ...entries,
    '</feed>',
    '',
  ].join('\n')
}

function register () {
  const loadAsciiDoc = this.require('@antora/asciidoc-loader')
  this.once('contentClassified', ({ playbook, contentCatalog, siteAsciiDocConfig, siteCatalog }) => {
    const page = contentCatalog.getById(releaseNotes)
    if (!page?.out || !page.pub?.url) throw new Error('Synapse release notes must be published to generate the Atom feed')
    if (!playbook.site.url) throw new Error('Set site.url to generate canonical Synapse Atom links')
    const base = playbook.site.url.replace(/\/$/, '') + '/'
    const notesUrl = new URL(page.pub.url.replace(/^\//, ''), base)
    const feedPath = path.join(path.dirname(page.out.path), 'release-notes.atom')
    const feedUrl = new URL(feedPath, base)
    const componentVersion = contentCatalog.getComponentVersion(page.src.component, page.src.version)
    const doc = loadAsciiDoc(page, contentCatalog, componentVersion.asciidoc || siteAsciiDocConfig)
    siteCatalog.addFile({
      contents: Buffer.from(renderAtom(collectReleases(doc.getSections()), notesUrl, feedUrl)),
      out: { path: feedPath },
    })
  })
}

module.exports = { register, collectReleases, renderAtom }
