# QQ Chat App Production Dockerfile
FROM node:18-alpine AS builder

# 设置工作目录
WORKDIR /app

# 复制 package 文件
COPY package*.json ./
COPY packages/server/package*.json ./packages/server/
COPY packages/shared/package*.json ./packages/shared/

# 安装依赖
RUN npm ci --only=production && npm cache clean --force

# 复制源代码
COPY packages/server ./packages/server
COPY packages/shared ./packages/shared

# 构建应用
WORKDIR /app/packages/server
RUN npm run build

# 生产镜像
FROM node:18-alpine AS production

# 安装系统依赖
RUN apk add --no-cache \
    curl \
    sqlite \
    tzdata

# 创建应用用户
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# 设置工作目录
WORKDIR /app

# 从构建阶段复制文件
COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nodejs:nodejs /app/packages/server/node_modules ./packages/server/node_modules
COPY --from=builder --chown=nodejs:nodejs /app/packages/server/dist ./packages/server/dist
COPY --from=builder --chown=nodejs:nodejs /app/packages/server/package*.json ./packages/server/
COPY --from=builder --chown=nodejs:nodejs /app/packages/shared ./packages/shared

# 创建必要目录
RUN mkdir -p /app/data /app/uploads /app/logs && \
    chown -R nodejs:nodejs /app

# 设置环境变量
ENV NODE_ENV=production \
    PORT=3000 \
    TZ=Asia/Shanghai

# 切换到应用用户
USER nodejs

# 暴露端口
EXPOSE 3000

# 健康检查
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:3000/health || exit 1

# 启动应用
WORKDIR /app/packages/server
CMD ["node", "dist/index.js"]