import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { parse } from 'yaml'

const read = path => parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const app = read('.anchor/app.yaml')
const profile = read(`.anchor/profiles/${app.defaultProfile}.yaml`)
const compose = read(app.compose)
const { registry } = compose.services
const env = registry.environment

test('one pinned Forgejo container stores SQLite and packages in the backup volume', () => {
  assert.deepEqual(Object.keys(compose.services), ['registry'])
  assert.match(registry.image, /^codeberg\.org\/forgejo\/forgejo:\d+\.\d+\.\d+@sha256:[a-f0-9]{64}$/)
  assert.equal(env.FORGEJO__database__DB_TYPE, 'sqlite3')
  assert.equal(env.FORGEJO__packages__ENABLED, 'true')
  assert.deepEqual(registry.volumes, ['registry-data:/data'])
  assert.ok(Object.hasOwn(compose.volumes, 'registry-data'))
  assert.ok(profile.storage['registry-data'].required)
  assert.deepEqual(profile.backups.volumes, ['registry-data'])
})

test('Anchor and Compose agree on the loopback installer and registry URL', () => {
  assert.equal(profile.compose, app.compose)
  const { port, origin } = profile.inputs
  assert.equal(origin.default, `http://127.0.0.1:${port.default}/`)
  assert.equal(env.FORGEJO__server__ROOT_URL, origin.default)
  assert.deepEqual(registry.ports, [`127.0.0.1:${port.default}:3000`])
  assert.deepEqual(profile.services.registry.ports, [{ target: 3000, published: { input: 'port' } }])
  assert.equal(profile.services.registry.environment.FORGEJO__server__ROOT_URL.input, 'origin')
  assert.equal(profile.entrypoints[0].port, 3000)
})

test('first run keeps the installer available with public registration and Git SSH disabled', () => {
  assert.equal(env.FORGEJO__security__INSTALL_LOCK, undefined)
  assert.equal(env.FORGEJO__server__DISABLE_SSH, 'true')
  assert.equal(env.FORGEJO__service__DISABLE_REGISTRATION, 'true')
  assert.equal(env.FORGEJO__service__REQUIRE_SIGNIN_VIEW, 'true')
  assert.equal(env.FORGEJO__service__DEFAULT_ORG_VISIBILITY, 'private')
})
