import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHmac } from 'node:crypto'
import { parse } from 'yaml'

const read = path => parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const app = read('.anchor/app.yaml')
const compose = read(app.compose)

test('setup keys have the expected lengths, roles and signature', () => {
  const keys = JSON.parse(execFileSync(process.execPath, ['keys.mjs'], { cwd: new URL('.', import.meta.url) }))
  assert.equal(keys.vaultKey.length, 32)
  assert.equal(keys.realtimeKey.length, 16)
  assert.ok(keys.secretBase.length >= 64)
  for (const [role, token] of [['anon', keys.anon], ['service_role', keys.serviceRole]]) {
    const [head, body, signature] = token.split('.')
    assert.equal(JSON.parse(Buffer.from(body, 'base64url')).role, role)
    assert.equal(createHmac('sha256', keys.jwt).update(head + '.' + body).digest('base64url'), signature)
  }
})

for (const id of app.profiles) test(id + ' uses the shared private stack', () => {
  const def = read('.anchor/profiles/' + id + '.yaml')
  assert.equal(def.compose, app.compose)
  assert.equal(def.id, id)
  for (const [name, service] of Object.entries(compose.services)) {
    for (const port of service.ports ?? []) assert.match(port, /^127\.0\.0\.1:/)
    for (const ref of Object.values(def.services[name]?.environment ?? {}))
      if (ref.input) assert.ok(Object.hasOwn(def.inputs, ref.input))
  }
  for (const volume of def.backups.volumes) assert.ok(Object.hasOwn(compose.volumes, volume))
  assert.equal(def.inputs.closed.default, true)
  assert.equal(def.inputs.confirm.default, false)
  assert.equal(def.inputs.smtpPass.type, 'secret')
  assert.deepEqual(def.inputs.smtpPass.when, { input: 'mail', equals: true })
  assert.equal(def.services.auth.environment.GOTRUE_SMTP_PASS.input, 'smtpPass')
  assert.equal(def.services.rest.environment.PGRST_DB_MAX_ROWS.input, 'rows')
  assert.equal(def.services.studio.environment.PGRST_DB_MAX_ROWS.input, 'rows')
  assert.equal(def.services.storage.environment.FILE_SIZE_LIMIT.input, 'bytes')
  if (id === 'routed') assert.equal(def.routing.gateway.service, 'api-gw')
  if (id === 'external-postgres') {
    assert.equal(def.services.db.environment.EXTERNAL_HOST.input, 'host')
    assert.ok(def.inputs.password.required && !def.inputs.password.generate)
    assert.ok(!def.backups.volumes.includes('pgdata'))
    for (const [name, service] of Object.entries(compose.services)) {
      if (name === 'db') continue
      for (const [key, value] of Object.entries(service.environment ?? {})) {
        if (value === 'db' || value === '5432')
          assert.equal(def.services[name].environment[key].input, value === 'db' ? 'host' : 'port')
      }
    }
  }
})

test('first-run setup generates linked keys only for fresh databases', () => {
  for (const id of app.profiles) {
    const def = read('.anchor/profiles/' + id + '.yaml')
    if (id === 'external-postgres') {
      assert.equal(def.inputs.jwt.required, true)
      assert.equal(def.inputs.jwt.generate, undefined)
      continue
    }
    assert.equal(def.inputs.jwt.generate, true)
    assert.deepEqual(def.inputs.anon.generate, { kind: 'supabase', role: 'anon', signingKey: 'jwt' })
    assert.deepEqual(def.inputs.serviceRole.generate, { kind: 'supabase', role: 'service_role', signingKey: 'jwt' })
    assert.equal(def.inputs.vaultKey.generate.bytes, 24)
    assert.equal(def.inputs.realtimeKey.generate.bytes, 12)
    if (id === 'routed') assert.equal(def.routing.gateway.originInput, 'origin')
  }
})

test('only generated-key profiles offer the anonymous gateway', () => {
  for (const id of app.profiles) {
    const def = read('.anchor/profiles/' + id + '.yaml')
    if (id === 'external-postgres') assert.equal(def.provides, undefined)
    else assert.deepEqual(def.provides, {
      backend: { contract: 'supabase/v1', service: 'api-gw', port: 8000, publicUrl: 'origin', clientKey: 'anon' }
    })
  }
})
