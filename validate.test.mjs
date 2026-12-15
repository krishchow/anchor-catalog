/* eslint-disable @typescript-eslint/explicit-function-return-type -- Standalone JavaScript runs directly in Node. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { stringify } from 'yaml'
import { validate, reviewMerge } from './validate.mjs'

const manifest =
  'apiVersion: anchor.dev/v1\nkind: Application\nid: photos\nname: Photos\ncompose: compose.yaml\nversion: 1.0.0\nprofiles: [default]\n'
const profile =
  'apiVersion: anchor.dev/v1\nkind: Profile\nid: default\nname: Default\ncompose: compose.yaml\n'
const repository = 'https://github.com/example/photos'
const release = {
  version: '1.0.0',
  commit: 'a'.repeat(40),
  manifestDigest: createHash('sha256').update(manifest).digest('hex'),
  path: 'deploy',
  defaultProfile: 'default'
}
const app = {
  id: '@example/photos',
  repository,
  license: 'MIT',
  name: 'Photos',
  releases: [release]
}
const index = (...apps) =>
  stringify(
    { apiVersion: 'anchor.dev/v1', kind: 'Catalog', applications: apps },
    { aliasDuplicateObjects: false }
  )
const files = {
  '.anchor/app.yaml': manifest,
  '.anchor/profiles/default.yaml': profile,
  'compose.yaml': 'services: {web: {image: nginx}}'
}
function read(overrides = {}) {
  return async (url) => {
    const prefix = 'https://raw.githubusercontent.com/example/photos/' + release.commit + '/deploy/'
    assert.ok(url.startsWith(prefix))
    const value = { ...files, ...overrides }[url.slice(prefix.length)]
    assert.equal(typeof value, 'string')
    return Buffer.from(value)
  }
}
test('review a release from immutable public files without running the application', async () => {
  await validate(index(), index(app), read())
})
test('reject changed manifest bytes, malformed profile, embedded credential and missing compose service', async () => {
  for (const overrides of [
    { '.anchor/app.yaml': manifest + '\n' },
    { '.anchor/profiles/default.yaml': profile + 'oops: true\n' },
    {
      '.anchor/profiles/default.yaml':
        profile + 'services: {web: {environment: {API_KEY: {value: literal}}}}'
    },
    { '.anchor/profiles/default.yaml': profile + 'services: {missing: {}}' }
  ]) {
    await assert.rejects(validate(index(), index(app), read(overrides)))
  }
})
test('retire a release offline and reject deletion, reassignment and reinstatement', async () => {
  const withdrawn = { ...app, releases: [{ ...release, withdrawn: true }] }
  const offline = async () => assert.fail('unexpected network access')
  await validate(index(app), index(withdrawn), offline)
  await assert.rejects(validate(index(withdrawn), index(app), offline))
  for (const update of [
    index(),
    index({ ...app, repository: 'https://github.com/example/moved' }),
    index({ ...app, releases: [{ ...release, commit: 'b'.repeat(40) }] })
  ]) {
    await assert.rejects(validate(index(app), update, offline))
  }
})
test('reject unsafe or ambiguous catalog data before network access', async () => {
  for (const update of [
    index(app, app),
    index({ ...app, releases: [release, release] }),
    index({ ...app, releases: [{ ...release, path: '../secret' }] }),
    index({ ...app, repository: 'https://localhost/unsafe' }),
    index({ ...app, unexpected: true }),
    index({ ...app, releases: [{ ...release, commit: 'main' }] }),
    'applications: &a [*a]',
    'a: 1\na: 2',
    'x'.repeat(262145)
  ]) {
    let contacted = false
    await assert.rejects(
      validate(index(), update, async () => {
        contacted = true
      })
    )
    assert.equal(contacted, false)
  }
})
test('trust only exact merge parents, ordinary file mode and a single changed path', () => {
  const base = 'a'.repeat(40),
    head = 'b'.repeat(40)
  const meta = {
    base,
    head,
    parents: base + ' ' + head,
    changes: 'index.yaml\0',
    mode: '100644',
    size: 125
  }
  reviewMerge(meta)
  for (const change of [
    { changes: 'index.yaml\0validate.mjs\0' },
    { mode: '120000' },
    { parents: head + ' ' + base },
    { size: 262145 }
  ]) {
    assert.throws(() => reviewMerge({ ...meta, ...change }))
  }
})
test('workflow executes only trusted base code', async () => {
  const workflow = await readFile(new URL('.github/workflows/review.yml', import.meta.url), 'utf8')
  assert.match(workflow, /^  pull_request:/m)
  assert.doesNotMatch(workflow, /pull_request_target:/)
  assert.match(workflow, /permissions:\s*contents: read/)
  assert.match(workflow, /git checkout --detach "\$BASE"/)
  assert.doesNotMatch(workflow, /checkout .*\$HEAD|pull_request\.head\.ref|secrets\.|npm install/)
  assert.match(workflow, /npm ci --ignore-scripts/)
})

test('validate references for signed credentials and HTTPS routes', async () => {
  const definition = profile + `inputs:
  jwt: {type: secret, generate: true}
  token: {type: secret, generate: {kind: supabase, role: anon, signingKey: jwt}}
  origin: {type: url}
routing:
  gateway: {service: web, port: 8000, protocols: [https], originInput: origin}
`
  const review = (yaml) =>
    validate(index(), index(app), read({ '.anchor/profiles/default.yaml': yaml }))
  await review(definition)
  await assert.rejects(review(definition.replace('signingKey: jwt', 'signingKey: origin')))
  await assert.rejects(review(definition.replace('originInput: origin', 'originInput: jwt')))
  await assert.rejects(review(definition.replace('service: web', 'service: missing')))
})
test('review named connection recipients and reject arbitrary private outputs', async () => {
  const spec =
    profile +
    `connections:
  app: {contract: http/v1, check: /health, bindings: {web: {API: url}}}
`
  const review = (yaml) =>
    validate(index(), index(app), read({ '.anchor/profiles/default.yaml': yaml }))
  await review(spec)
  await assert.rejects(review(spec.replace('web:', 'missing:')))
  await assert.rejects(
    review(spec + 'provides: {api: {contract: http/v1, service: web, port: 80, clientKey: secret}}')
  )
})
