# macOS 打包说明

在 Mac 上进入本项目目录后执行：

```bash
npm install
npm run dist:mac
```

产物会生成在 `dist/`：

- `布偶猫桌宠-Mac-1.0.0-arm64.dmg` 或 `x64.dmg`
- 对应的 `.zip`

说明：

- 如果没有 Apple Developer 证书，生成的 App 是未签名版本。首次打开可能需要在 Finder 里右键选择“打开”，或在“系统设置 > 隐私与安全性”中允许打开。
- Windows 机器不能可靠生成 macOS 可运行的 `.app/.dmg`，请在 macOS 上执行上述命令。
