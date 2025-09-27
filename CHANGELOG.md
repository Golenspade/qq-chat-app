# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]
### Added
- **Deployment**: Complete Nginx reverse proxy configuration for production deployment
  - Nginx configuration files for WebSocket proxy, API routing, and static file serving
  - Docker Compose setup with application container, Nginx proxy, and SSL certificate management
  - Automated deployment script (`deploy.sh`) for one-click production deployment
  - SSL certificate management script (`ssl-setup.sh`) for Let's Encrypt certificate handling
  - Comprehensive testing script (`test-proxy.sh`) for deployment validation
  - Quick start script (`quick-start.sh`) for local development and testing environments
  - Production environment configuration template with security settings

### Changed
- **API Documentation**: Updated `docs/API.md` to include multi-environment base URLs
  - Added development, production, and local testing environment configurations
  - Updated WebSocket connection URLs for different deployment scenarios
  - Added static file access paths for each environment
  - Included rate limiting information for production environment
- **Project Documentation**: Enhanced `README.md` with comprehensive deployment guide
  - Added quick deployment instructions for production environment
  - Included manual deployment steps and architecture documentation
  - Added deployment management commands and troubleshooting guide

### Security
- **Production Deployment**: Implemented comprehensive security measures
  - Rate limiting for API calls (10 req/s) and file uploads (2 req/s)
  - SSL/TLS encryption with Let's Encrypt certificates
  - Security headers (HSTS, X-Frame-Options, CSP, etc.)
  - Secure file upload restrictions and execution prevention

### Infrastructure
- **Reverse Proxy Architecture**: Established production-ready proxy configuration
  - WebSocket support for Socket.IO real-time communication
  - Optimized file upload handling with streaming and timeout configuration
  - Static file caching and Gzip compression for performance
  - Health check endpoints and monitoring capabilities

### Fixed
- **Configuration Consistency**: Resolved port and URL configuration mismatches
  - Fixed frontend API base URL to match backend port (3000)
  - Standardized email service URLs to use consistent client URL (5173)
  - Updated CORS configuration to support multiple environments (dev, proxy, production)
- **Environment Configuration**: Added comprehensive environment variable support
  - Created `.env.development`, `.env.production`, and `.env.local` templates for frontend
  - Enhanced backend CORS to automatically support proxy and production domains
  - Added detailed configuration documentation in API.md

## [1.0.1] - 2025-09-26
### Changed
- **Client**: Refactored the API client (`packages/client/src/renderer/utils/api.ts`) to use the `VITE_API_URL` environment variable for the backend REST API URL. This allows for easier configuration when connecting to a server on a different machine. The default URL has also been corrected to `http://localhost:3001/api` to match the server's configuration.
- **Docs**: Updated `README.md`, `DEVELOPMENT.md`, and `API.md` to reflect the new `VITE_API_URL` configuration, correct default port numbers, and add a Chinese translation to the development guide. Audited and updated the `technical-debt.md` file to reflect the current status of fixed issues.

## [2025-09-24]
### Added
- Private chat bubbles revamped: correct left/right alignment, colors, dark mode, small-window scroll safety
- Received bubble uses beige theme (light: bg-amber-50 text-gray-800; dark: bg-stone-800 text-gray-100)
- Image/file message rendering refined: responsive images, unified file card style
- Reply/forward preview strip above bubble; withdrawn message displays as `[已撤回]`
- HTTP-sent messages are now broadcasted via Socket.IO so recipients update in real time
- Global scroll and layout fixes for small windows (App.vue/Login.vue/Register.vue/globals.css)
- Input component now supports v-model; registration flow restored
- Friends: auto-send greeting message upon accepting friend request to create session

### Fixed
- Upload FormData now sent without forcing JSON headers to avoid 413/400
- Helmet CORP configured to allow cross-origin resource loading from client (images/files)
- Button component props (variant/size) warnings resolved; register button clickable
- Message list spacing/time separators dark-mode variants; timestamp position unified
- Electron dev: ensured DevTools in dev and improved usability

### Changed
- Register: suggestion password no longer auto-syncs to confirm, avoiding accidental instant sign-up
- Message bubbles use `.message-bubble` global class; Tailwind classes consolidated

