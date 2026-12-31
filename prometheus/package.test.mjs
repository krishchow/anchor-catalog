import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { parse } from 'yaml'

const read = path => parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const app = read('.anchor/app.yaml')
const profile = read(`.anchor/profiles/${app.defaultProfile}.yaml`)
const compose = read(app.compose)
const service = compose.services.prometheus

function config(overrides = {}) {
  return parse(execFileSync('sh', ['config.sh'], {
    cwd: new URL('./server/', import.meta.url),
    env: { PATH: process.env.PATH, ...service.environment, ...overrides },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  }))
}

test('the web port stays on loopback and data lives in the declared backup volume', () => {
  const { port, retentionDays } = profile.inputs
  assert.equal(profile.compose, app.compose)
  assert.deepEqual(service.ports, [`127.0.0.1:${port.default}:9090`])
  assert.deepEqual(profile.services.prometheus.ports, [{ target: 9090, published: { input: 'port' } }])
  assert.equal(service.environment.RETENTION_DAYS, String(retentionDays.default))
  assert.deepEqual(service.volumes, ['metrics:/prometheus'])
  assert.ok(Object.hasOwn(compose.volumes, 'metrics'))
  assert.ok(profile.storage.metrics.required)
  assert.deepEqual(profile.backups.volumes, ['metrics'])
})

test('default configuration monitors only Prometheus', () => {
  const settings = config()
  assert.equal(settings.storage.tsdb.retention.time, '15d')
  assert.equal(settings.global.scrape_interval, '15s')
  assert.deepEqual(settings.scrape_configs, [
    { job_name: 'prometheus', static_configs: [{ targets: ['127.0.0.1:9090'] }] }
  ])
})

test('setup answers add HTTP targets and change retention', () => {
  const answers = { targets: 'nas.lan:9100, 192.0.2.5:8080', retentionDays: '30' }
  const bindings = profile.services.prometheus.environment
  const settings = config(Object.fromEntries(
    Object.entries(bindings).map(([name, binding]) => [name, answers[binding.input]])
  ))
  assert.equal(settings.storage.tsdb.retention.time, '30d')
  const [self, services] = settings.scrape_configs
  assert.equal(self.job_name, 'prometheus')
  assert.equal(services.job_name, 'services')
  assert.equal(services.follow_redirects, false)
  assert.deepEqual(services.static_configs, [{ targets: ['nas.lan:9100', '192.0.2.5:8080'] }])
})

test('reject invalid settings before starting Prometheus', () => {
  for (const target of ['http://app:80', 'host:0', 'host:65536', 'host:80,', 'host:80"\nfoo: bar']) {
    assert.throws(() => config({ SCRAPE_TARGETS: target }), /SCRAPE_TARGETS/)
  }
  for (const days of ['0', '366', '7d', '1\nfoo: bar']) {
    assert.throws(() => config({ RETENTION_DAYS: days }), /RETENTION_DAYS/)
  }
})
