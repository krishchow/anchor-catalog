/* eslint-disable @typescript-eslint/explicit-function-return-type -- Standalone JavaScript runs directly in Node. */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import Ajv from 'ajv/dist/2020.js'
import { parseDocument, visit, isAlias, isPair, isScalar } from 'yaml'

const limit = 256 * 1024
const id = '[a-z0-9][a-z0-9_-]{0,63}'
const label = { type: 'string', minLength: 1, maxLength: 256, pattern: '^[^\\p{Cc}]+$' }
const object = (properties, required = Object.keys(properties)) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false
})
const releaseSchema = object(
  {
    version: {
      type: 'string',
      maxLength: 128,
      pattern: '^(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)(?:-[\\w.-]+)?(?:\\+[\\w.-]+)?$'
    },
    commit: { type: 'string', pattern: '^[a-f0-9]{40}$' },
    manifestDigest: { type: 'string', pattern: '^[a-f0-9]{64}$' },
    defaultProfile: { type: 'string', pattern: '^' + id + '$' },
    path: label,
    withdrawn: { type: 'boolean' }
  },
  ['version', 'commit', 'manifestDigest', 'defaultProfile']
)
const appSchema = object(
  {
    id: { type: 'string', pattern: '^@' + id + '/' + id + '$' },
    name: label,
    license: label,
    description: { type: 'string', maxLength: 2048 },
    repository: {
      type: 'string',
      maxLength: 512,
      pattern: '^https://(?:github|gitlab)\\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$'
    },
    categories: { type: 'array', items: label, maxItems: 20 },
    releases: { type: 'array', items: releaseSchema, minItems: 1 }
  },
  ['id', 'name', 'license', 'repository', 'releases']
)
const ajv = new Ajv({ ownProperties: true, strict: true, allowUnionTypes: true })
ajv.addFormat('uri', (value) => /^https?:\/\//.test(value) && URL.canParse(value))
const schema = (name) =>
  ajv.compile(JSON.parse(readFileSync(new URL(name + '.schema.json', import.meta.url))))
const application = schema('application')
const profile = schema('profile')
const catalog = ajv.compile(
  object({
    apiVersion: { const: 'anchor.dev/v1' },
    kind: { const: 'Catalog' },
    applications: { type: 'array', items: appSchema }
  })
)

function check(ok, reason) {
  if (!ok) throw new Error(reason)
}
function decode(bytes, validator) {
  check(Buffer.byteLength(bytes) <= limit, 'YAML exceeds 256 KiB')
  const doc = parseDocument(
    typeof bytes === 'string' ? bytes : new TextDecoder('utf-8', { fatal: true }).decode(bytes),
    { prettyErrors: false }
  )
  check(!doc.errors.length && !doc.warnings.length, 'Invalid YAML')
  visit(doc, (_, node, parents) => {
    check(!isAlias(node) && parents.length <= 24, 'Aliases or excess nesting')
    if (isPair(node))
      check(
        isScalar(node.key) && typeof node.key.value === 'string' && node.key.value !== '__proto__',
        'Invalid key'
      )
  })
  const value = doc.toJS({ maxAliasCount: 0 })
  if (validator)
    check(validator(value), 'Schema violation in ' + (validator.errors?.[0]?.keyword ?? 'document'))
  return value
}
function pathParts(value) {
  const parts = value.split('/')
  check(
    value.length <= 256 &&
      parts.every(
        (p) =>
          /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(p) &&
          !p.endsWith('.') &&
          !p.endsWith('.lock') &&
          !p.includes('..') &&
          !/^(aux|con|prn|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p)
      ),
    'Unsupported repository path'
  )
  return parts
}
function entries(data) {
  const apps = new Map()
  for (const app of decode(data, catalog).applications) {
    check(!apps.has(app.id), 'Duplicate application ID')
    const repository = app.repository.split('/').slice(3).join('/')
    pathParts(repository)
    check(!repository.endsWith('.git'), 'Use a canonical repository URL')
    const versions = new Map()
    for (const release of app.releases) {
      check(!versions.has(release.version), 'Duplicate release version')
      release.path ??= '.'
      if (release.path !== '.') pathParts(release.path)
      versions.set(release.version, release)
    }
    apps.set(app.id, { ...app, versions })
  }
  return apps
}
async function fetchPublic(url) {
  const response = await fetch(url, {
    redirect: 'error',
    credentials: 'omit',
    signal: AbortSignal.timeout(12000)
  })
  check(response.ok && response.body, 'Cannot fetch a public release file')
  let size = 0
  const chunks = []
  for await (const chunk of response.body) {
    size += chunk.byteLength
    check(size <= limit, 'Remote file too large')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
async function inspect(app, release, read) {
  const repository = new URL(app.repository)
  const base =
    repository.hostname === 'github.com'
      ? 'https://raw.githubusercontent.com' + repository.pathname + '/'
      : app.repository + '/-/raw/'
  const prefix = base + release.commit + '/' + (release.path === '.' ? '' : release.path + '/')
  const bytes = await read(prefix + '.anchor/app.yaml')
  check(
    createHash('sha256').update(bytes).digest('hex') === release.manifestDigest,
    'Manifest digest mismatch'
  )
  const manifest = decode(bytes, application)
  check(
    app.id.split('/')[1] === manifest.id && manifest.version === release.version,
    'Manifest identity mismatch'
  )
  check(
    (manifest.defaultProfile ?? manifest.profiles[0]) === release.defaultProfile &&
      manifest.profiles.includes(release.defaultProfile),
    'Manifest default profile mismatch'
  )
  check(new Set(manifest.profiles).size === manifest.profiles.length, 'Duplicate profile ID')
  const compositions = new Map()
  async function compose(path) {
    pathParts(path)
    if (!compositions.has(path)) {
      const value = decode(await read(prefix + path))
      check(
        value?.services && typeof value.services === 'object' && !Array.isArray(value.services),
        'Expected Compose services'
      )
      compositions.set(path, value)
    }
    return compositions.get(path)
  }
  await compose(manifest.compose)
  for (const name of manifest.profiles) {
    const def = decode(await read(prefix + '.anchor/profiles/' + name + '.yaml'), profile)
    check(name === def.id, 'Profile ID mismatch')
    const file = await compose(def.compose)
    for (const input of Object.values(def.inputs ?? {})) {
      if (input.generate) check(input.type === 'secret', 'Only secrets can be generated')
      if (input.generate?.kind === 'supabase') {
        const signer = def.inputs[input.generate.signingKey]
        check(
          !input.when && signer?.type === 'secret' && signer.generate === true && !signer.when,
          'Invalid Supabase signing key'
        )
      }
      check(
        input.type !== 'secret' || !Object.hasOwn(input, 'default'),
        'Secret defaults are forbidden'
      )
    }
    const destinations = new Set()
    for (const dep of Object.values(def.connections ?? {})) {
      check(Object.keys(dep.bindings).length, 'Missing consumer')
      for (const [service, vars] of Object.entries(dep.bindings)) {
        check(
          Object.hasOwn(file.services, service) && Object.keys(vars).length,
          'Unknown or empty consumer'
        )
        for (const [name, output] of Object.entries(vars)) {
          const key = service + '/' + name
          check(
            !destinations.has(key) && !def.services?.[service]?.environment?.[name],
            'Connection conflict'
          )
          destinations.add(key)
          if (output === 'apiKey') check(dep.auth && dep.auth !== 'none', 'Missing authentication')
        }
      }
    }
    for (const spec of Object.values(def.provides ?? {})) {
      check(Object.hasOwn(file.services, spec.service), 'Unknown provider service')
      const origin = def.inputs?.[spec.publicUrl]
      if (spec.publicUrl) check(origin?.type === 'url' && !origin.when, 'Invalid public URL input')
      if (spec.clientKey) {
        const field = def.inputs?.[spec.clientKey]
        check(
          !field?.when && field?.generate?.kind === 'supabase' && field.generate.role === 'anon',
          'Invalid client key'
        )
      }
    }
    for (const route of Object.values(def.routing ?? {})) {
      check(Object.hasOwn(file.services, route.service), 'Unknown route service')
      if (route.originInput) {
        const origin = def.inputs?.[route.originInput]
        check(
          origin?.type === 'url' && !origin.when && route.protocols.includes('https'),
          'Invalid route origin'
        )
      }
    }
    for (const [service, spec] of Object.entries(def.services ?? {})) {
      check(Object.hasOwn(file.services, service), 'Unknown service')
      for (const [key, binding] of Object.entries(spec.environment ?? {})) {
        if (binding.input) check(Object.hasOwn(def.inputs ?? {}, binding.input), 'Unknown input')
        if (
          /password|passwd|secret|token|credential|private_key|api_key|access_key|database_url/i.test(
            key
          )
        )
          check(def.inputs?.[binding.input]?.type === 'secret', 'Use secret inputs for credentials')
      }
      for (const port of spec.ports ?? [])
        if (port.published.input)
          check(def.inputs?.[port.published.input]?.type === 'port', 'Unknown port input')
    }
  }
}

export async function validate(previous, proposal, read = fetchPublic) {
  const before = entries(previous),
    after = entries(proposal)
  for (const [key, old] of before) {
    const next = after.get(key)
    check(next?.repository === old.repository, 'Cannot remove or reassign a package')
    for (const [version, pin] of old.versions) {
      const current = next.versions.get(version)
      check(
        current &&
          ['commit', 'manifestDigest', 'path', 'defaultProfile'].every(
            (k) => current[k] === pin[k]
          ),
        'Cannot change or remove an existing release'
      )
      check(!pin.withdrawn || current.withdrawn, 'Cannot reverse a withdrawal')
    }
  }
  let count = 0
  async function bounded(url) {
    check(++count <= 64, 'More than 64 public files in one submission')
    return read(url)
  }
  for (const [key, app] of after)
    for (const [version, pin] of app.versions) {
      if (!before.get(key)?.versions.has(version)) await inspect(app, pin, bounded)
    }
}

export function reviewMerge({ base, head, parents, changes, mode, size }) {
  check(parents === base + ' ' + head, 'Stale merge. Update the branch and rerun.')
  check(
    changes === 'index.yaml\0' && mode === '100644' && size > 0 && size <= limit,
    'A catalog contribution may only change a regular index.yaml file under 256 KiB.'
  )
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const git = (...args) =>
      execFileSync('git', args, {
        encoding: 'utf8',
        maxBuffer: limit,
        stdio: ['ignore', 'pipe', 'ignore']
      })
    const base = process.env.BASE,
      head = process.env.HEAD_COMMIT,
      ref = 'refs/anchor/proposed'
    check(/^[0-9a-f]{40}$/.test(base) && /^[0-9a-f]{40}$/.test(head), 'Invalid commit ID')
    reviewMerge({
      base,
      head,
      parents: git('show', '-s', '--format=%P', ref).trim(),
      changes: git('diff', '--no-ext-diff', '--name-only', '-z', base, ref),
      mode: git('ls-tree', ref, '--', 'index.yaml').split(' ')[0],
      size: Number(git('cat-file', '-s', ref + ':index.yaml'))
    })
    await validate(readFileSync('index.yaml'), git('cat-file', 'blob', ref + ':index.yaml'))
    console.log('Catalog checks passed. Publisher identity and Docker access still require review.')
  } catch (error) {
    console.error(
      'Catalog validation failed.',
      error instanceof Error ? error.message.replace(/[\r\n]/g, ' ').slice(0, 160) : 'Unknown error'
    )
    process.exitCode = 1
  }
}
