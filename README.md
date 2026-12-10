# cn3h5.github.io

个人站点与学习资料库

## 本地预览

```powershell
node tools/serve.mjs
```

打开 <http://127.0.0.1:8787/>。这个服务会像 GitHub Pages 一样把 `studyfile/`、`Music/` 扫描成索引；
直接双击 `index.html` 时浏览器禁止读取本地索引，学习资料要手动选文件夹，随机歌曲也不会显示。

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
- 新增歌曲：在 `Music` 下建一个 `.md` 文件（一个文件一首歌），格式照抄 `Music/範例歌曲.md`：
  `#` 后面是歌名、「歌手：」后面是歌手、「封面：」后面是 `Albums/` 里的图片路径、
  「## 歌詞」之后一行一句。每次打开 Introduction 随机显示一首（同一次浏览不会连着重复）。
- 封面：放在 `Albums/`，在 Markdown 里用 `/Albums/xxx.webp` 引用。站内最大只显示 128px，
  `python tools/prepare-covers.py <图片文件夹> Albums` 会把整批专辑图裁成正方形、转 sRGB
  并压成 512×512 WebP（高分屏也有 4 倍余量）。
- 首屏显示：`index.html` 头部脚本先给 `<html>` 加 `.booting`，`.boot-screen` 遮罩由
  `script.js` 的 `firstPaint()` 在「当前视图内容 + 背景图 + 封面」都解码完成后才淡出，
  避免出现空封面框或只画了一半的背景。新增首屏图片时也要用 `decodeImage()` 预解码再接上页面。
