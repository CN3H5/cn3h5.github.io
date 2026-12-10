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
- 新增歌曲：在 `Music` 下新建「歌名」文件夹，放一张正方形封面（`cover.webp`/`.jpg`/`.png`）
  和一个 `song.md`。`song.md` 格式照抄 `Music/範例歌曲/song.md`：`#` 后面是歌名、「歌手：」
  后面是歌手、「## 歌詞」之后一行一句。每次打开 Introduction 随机显示一首（同一次浏览不会连着重复）。
