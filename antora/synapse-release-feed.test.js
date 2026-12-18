'use strict'

const assert = require('node:assert/strict')
const test = require('node:test')
const { collectReleases, renderAtom, register } = require('./synapse-release-feed')

const section = (heading, anchor) => ({ getTitle: () => heading, getId: () => anchor })
const release = section('v0.10.6 (2026-10-26)', 'v0-10-6')
const earlier = section('v0.10.5 (2026-10-22)', 'v0-10-5')
const notes = 'https://docs.example.com/synapse/latest/release-notes'
const feed = notes + '.atom'

test('extracts dated releases newest first, ignoring non-release sections', () => {
  assert.deepEqual(collectReleases([earlier, section('Unreleased'), release]), [
    { version: 'v0.10.6', published: '2026-10-26T00:00:00Z', anchor: 'v0-10-6' },
    { version: 'v0.10.5', published: '2026-10-22T00:00:00Z', anchor: 'v0-10-5' },
  ])
})

test('rejects missing releases, malformed dates, missing anchors and duplicate versions', () => {
  assert.throws(() => collectReleases([]), /No dated/)
  assert.throws(() => collectReleases([section('v0.10.6 (2026-02-30)', 'a')]), /Invalid Synapse release date/)
  assert.throws(() => collectReleases([section('v0.10.6 (2026-10-26)')]), /missing anchor/)
  assert.throws(() => collectReleases([release, release]), /Duplicate Synapse release/)
})

test('rebuilds stay stable and a new release adds one entry without changing older entries', () => {
  const initial = renderAtom(collectReleases([release, earlier]), notes, feed)
  assert.equal(renderAtom(collectReleases([release, section('Editorial note'), earlier]), notes, feed), initial)
  const updated = renderAtom(collectReleases([release, earlier, section('v0.10.7 (2026-11-02)', 'v0-10-7')]), notes, feed)
  const entries = (xml) => xml.match(/<entry>[\s\S]*?<\/entry>/g)
  assert.equal(entries(updated).length, 3)
  assert.deepEqual(entries(updated).slice(1), entries(initial))
  assert.match(initial, /<updated>2026-10-26T00:00:00Z<\/updated>/)
  assert.match(initial, /tag:cerbos.dev,2026:synapse\/releases\/v0.10.6/)
  assert.ok(initial.includes(notes + '#v0-10-6'))
  assert.ok(initial.includes(feed))
})

test('escapes XML-sensitive link attributes', () => {
  const output = renderAtom(collectReleases([release]), notes + '?a=1&b=2', feed)
  assert.match(output, /\?a=1&amp;b=2#v0-10-6/)
})

test('publishes beside the release notes and preserves a site URL prefix', () => {
  const page = {
    src: { component: 'synapse', version: '' },
    pub: { url: '/synapse/latest/release-notes' },
    out: { path: 'synapse/latest/release-notes.html' },
  }
  let file
  register.call({
    require: () => () => ({ getSections: () => [release] }),
    once: (event, listener) => {
      assert.equal(event, 'contentClassified')
      listener({
        playbook: { site: { url: 'https://docs.example.com/preview/' } },
        contentCatalog: {
          getById: (id) => {
            assert.equal(id.component, 'synapse')
            return page
          },
          getComponentVersion: () => ({}),
        },
        siteCatalog: { addFile: (next) => { file = next } },
      })
    },
  })
  assert.equal(file.out.path, 'synapse/latest/release-notes.atom')
  assert.ok(file.contents.toString().includes('https://docs.example.com/preview/synapse/latest/release-notes#v0-10-6'))
})
