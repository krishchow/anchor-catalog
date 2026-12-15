// Print once to a private terminal. Never commit or log these credentials.
import { createHmac, randomBytes } from 'node:crypto'
const jwt = randomBytes(32).toString('hex')
const encode = obj => Buffer.from(JSON.stringify(obj)).toString('base64url')
const iat = Math.floor(Date.now() / 1000)
function sign(role) {
  const data = encode({ alg: 'HS256', typ: 'JWT' }) + '.' +
    encode({ role, iss: 'supabase', iat, exp: iat + 5 * 365 * 86400 })
  return data + '.' + createHmac('sha256', jwt).update(data).digest('base64url')
}
console.log(JSON.stringify({
  jwt, anon: sign('anon'), serviceRole: sign('service_role'),
  realtimeKey: randomBytes(12).toString('base64url'),
  vaultKey: randomBytes(24).toString('base64url'),
  secretBase: randomBytes(64).toString('hex')
}, null, 2))
