# 布偶猫桌宠

一个 Electron 桌面悬浮布偶猫桌宠，内置 26 个透明动作帧，支持摸摸三阶段、Q 弹点击反馈、拖动、托盘菜单、开机自启。

## Windows 打包

```bash
npm install
npm run dist
```

产物在 `dist/`。

## macOS 打包

本仓库已配置 GitHub Actions。推送到 GitHub 后，打开 Actions 里的 `Build macOS`，运行后下载 artifact 即可得到 `.dmg` 和 `.zip`。

也可以在 Mac 本机执行：

```bash
npm install
npm run dist:mac
```

未配置 Apple Developer 证书时，产物是未签名版本。首次打开可能需要右键选择“打开”，或在“系统设置 > 隐私与安全性”中允许打开。
