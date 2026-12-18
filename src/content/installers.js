import { brand } from './site.js';

export const desktopInstallerPlatforms = [
  {
    key: 'windows',
    detect: /\bwin/i,
    name: 'Windows',
    logo: '/platform-logos/windows.png',
    zh: {
      label: 'Windows',
      button: '下载 Windows 版',
      support: '支持 Windows 11 / 10 / 8 / 7 等系统',
      summary: '适用于 Windows x64 的 NSIS 安装包',
      meta: ['NSIS 安装包', 'x64', '保留用户数据卸载'],
      note: '运行安装包并按提示完成安装。',
    },
    en: {
      label: 'Windows',
      button: 'Download for Windows',
      support: 'Supports Windows 11 / 10 / 8 / 7',
      summary: 'NSIS installer for Windows x64.',
      meta: ['NSIS installer', 'x64', 'data-safe uninstall'],
      note: 'Run the installer and follow the setup guide.',
    },
  },
  {
    key: 'mac',
    detect: /mac|darwin/i,
    fallback: true,
    name: 'macOS',
    logo: '/platform-logos/macos.png',
    zh: {
      label: 'macOS',
      button: '下载 macOS 版',
      support: '支持 macOS 10.12 及以上设备',
      summary: '适用于 Apple Silicon Mac 的 DMG 安装包',
      meta: ['DMG 安装包', 'arm64'],
      note: `打开 .dmg 后将 ${brand.name} 拖入“应用程序”文件夹。`,
    },
    en: {
      label: 'macOS',
      button: 'Download for macOS',
      support: 'Supports macOS 10.12 and later',
      summary: 'DMG installer for Apple Silicon Macs.',
      meta: ['DMG installer', 'arm64'],
      note: `Open the .dmg and drag ${brand.name} into Applications.`,
    },
  },
];

export const plannedPlatforms = [
  {
    key: 'linux',
    detect: /linux/i,
    logo: '/platform-logos/linux.png',
    zh: { label: 'Linux', support: 'Linux 桌面端开发中' },
    en: { label: 'Linux', support: 'Linux desktop is in development' },
  },
  {
    key: 'ios',
    logo: '/platform-logos/ios.png',
    zh: { label: 'iOS', support: 'iOS 移动端开发中' },
    en: { label: 'iOS', support: 'iOS app is in development' },
  },
  {
    key: 'android',
    logo: '/platform-logos/android.png',
    zh: { label: 'Android', support: 'Android 移动端开发中' },
    en: { label: 'Android', support: 'Android app is in development' },
  },
];

export const desktopInstallers = desktopInstallerPlatforms.map((platform) => ({
  ...platform,
  available: false,
  version: null,
  href: null,
}));
