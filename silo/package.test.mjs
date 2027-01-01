import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { parse } from 'yaml'

const read = path => parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const app = read('.anchor/app.yaml')
const compose = read(app.compose)
const { silo } = compose.services
const profile = id => read(`.anchor/profiles/${id}.yaml`)

test('Silo runs independently with persistent data and two loopback ports', () => {
  assert.deepEqual(Object.keys(compose.services), ['silo'])
  assert.match(silo.image, /^docker\.io\/pgsty\/silo:RELEASE\.[\dTZ-]+@sha256:[a-f0-9]{64}$/)
  assert.deepEqual(silo.volumes, ['objects:/data'])
  assert.ok(Object.hasOwn(compose.volumes, 'objects'))
  assert.deepEqual(silo.ports, ['127.0.0.1:9000:9000', '127.0.0.1:9001:9001'])
  assert.equal(silo.environment.MINIO_BROWSER_REDIRECT, 'off')
  assert.ok(!JSON.stringify(compose).includes('$'), 'Anchor rejects Compose interpolation')
})

test('startup refuses missing or default credentials before starting the server', () => {
  const [shell, flag, script] = silo.command
  const valid = { MINIO_ROOT_USER: 'test-user', MINIO_ROOT_PASSWORD: 'test-password' }
  for (const name of Object.keys(valid)) {
    assert.equal(silo.environment[name], '')
    for (const value of ['', 'minioadmin']) {
      const result = spawnSync(shell, [flag, script], {
        env: { PATH: '/usr/bin:/bin', ...valid, [name]: value },
        encoding: 'utf8',
        timeout: 2000
      })
      assert.equal(result.status, 1)
      assert.match(result.stderr, /Set a unique Silo root/)
    }
  }
})

for (const id of app.profiles) test(id + ' generates private credentials and offers only the API URL', () => {
  const def = profile(id)
  assert.equal(def.id, id)
  assert.equal(def.compose, app.compose)
  const service = def.services.silo
  assert.deepEqual(service.environment, {
    MINIO_ROOT_USER: { input: 'rootUser' },
    MINIO_ROOT_PASSWORD: { input: 'rootPassword' }
  })
  for (const { input } of Object.values(service.environment)) {
    assert.equal(def.inputs[input].type, 'secret')
    assert.equal(def.inputs[input].default, undefined)
    assert.equal(def.inputs[input].generate.kind, 'random')
  }
  assert.deepEqual(service.ports.map(({ target, published }) =>
    `127.0.0.1:${def.inputs[published.input].default}:${target}`), silo.ports)
  assert.ok(def.storage.objects.required)
  assert.deepEqual(def.backups.volumes, ['objects'])
  assert.deepEqual(def.provides, { storage: { contract: 's3/v1', service: 'silo', port: 9000 } })
})

test('only the routed profile offers HTTPS and it excludes the console', () => {
  assert.equal(app.defaultProfile, 'local')
  assert.equal(profile('local').routing, undefined)
  assert.deepEqual(profile('routed').routing, {
    api: { service: 'silo', port: 9000, protocols: ['https'] }
  })
})
