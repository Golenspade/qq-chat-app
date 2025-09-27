# QQ Chat App API Reference

## Base URLs

### Development Environment
- Base URL: `http://localhost:3000/api`
- Health Check: `GET http://localhost:3000/health` -> `{ status: "ok", timestamp }`
- WebSocket: `ws://localhost:3000/socket.io/`

### Production Environment (with Nginx Proxy)
- Base URL: `https://your-domain.com/api`
- Health Check: `GET https://your-domain.com/health` -> `{ status: "ok", timestamp }`
- WebSocket: `wss://your-domain.com/socket.io/`

### Local Testing with Proxy
- Base URL: `http://localhost:8080/api`
- Health Check: `GET http://localhost:8080/health` -> `{ status: "ok", timestamp }`
- WebSocket: `ws://localhost:8080/socket.io/`

## Authentication & Response Format

Auth: Bearer `<accessToken>` in Authorization header, unless noted.
All responses follow: `{ success: boolean, data?, message?, error? }`.

## Auth
- POST /auth/register
  - body: { username, password, nickname, email? }
  - 201 -> { user, accessToken, refreshToken, expiresIn, refreshExpiresIn, token }
- POST /auth/login
  - body: { username, password }
  - 200 -> same as register
- POST /auth/logout
  - 200 -> { message }
- POST /auth/logout-all
  - 200 -> { message }
- GET /auth/me
  - 200 -> user
- POST /auth/refresh
  - body: { refreshToken }
  - 200 -> { accessToken, refreshToken, expiresIn, refreshExpiresIn, token }
- GET /auth/token/status
  - 200 -> { userId, username, remainingTime, isExpiringSoon, expiresAt }
- POST /auth/forgot-password
  - body: { email }
  - 200 -> { message }
- POST /auth/reset-password
  - body: { token, newPassword }
  - 200 -> { message }
- GET /auth/verify-reset-token/:token
  - 200 -> { email, username }
- POST /auth/send-verification-email
  - 200 -> { message }
- POST /auth/resend-verification-email
  - 200 -> { message }
- POST /auth/verify-email
  - body: { token }
  - 200 -> { message, user }

## Users
- GET /users/:id
  - 200 -> user
- GET /users/search/:query
  - 200 -> user[]
- PATCH /users/status
  - body: { status: 0|1|2|3 } (OFFLINE/ONLINE/AWAY/BUSY)
  - 200 -> { message }
- PATCH /users/profile
  - body: { nickname?, avatar? }
  - 200 -> updated user

## Friends
- GET /friends
  - 200 -> Friendship[]
- GET /friends/requests
  - 200 -> Friendship[] (pending)
- POST /friends/request
  - body: { friendId, message?, groupName?, verificationAnswer? }
  - 201 -> Friendship
- POST /friends/request/:id/handle
  - body: { accept: boolean, groupName? }
  - 200 -> { message } or Friendship
- DELETE /friends/:id
  - 200 -> { message }
- PATCH /friends/:id/group
  - body: { groupName }
  - 200 -> { message }
- GET /friends/groups
  - 200 -> string[] (group names)
- PUT /friends/remark
  - body: { friendId, remark }
  - 200 -> { message }
- PUT /friends/group
  - body: { friendId, groupName }
  - 200 -> { message }
- POST /friends/block/:friendId
  - 200 -> { message }
- POST /friends/unblock/:friendId
  - 200 -> { message }
- GET /friends/blocked
  - 200 -> User[]
- POST /friends/batch
  - body: { friendIds: number[], operation: 'delete'|'move_group'|'block', groupName? }
  - 200 -> { message }
- POST /friends/verification
  - body: { question, answer }
  - 200 -> { message, ... }
- GET /friends/verification/:userId
  - 200 -> { id, userId, question, ... } | null
- DELETE /friends/verification
  - 200 -> { message }
- GET /friends/recommendations
  - 200 -> FriendRecommendation[]
- POST /friends/recommendations/dismiss
  - body: { recommendationId }
  - 200 -> { message }
- POST /friends/contacts/import
  - body: { contacts: { name, phone?, email?, qq? }[] }
  - 200 -> imported contacts
- GET /friends/contacts
  - 200 -> UserContact[]
- GET /friends/contacts/registered
  - 200 -> User[]
- POST /friends/search
  - body: { query, searchType: 'username'|'qq'|'email'|'phone' }
  - 200 -> User[]

## Groups
- POST /groups
  - body: { name, description?, avatar? }
  - 201 -> Group
- GET /groups
  - 200 -> Group[] (joined)
- GET /groups/:id
  - 200 -> Group (with members)
- POST /groups/:id/join
  - 200 -> GroupMember
- POST /groups/:id/leave
  - 200 -> { message }
- POST /groups/:id/invite
  - body: { userIds: number[] }
  - 200 -> { data: { userId, success, data?, error? }[] }
- DELETE /groups/:id/members/:userId
  - 200 -> { message } (owner/admin only)

## Group Management
- GET /group-management/:groupId/settings
  - 200 -> GroupSettings
- PUT /group-management/:groupId/settings
  - body: UpdateGroupSettingsRequest
  - 200 -> GroupSettings
- PUT /group-management/:groupId/info
  - body: { name?, description?, avatar? }
  - 200 -> Group
- PUT /group-management/:groupId/announcement
  - body: { announcement }
  - 200 -> GroupSettings
- DELETE /group-management/:groupId/announcement
  - 200 -> { message, data }
- POST /group-management/:groupId/transfer-ownership
  - body: { newOwnerId, reason? }
  - 200 -> { message }
- DELETE /group-management/:groupId
  - body: { reason?, notifyMembers? }
  - 200 -> { message }
- GET /group-management/:groupId/stats
  - 200 -> { ...stats }
- GET /group-management/:groupId/logs?limit=&offset=
  - 200 -> logs[] (owner/admin only)

## Messages
- GET /messages/sessions
  - 200 -> ChatSession[] (private sessions for now)
- GET /messages/private/:userId?limit=&before=
  - 200 -> Message[]
- GET /messages/group/:groupId?limit=&before=
  - 200 -> Message[]
- POST /messages
  - body: { toUserId? | groupId?, content, messageType?, fileUrl?, fileName?, fileSize?, replyToId?, mentionedUserIds? }
  - 201 -> Message (also broadcasts message:receive)
- PATCH /messages/read
  - body: { messageIds: number[] }
  - 200 -> { message }
- GET /messages/unread-count?fromUserId=
  - 200 -> { count }
- DELETE /messages/:id
  - 200 -> { message }
- POST /messages/:messageId/recall
  - body: { reason? }
  - 200 -> { message }
- POST /messages/:messageId/forward
  - body: { toUserIds?: number[], groupIds?: number[], content?: string }
  - 200 -> Message[]
- GET /messages/search?keyword=&sessionType=&sessionId=&startDate=&endDate=&messageType=&limit=&offset=
  - 200 -> { messages, total, hasMore }
- GET /messages/:messageId/details
  - 200 -> Message (with reply/forward relations)

## Uploads
- POST /upload/avatar
  - form-data: avatar: File (<= 5 MB; jpeg/png/gif/webp)
  - 200 -> { avatarUrl, user }
- POST /upload/file
  - form-data: file: File (<= 50 MB; common types allowed)
  - 200 -> { filename, originalName, fileUrl, size, mimetype, formattedSize }
- DELETE /upload/file/:filename?type=file|avatar
  - 200 -> { message }
- GET /upload/file/:filename/info?type=file|avatar
  - 200 -> { filename, size?, formattedSize?, url }

## Static File Access

### Development Environment
- Avatars: `GET http://localhost:3000/uploads/avatars/:filename`
- Files: `GET http://localhost:3000/uploads/files/:filename`

### Production Environment (with Nginx Proxy)
- Avatars: `GET https://your-domain.com/uploads/avatars/:filename`
- Files: `GET https://your-domain.com/uploads/files/:filename`

### Local Testing with Proxy
- Avatars: `GET http://localhost:8080/uploads/avatars/:filename`
- Files: `GET http://localhost:8080/uploads/files/:filename`

## Socket.IO Real-time Communication

### Connection URLs
- **Development**: `ws://localhost:3000/socket.io/`
- **Production**: `wss://your-domain.com/socket.io/`
- **Local Testing**: `ws://localhost:8080/socket.io/`

### Authentication
```javascript
// Connect with token authentication
const socket = io('wss://your-domain.com', {
  auth: { token: '<accessToken>' }
});
```

### Rate Limiting (Production Environment)
- Chat events: 10 requests/second (burst: 20)
- File uploads: 2 requests/second (burst: 5)
- API calls: 10 requests/second (burst: 30)

## 环境配置说明

### 前端环境变量配置

在 `packages/client/` 目录下，需要根据不同环境配置环境变量文件：

#### 开发环境 (`.env.development`)
```env
VITE_API_URL=http://localhost:3000/api
VITE_WS_URL=ws://localhost:3000/socket.io/
```

#### 生产环境 (`.env.production`)
```env
VITE_API_URL=https://your-domain.com/api
VITE_WS_URL=wss://your-domain.com/socket.io/
```

#### 本地代理测试 (`.env.local`)
```env
VITE_API_URL=http://localhost:8080/api
VITE_WS_URL=ws://localhost:8080/socket.io/
```

### 后端CORS配置

后端自动支持以下来源：
- `http://localhost:5173` (前端开发服务器)
- `http://localhost:8080` (本地nginx代理)
- `https://your-domain.com` (生产环境)
- `https://www.your-domain.com` (生产环境www子域名)

### 重要配置说明

1. **API端口统一性**：前端默认调用后端的3000端口，确保与后端配置一致
2. **邮件URL配置**：密码重置和邮箱验证链接都统一使用5173端口（前端开发端口）
3. **Socket.IO连接**：支持HTTP/HTTPS自动适配，生产环境使用WSS安全连接

Client -> Server
- message:send { toUserId?, groupId?, content, messageType }
- message:typing { toUserId? | groupId?, isTyping }
- message:read { messageIds: number[] }
- user:changeStatus { status }
- chat:join targetUserId
- chat:leave targetUserId
- room:join roomId (e.g., group_123)
- room:leave roomId
- friend:sendRequest { friendId, message? }
- friend:requestHandled { friendId, accepted }
- friend:removed { friendId }
- friend:blocked { friendId }

Server -> Client
- message:sent Message
- message:receive Message
- message:error { error }
- message:typing:start TypingData
- message:typing:stop TypingData
- message:read { messageId, readBy, readAt }
- message:read:success { messageIds }
- user:online { userId, status, lastOnlineAt }
- user:offline { userId, status, lastOnlineAt }
- user:statusChanged { userId, status, lastOnlineAt }
- friend:requestReceived { fromUserId, fromUsername, message?, timestamp }
- friend:requestResult { fromUserId, fromUsername, accepted, timestamp }
- friend:added { userId, username?, timestamp }
- friend:removed { fromUserId, fromUsername, timestamp }
- friend:blocked { fromUserId, timestamp }

## Conventions
- Authorization: Bearer <accessToken>
- JSON body unless specified; FormData for uploads (do NOT set Content-Type manually in the client; browser sets boundaries).
- Pagination for messages: use limit and before (message id) for backward pagination.
- Error handling: non-2xx -> { success:false, error }

