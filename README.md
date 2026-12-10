# cn3h5.github.io

个人站点与学习资料库

## 本地预览

```powershell
node tools/serve.mjs
```

## 上传资料

见 `UPLOAD.md`

## 维护内容

- 新增课程：在 `script.js` 的 `columns` 里加一行 `["课程名", "课程号"]`，再在 `studyfile/`
  下建同名文件夹（`课程名 (课程号)`）。
- 新资料放进对应课程文件夹即可，Pages 构建后自动出现在列表里。
- 背景图：`assets/background-1600.webp`与 `assets/background-2560.webp`
- 站点图标：`favicon.ico`、`assets/icon-*.png`、`assets/apple-touch-icon.png` 都由 `ICON.jpg`
  生成，`site.webmanifest` 供「添加到主屏幕」使用。换图标时替换 `ICON.jpg`，再执行
  `python tools/make-icons.py`（需要 Pillow）。
