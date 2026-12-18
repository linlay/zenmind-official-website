# ZenMind Website

ZenMind 官网前端仓库，用于构建并发布 `www.zenmind.cc` 的双语官网。

## 1. 项目定位

`website` 只负责官网前端展示和登录 UI。真实认证 API 由同级 `../server` 项目提供。

当前职责边界：

- 官网首页与 Desktop 下载入口展示
- 中英文双语路由
- 文档、新闻、市场页面
- GitHub 与官方 deploy 入口引导
- `/login` 统一认证入口 UI
- `/admin` 和 `/en/admin` 更新清单管理 UI

不负责的内容：

- `/install/*.sh` 脚本源码维护
- release manifest / index 生成
- 服务器发布脚本与 release 编排
- Go App Server 认证实现
- MySQL 用户与会话存储
- 后端与 MySQL 的 Compose 编排

后端实现位于同级 `../server` 项目。

## 2. 本地开发

### 前置要求

- Node.js 20+
- npm 10+

### 启动开发环境

```bash
npm install
npm run dev
```

### 测试与生产构建

```bash
npm test
npm run build
```

构建产物输出到 `dist/`。

登录页默认通过 `VITE_API_BASE=/api` 调用后端。开发时 Vite 把 API 和 OIDC 请求代理到 `http://localhost:8080`，可用 `DEV_API_UPSTREAM` 覆盖。容器内 Nginx 使用 `OFFICIAL_SERVER_UPSTREAM`。邮箱密码、Google、邮箱验证码和 Desktop Broker 均走官网第一方认证。`/api/auth/sso/session` 保留 authentik 回滚桥。

生产 canonical host 是 `www.zenmind.cc`。裸域 `zenmind.cc` 只作为入口保留，nginx 会用 `308` 跳转到 `https://www.zenmind.cc$request_uri`，使 host-only Session Cookie 和 OIDC Issuer 始终保持单一来源。

### 容器部署

官网容器使用项目内 `compose.yml` 部署。它会加入外部专用网络 `zenmind-official-net`，需要先创建一次：

```bash
docker network create zenmind-official-net
docker compose up --build
```

默认暴露 `80:80`，可通过 `WEBSITE_PORT` 覆盖宿主机端口：

```bash
WEBSITE_PORT=8081 docker compose up --build
```

兼容观察期需要设置 `SSO_BRIDGE_TOKEN`，并与后端服务的同名变量保持一致。如果 authentik outpost 不在默认的 `http://authentik-server:9000`，通过 `AUTHENTIK_OUTPOST_UPSTREAM` 覆盖。稳定观察结束并关闭回滚桥后，应从 compose 和 nginx 一并删除这些变量与路由：

```bash
SSO_BRIDGE_TOKEN=<shared-secret> AUTHENTIK_OUTPOST_UPSTREAM=http://authentik-server:9000 docker compose up --build
```

生产 canonical host 与裸域跳转通过 `SITE_PUBLIC_SCHEME`、`SITE_CANONICAL_HOST`、`SITE_REDIRECT_HOST` 配置。部署参数见 [.env.example](.env.example)。修改 Nginx 环境变量后重建容器即可。

- `OFFICIAL_NETWORK` 与后端保持一致。`OFFICIAL_SERVER_NAME` 指定后端容器名，默认按 8080 端口访问，也可以直接设置 `OFFICIAL_SERVER_UPSTREAM`。官网镜像名和容器名可用 `WEBSITE_IMAGE`、`OFFICIAL_WEBSITE_NAME` 覆盖。
- `SSO_HEADER_PREFIX` 要与后端 `configs/brand.yaml` 的 `header_prefix` 或其环境覆盖值一致。
- `MARKET_SERVER_URL` 供 npm 和 artifacts 直连，需与后端 Market 服务地址对应。`MARKET_WEBSITE_UPSTREAM` 指定市场页面服务。上游地址都使用带协议的源地址，末尾不加斜杠。

## 3. 当前路由

中文：

- `/`
- `/download`
- `/documents`
- `/news`
- `/login`

English:

- `/en`
- `/en/download`
- `/en/documents`
- `/en/news`
- `/en/login`

市场入口由官网 Nginx 挂载到独立市场站：

- `/market/`
- `/market/?lang=en`
- `/market/api/*` 先进入官网 Cookie/JWT 网关
- `/market/npm/*` 与 `/market/artifacts/*` 公开直连 Market 服务

## 4. 内容与数据维护

当前前端事实源集中在以下文件：

- [src/content/site.js](src/content/site.js) 统一维护 JS 品牌名、仓库地址、Logo、favicon 和浏览器偏好键。只改展示名时保留 `namespace`，已有主题偏好和平台覆盖键会继续生效。更改前端配置后运行 `npm run build`。后端的品牌文件独立生效。
- `site.js` 的 `externalLoginPath` 默认指向 Google 登录入口，路径相对于 `VITE_API_BASE`。只使用站内登录时，将其设为空字符串并重新构建。登录失败页会显示后端返回的错误码。
- `src/content/zh.js` 和 `en.js` 的中英文文案引用 `brand.name`。Vite 根据中文首页 SEO 生成默认 HTML，React 加载后按页面和语言更新元数据。静态错误页、首屏内联主题脚本和图片单独维护。
- `src/content/routes.js` 和 `links.js` 分别维护站内路由与外链。文档卡片只为已有目标渲染链接。
- [src/content/installers.js](src/content/installers.js) 维护可下载平台、规划中平台、识别规则、图标及双语安装说明。新增下载平台时，将平台键与后端 `release.installer_keys` 对齐。
- `src/app/App.jsx` 和 `src/app/routes.jsx` 维护页面结构与路由注册。
- `src/styles.css`
  - 维护字体、配色、布局、响应式与动效

安装入口策略：

- 下载页展示 Windows、macOS 和规划中的 Linux、iOS、Android
- macOS 与 Windows 的当前版本、下载地址、文件大小和校验值来自后端 `GET /api/installers`
- 首页与下载页复用同一份动态 installer catalog
- 官网只展示下载入口与说明，不再把安装脚本作为仓库产物维护

## 5. 与 zenmind-deploy 的关系

官网与部署仓库的协作方式如下：

- `website` 负责公开页面、品牌表达和登录 UI
- `server` 负责认证 API、用户与会话存储
- `website` 与 `server` 各自提供项目内 `compose.yml`，并通过 `zenmind-official-net` 联通
- `zenmind-deploy` 负责安装脚本生成、release 产物和更上层的发布编排
- 当安装入口或 deploy 流程变化时，官网只需要更新文案与链接常量

当前代码中为 deploy 预留了统一入口：

- `externalLinks.deployDocs`
- `externalLinks.deployRepo`

如果后续 deploy 的公开入口地址变化，只需修改 `src/content/links.js` 中对应常量。

## 6. 开发约定

- 新增或修改官网文案时，优先更新 `src/content/` 下对应的双语文件
- 保持首页主导的信息结构，不再恢复独立 `Architecture` 页面
- 官网只负责说明、引导、登录 UI 与官网容器入口；后端与发布脚本不要带回本仓库
- 动效需兼容 `prefers-reduced-motion`
- 修改页面后至少执行一次 `npm run build`

## 7. 验证建议

发布前建议检查：

```bash
npm run build
docker compose config
```

确认：

- 中英文 10 个页面入口可构建
- 首页首屏能直接看到 Desktop 下载入口
- `/login` 登录 UI 构建通过，并只依赖 `VITE_API_BASE`

# zenmind-website

## Admin 更新清单

管理员登录后，在 `/admin`（英文 `/en/admin`）的“更新清单”区域新增、编辑、启停命名清单，例如 `desktop-latest.json` 和 `desktop-beta.json`。每个名称对应 `/api/updates/{name}`，名称创建后不可修改。

编辑器维护说明、启用状态和完整 Desktop manifest JSON；保存已启用清单立即生效。真实安装包须提前上传，界面不上传文件或代算 hash。保存失败保留草稿；修订冲突应先复制草稿再重新加载。历史区显示最近 20 次修改，可载入编辑器后另存为新修订。停用清单的公开地址返回 404。

Admin API 的每次读取和写入均由后端校验管理员权限，写入还校验 Cookie 会话 CSRF。React 权限判断仅控制展示。更新清单的目录存储和校验逻辑留在 `zenmind-official-server`，官网仅负责管理 UI；没有修改下载页或新增 releasectl 命令。

更新清单由后端 `UPDATES_DIR` 目录直接提供；手动放入或替换 JSON 即时生效。Admin 编辑相同文件，私有说明和历史保留在 `.admin/`，停用内容保留在 `.disabled/`。

测试与生产通过不同域名的更新源隔离。管理界面允许合法的 SemVer 预发布版本，生产发布时由管理员选择正式版本。
