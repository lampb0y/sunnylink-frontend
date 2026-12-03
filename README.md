# sunnylink

Remote management platform for **comma devices running [sunnypilot](https://github.com/sunnypilot/sunnypilot)** - an open-source driver assistance system forked.

## SunnyLink via SunnyConf · 局域网汉化版

This fork uses the original SunnyLink pages, including the dashboard, My Devices, preferences, settings, vehicle, models, and maps. Pair each comma device over its local SunnyConf HTTP API. Chinese is the default interface language. English is available in **Preferences → Language**.

本 fork 沿用原 SunnyLink 的概览、我的设备、偏好设置、参数设置、车型、模型及地图页面。每台 comma 通过自己的 SunnyConf 局域网接口进行配对。界面默认使用简体中文，可在 **偏好设置 → 语言** 切换到英文。新设备参数没有对应译文时会显示设备提供的文案。

1. Install Node.js 22.12+ and run `pnpm install --frozen-lockfile`.
2. Run `pnpm build:offline`. Open `build-offline/SunnyLink-Offline.html` in your browser.
3. Open **My Devices → Pair Device**. Enter your comma's private IP or a resolvable `.local` hostname (port `8765` by default) and its SunnyConf pairing code.

1. 安装 Node.js 22.12 或更新版本，然后运行 `pnpm install --frozen-lockfile`。
2. 运行 `pnpm build:offline`，用浏览器打开 `build-offline/SunnyLink-Offline.html`。
3. 打开 **我的设备 → 配对设备**，输入局域网 IP 或可解析的 `.local` 主机名（默认端口 `8765`），以及设备上设置的 SunnyConf 配对码。

The browser and comma device must share a local network. If your browser refuses LAN access from a local file, serve a copy named `index.html` with a local HTTP server and open that server's root URL. When SunnyConf serves the offline page at its own local HTTP address, the pairing dialog uses that address without scanning the network. For a local file or a separate web server, enter the device address manually if needed. The regular web build retains automatic discovery. Successful pairings are saved in this browser so that a device can be selected and reconnected without typing the code again. The pairing code is never saved.

浏览器与 comma 必须处于同一局域网。若浏览器限制本地文件访问局域网，可将 HTML 的副本命名为 `index.html`，用本机 HTTP 服务打开根地址。SunnyConf 用自己的局域网 HTTP 地址提供离线网页时，配对弹窗直接使用当前网页地址，无需扫描网络。使用本地文件或独立网页服务器时，可手动填写设备地址。常规网页版本仍支持自动发现。配对成功后，当前浏览器会保存设备地址和配对令牌，下次可直接选择设备连接。配对码不会被保存。

The single file contains the application and map region labels. Model and map data downloads are initiated by the comma device and may require internet access there. Availability of device details and operations depends on the installed [SunnyConf daemon](https://github.com/Falseclock/sunnyconf). The region labels come from the [mapd catalogs](https://github.com/pfeiferj/openpilot-mapd).

单文件包含应用与地图地区名称。设备端实际下载模型和地图数据时可能需要互联网。设备详情与操作以已安装的 SunnyConf 服务所提供的接口为准。地区名称来自原地图页使用的 mapd 目录。

### 从 GitHub Packages 获取离线版

推送到 `offline` 分支后，GitHub Actions 构建离线网页并发布到
`ghcr.io/lampb0y/sunnylink-frontend-offline`。使用 `latest` 获取最新构建，
或换成完整 Git 提交 SHA 获取对应版本。Actions 的运行页面也提供可直接下载的 HTML 构建产物。

如包需要认证，先登录 `ghcr.io`。镜像只包含 HTML 文件，可直接提取：

```sh
image=ghcr.io/lampb0y/sunnylink-frontend-offline:latest
docker pull "$image"
container=$(docker create --entrypoint /unused "$image")
docker cp "$container:/SunnyLink-Offline.html" ./SunnyLink-Offline.html
docker rm "$container"
```

## Upstream project reference

The following describes the upstream SunnyLink service and its original deployment.

## What It Is

sunnylink is a web-based control center that allows you to remotely manage comma devices running sunnypilot from anywhere in the world. Configure settings, switch driving models, monitor device status, and backup configurations through a secure, modern interface.

## Technology Stack

- **Framework**: SvelteKit with Svelte 5 (runes)
- **Language**: TypeScript with strict mode
- **Styling**: Tailwind CSS + DaisyUI components
- **Authentication**: Logto SSO integration
- **API**: OpenAPI-generated TypeScript clients
- **PWA**: Progressive Web App with service worker

## Key Features

### Device Management

- Multi-device support with online/offline status monitoring
- Custom device aliasing and organization
- Real-time device communication via websockets
- Device registration, deregistration, and migration

### Remote Settings Configuration

- **Configurable parameters** across 7 categories:
  - **Device**: Core settings (language, units, recording)
  - **Toggles**: Feature switches and experimental modes
  - **Steering**: Advanced steering control (MADS, torque, neural control)
  - **Cruise**: Speed control and adaptive cruise settings
  - **Visuals**: UI customization and display preferences
  - **Developer**: Advanced debugging and development tools
  - **Other**: Navigation, maps, and system settings

### Model Management

- Browse and switch between driving models
- Model metadata display (runner, generation, build time)
- Offroad mode enforcement for safety
- Force offroad option with warnings

### Backup & Migration

- Complete device settings backup as JSON
- Settings migration between devices
- Progress tracking for all operations

## Quick Start

```bash
# Install dependencies
pnpm install

# Start development server
pnpm dev

# Build for production
pnpm build

# Run type checking
pnpm check

# Run tests
pnpm test

# Run tests with coverage
pnpm test:coverage
```

## Code Coverage

This project uses Vitest for code coverage reporting. Coverage is automatically generated in all GitHub Actions workflows:

- **Pull Requests**: Coverage reports are posted as PR comments and added to the Actions summary
- **Main Branch**: Coverage reports are included in the deployment workflow
- **Local Development**: Run `pnpm test:coverage` to generate coverage locally

Coverage reports include:

- Percentage summary (statements, branches, functions, lines)
- Per-file/module breakdown (download artifacts from GitHub Actions)
- HTML report for detailed analysis (available in `coverage/index.html` after running locally)

The coverage tool is configured to be non-blocking by default (0% thresholds), but can be adjusted in `vite.config.ts` if stricter requirements are needed.

## Project Structure

```
src/
├── routes/           # SvelteKit pages and layouts
├── components/       # Reusable UI components
├── lib/
│   ├── api/         # OpenAPI client wrappers and device functions
│   ├── stores/      # Svelte reactive state
│   ├── types/       # TypeScript type definitions
│   └── utils/       # Utility functions
└── sunnylink/       # API schemas (v0, v1)
```

## Development

- Uses Svelte 5 runes (`$state`, `$derived`, `$effect`) for reactive state management
- OpenAPI schemas in `sunnylink/` directory with custom client wrappers
- Prettier with tabs, single quotes, 100 char width
- Dark theme with responsive design for mobile and desktop
