# Development Notes

This document summarizes key development notes and day-to-day workflows.

## Run

- Start server (dev):
  - `npm run dev:server`
- Start client (Electron dev):
  - `npm run electron:dev --workspace=packages/client`
- Start both (vite renderer + server):
  - `npm run dev`

## Electron DevTools
- macOS: Cmd + Option + I
- Windows/Linux: Ctrl + Shift + I
- Optionally configure main process to auto-open DevTools in dev.

## Cache / Auth Tokens (Dev)
- Renderer tokens live in localStorage keys: `accessToken`, `refreshToken`, `auth_token`, `tokenExpiresAt`.
  - Clear by opening DevTools > Application > Local Storage, or programmatically via `localStorage.clear()`.
- Electron app cache (userData) can be wiped by deleting the app's userData directory (macOS example):
  - `~/Library/Application Support/<YourAppName>`
  - Only do this in development; it removes all app-level persisted data.

## File Upload & Messages
- FormData must NOT set `Content-Type` manually; the request layer auto-removes JSON headers for FormData.
- Server allows up to 50MB per file (multer config). If using a reverse proxy, set `client_max_body_size 50m`.
- After an HTTP message is created, server now broadcasts `message:receive` via Socket.IO to recipients (private/group), ensuring real-time updates.
- Static files are served from `/uploads/...`; Helmet is configured with `crossOriginResourcePolicy: cross-origin` for development.

## Chat UI Guidelines
- Message bubbles:
  - Sent (me): right, `bg-primary text-primary-foreground`
  - Received (peer): left, beige theme (light: `bg-amber-50 text-gray-800`; dark: `bg-stone-800 text-gray-100`)
- Use `.message-bubble` global class for spacing/rounded/max-width.
- Text wrapping: `break-words` (and `break-all` fallback for very long URLs).
- Timestamps: small, gray, below bubble, aligned with side.
- Images: responsive, `object-contain`, within bubble max width.
- Files: unified card style with icon, filename, size, and download button.

## Known Dev Tips
- If you see cross-origin image loading errors in dev, ensure the server is restarted so Helmet settings apply.
- If `/api/auth/me` returns 401, tokens may be expired; log out and log back in.

## Networking
- **Connecting to a Remote Server**: The client's REST API endpoint can be configured via the `VITE_API_URL` environment variable. This is useful for testing on a local network.
  - **Example**: `VITE_API_URL=http://192.168.1.10:3001/api npm run dev:client`
- **Note**: This currently only applies to HTTP requests. The real-time Socket.IO connection URL may need to be configured separately.

## Roadmap (Next)
- LAN & Public Network modes:
  - Fully externalize all server URLs (including Socket.IO) via environment variables.
  - Reverse proxy (Nginx/Caddy) with HTTPS, WebSocket passthrough, and proper body size limits.
  - Optional discovery/peer presence for LAN.
- Messaging enhancements:
  - Upload progress/cancel, retry logic
  - Recall/forward, mentions preview
  - Typing indicators polishing, read receipts
- Docs:
  - Keep README and CHANGELOG updated alongside feature work.

---

# 开发笔记 (中文版)

本文档总结了关键的开发说明和日常工作流程。

## 运行

- 启动服务端 (开发模式):
  - `npm run dev:server`
- 启动客户端 (Electron 开发模式):
  - `npm run electron:dev --workspace=packages/client`
- 同时启动 (Vite 渲染器 + 服务端):
  - `npm run dev`

## Electron 开发者工具

- macOS: Cmd + Option + I
- Windows/Linux: Ctrl + Shift + I
- (可选) 可配置主进程在开发模式下自动打开开发者工具。

## 缓存 / 认证令牌 (开发)

- 渲染器进程的令牌存储在 localStorage 中，键为: `accessToken`, `refreshToken`, `auth_token`, `tokenExpiresAt`。
  - 清除方法：打开开发者工具 > Application > Local Storage，或通过 `localStorage.clear()` 以编程方式清除。
- Electron 应用缓存 (userData) 可以通过删除应用的 userData 目录来清除 (macOS 示例):
  - `~/Library/Application Support/<YourAppName>`
  - 仅限在开发环境执行此操作；这将移除所有应用级别的持久化数据。

## 文件上传与消息

- FormData 不能手动设置 `Content-Type`；请求层会自动为 FormData 移除 JSON 相关的头信息。
- 服务器允许每个文件最大 50MB (multer 配置)。如果使用反向代理，需设置 `client_max_body_size 50m`。
- HTTP 消息创建后，服务器现在会通过 Socket.IO 向接收者（私聊/群组）广播 `message:receive` 事件，确保实时更新。
- 静态文件从 `/uploads/...` 提供；为便于开发，Helmet 配置了 `crossOriginResourcePolicy: cross-origin`。

## 聊天界面指南

- 消息气泡:
  - 发送 (我): 右侧, `bg-primary text-primary-foreground`
  - 接收 (对方): 左侧, 米色主题 (亮色: `bg-amber-50 text-gray-800`; 暗色: `bg-stone-800 text-gray-100`)
- 使用 `.message-bubble` 全局 class 来控制间距、圆角和最大宽度。
- 文本换行: `break-words` (对于超长 URL，可回退使用 `break-all`)。
- 时间戳: 小号、灰色字体，位于气泡下方，与其边缘对齐。
- 图片: 响应式，`object-contain`，在气泡最大宽度内。
- 文件: 统一的卡片样式，包含图标、文件名、大小和下载按钮。

## 已知开发技巧

- 如果在开发中遇到跨域图片加载错误，请确保重启服务器以使 Helmet 配置生效。
- 如果 `/api/auth/me` 返回 401，可能是令牌已过期；请退出并重新登录。

## 网络

- **连接到远程服务器**: 客户端的 REST API 端点可以通过 `VITE_API_URL` 环境变量进行配置。这对于在局域网中测试非常有用。
  - **示例**: `VITE_API_URL=http://192.168.1.10:3001/api npm run dev:client`
- **注意**: 目前这仅适用于 HTTP 请求。实时的 Socket.IO 连接 URL 可能需要单独配置。

## 后续路线图

- 局域网与公网模式:
  - 将所有服务器 URL (包括 Socket.IO) 完全外部化，通过环境变量配置。
  - 使用反向代理 (Nginx/Caddy) 支持 HTTPS、WebSocket 传递，并设置合适的主体大小限制。
  - (可选) 为局域网添加发现/对等节点在线状态功能。
- 消息功能增强:
  - 上传进度/取消、重试逻辑
  - 撤回/转发、提及预览
  - “正在输入”指示器优化、已读回执
- 文档:
  - 在功能开发的同时，保持 README 和 CHANGELOG 的更新。