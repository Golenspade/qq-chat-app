#!/bin/bash

echo "🚀 启动 QQ Chat 开发环境"

# 检查是否安装了依赖
if [ ! -d "node_modules" ]; then
    echo "📦 安装依赖..."
    npm run install:all
fi

# 启动开发服务器
echo "🔥 启动开发服务器..."
npm run dev
