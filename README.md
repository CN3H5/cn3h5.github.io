# cn3h5.github.io

个人站点与学习资料库

## 本地预览

```powershell
node tools/serve.mjs
```
打开 <http://127.0.0.1:8787/>

## 上传资料

见 `UPLOAD.md`

## 维护内容

- 新增课程：在 `script.js` 的 `columns` 里加一行 `["课程名", "课程号"]`，再在 `studyfile/`
  下建同名文件夹（`课程名 (课程号)`）。
- 新资料放进对应课程文件夹即可，Pages 构建后自动出现在列表里。
- 背景图：竖屏手机使用 `assets/background-mobile.webp`（756 × 1344 的居中裁切），其他视口使用
  `assets/background-1600.webp` 或 `assets/background-2560.webp`。换图时同步更新 `style.css` 中对应
  的占位图 `--backdrop-mobile-lqip` 或 `--backdrop-lqip`。预加载和 CSS 的断点须保持一致。
- 站点图标：`favicon.ico`、`assets/icon-*.png`、`assets/apple-touch-icon.png` 都由 `ICON.jpg`
  生成，`site.webmanifest` 供「添加到主屏幕」使用。换图标时替换 `ICON.jpg`，再执行
  `python tools/make-icons.py`（需要 Pillow）。
- 新增歌曲：在 `Music` 下建一个 `.md` 文件（一个文件一首歌），格式照抄 `Music/範例歌曲.md`：
  `#` 后面是歌名、「歌手：」后面是歌手、「封面：」后面是 `Albums/` 里的图片路径、
  「## 歌詞」之后一行一句。每次打开 Introduction 随机显示一首（同一次浏览不会连着重复）。
- 封面：放在 `Albums/`，在 Markdown 里用 `/Albums/xxx.webp` 引用。
- 首屏显示：正文、导航和背景占位图直接显示，不等待资料索引或封面。资料加载时显示提示，歌曲卡片独立淡入。
