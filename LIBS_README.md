# AI Form Autofill - 第三方依赖库说明

## 必需库文件

本扩展需要以下第三方库文件才能正常工作：

### 1. SheetJS (xlsx) - Excel 文件解析
- **文件**: `xlsx.full.min.js`
- **用途**: 解析 Excel (.xlsx, .xls) 文件
- **获取方式**:
  - NPM: `npm install xlsx`
  - CDN: https://cdn.sheetjs.com/xlsx-0.20.1/package/dist/xlsx.full.min.js
  - GitHub: https://github.com/SheetJS/sheetjs

### 2. Mammoth - Word 文件解析
- **文件**: `mammoth.browser.min.js`
- **用途**: 解析 Word (.docx) 文件
- **获取方式**:
  - NPM: `npm install mammoth`
  - CDN: https://cdn.jsdelivr.net/npm/mammoth@1.6.0/mammoth.browser.min.js
  - GitHub: https://github.com/mwilliamson/mammoth.js

## 安装步骤

1. 下载上述两个文件
2. 将它们保存到 `libs` 目录：
   - `libs/xlsx.full.min.js`
   - `libs/mammoth.browser.min.js`

## 快速安装 (使用 npm)

```bash
# 进入项目目录
cd autofill-ai-extension

# 安装 xlsx
npm install xlsx

# 复制文件到 libs 目录
cp node_modules/xlsx/dist/xlsx.full.min.js libs/

# 安装 mammoth
npm install mammoth

# 复制文件到 libs 目录
cp node_modules/mammoth/mammoth.browser.min.js libs/
```

## 或使用 CDN 方式

如果你想使用 CDN 方式（需要网络连接），可以修改 `popup/popup.html` 中的引用：

```html
<!-- 替换本地引用 -->
<script src="libs/xlsx.full.min.js"></script>
<script src="libs/mammoth.browser.min.js"></script>

<!-- 为 CDN 引用 -->
<script src="https://cdn.sheetjs.com/xlsx-0.20.1/package/dist/xlsx.full.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/mammoth@1.6.0/mammoth.browser.min.js"></script>
```

## 注意事项

1. 这些库必须在 `popup.js` 之前加载，因为 `popup.js` 需要使用它们来解析文件
2. 建议使用指定版本，以确保兼容性
3. 如果使用本地文件，请确保文件路径正确

## 验证安装

成功安装后，当你打开扩展并尝试上传 Excel 或 Word 文件时，应该能够正常解析文件内容。
