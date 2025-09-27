/*
 Simple smoke test for messaging MVP:
 - Wait for /health OK
 - Register Alice and Bob
 - Alice -> friend request Bob, Bob accepts
 - Alice sends a message to Bob
 - Bob fetches history with Alice and verifies the message
*/

const baseUrl = 'http://localhost:3000/api'

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)) }

async function waitHealth(timeoutMs = 60000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch('http://localhost:3000/health')
      if (res.ok) {
        const j = await res.json()
        if (j && j.status === 'ok') return true
      }
    } catch (e) {
      // ignore
    }
    await sleep(1000)
  }
  return false
}

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = {}
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json'
  if (token) headers['Authorization'] = `Bearer ${token}`
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  return { ok: res.ok, status: res.status, json }
}

async function main() {
  console.log('Waiting for server health...')
  const healthy = await waitHealth()
  if (!healthy) {
    console.error('Health check failed')
    process.exit(1)
  }
  console.log('Server healthy')

  const ts = Date.now()
  const alice = { username: `alice_${ts}`, password: 'Qa!7xG2pZ@2025', nickname: 'Alice' }
  const bob   = { username: `bob_${ts}`,   password: 'Qa!7xG2pZ@2025', nickname: 'Bob' }

  // Register Alice
  let r = await request('/auth/register', { method: 'POST', body: alice })
  if (!r.ok || !r.json.success) {
    console.error('Register Alice failed', r)
    process.exit(1)
  }
  const aliceId = r.json.data.user.id
  const aliceToken = r.json.data.accessToken
  console.log('Alice ID:', aliceId)

  // Register Bob
  r = await request('/auth/register', { method: 'POST', body: bob })
  if (!r.ok || !r.json.success) {
    console.error('Register Bob failed', r)
    process.exit(1)
  }
  const bobId = r.json.data.user.id
  const bobToken = r.json.data.accessToken
  console.log('Bob ID:', bobId)

  // Alice sends friend request to Bob
  r = await request('/friends/request', {
    method: 'POST',
    body: { friendId: bobId },
    token: aliceToken,
  })
  if (!r.ok || !r.json.success) {
    console.error('Friend request failed', r)
    process.exit(1)
  }

  // Bob fetches requests
  r = await request('/friends/requests', { token: bobToken })
  if (!r.ok || !r.json.success || !Array.isArray(r.json.data) || r.json.data.length === 0) {
    console.error('Fetch friend requests failed or empty', r)
    process.exit(1)
  }
  const friendshipId = r.json.data[0].id

  // Bob accepts
  r = await request(`/friends/request/${friendshipId}/handle`, {
    method: 'POST',
    body: { accept: true },
    token: bobToken,
  })
  if (!r.ok || !r.json.success) {
    console.error('Accept friend request failed', r)
    process.exit(1)
  }

  // Alice sends a message to Bob
  const text = `Hello from Alice at ${ts}`
  r = await request('/messages', {
    method: 'POST',
    token: aliceToken,
    body: { toUserId: bobId, content: text, messageType: 1 },
  })
  if (!r.ok || !r.json.success) {
    console.error('Send message failed', r)
    process.exit(1)
  }
  const messageId = r.json.data.id
  console.log('Message ID:', messageId)

  // Bob fetches private messages with Alice
  r = await request(`/messages/private/${aliceId}`, { token: bobToken })
  if (!r.ok || !r.json.success || !Array.isArray(r.json.data)) {
    console.error('Fetch private messages failed', r)
    process.exit(1)
  }
  const found = r.json.data.some(m => m.content && m.content.includes(text))
  console.log('Message found:', found)

  if (found) {
    console.log('RESULT: PASS')
    process.exit(0)
  } else {
    console.log('RESULT: FAIL')
    process.exit(2)
  }
}

main().catch(err => { console.error('Smoke test error:', err); process.exit(1) })

