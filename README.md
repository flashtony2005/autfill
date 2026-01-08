# AI Form Autofill

AI 驱动的浏览器自动填充扩展，智能检测网页表单并自动填充内容。支持多种 AI 服务提供商，具备表单类型检测、内容生成和自动注入功能。

## 功能特性

- **智能表单检测**: 自动检测网页中的表单字段，识别表单类型（邮件、Bug 报告、通用表单）
- **多 AI 服务集成**: 支持 OpenAI、Claude、Gemini、DeepSeek、智谱 GLM 等主流 AI 服务
- **流式内容生成**: 实时展示 AI 生成的内容
- **安全内容注入**: 安全地将内容注入到表单字段，支持多种字段类型
- **文件解析功能**: 支持上传 Excel (.xlsx) 和 Word (.docx) 文件，解析后自动填充表单
- **多语言支持**: 支持中文和英文界面
- **主题支持**: 支持浅色/深色主题

## 项目结构

```
autofill-ai-extension/
├── manifest.json              # 扩展配置文件 (Manifest V3)
├── _locales/                  # 国际化文件
│   ├── en/messages.json       # 英文语言包
│   └── zh_CN/messages.json    # 中文语言包
├── background/
│   └── background.js          # 后台服务，处理 API 请求
├── content/
│   ├── content.js             # 内容脚本入口
│   ├── form-detector.js       # 表单检测模块
│   └── content-injector.js    # 内容注入模块
├── popup/
│   ├── popup.html             # 弹出界面
│   ├── popup.js               # 弹出界面逻辑
│   └── popup.css              # 弹出界面样式
├── options/
│   ├── options.html           # 设置页面
│   ├── options.js             # 设置页面逻辑
│   └── options.css            # 设置页面样式
├── utils/
│   ├── ai-provider.js         # AI 服务抽象层
│   ├── file-parser.js         # 文件解析工具
│   └── security.js            # 安全验证工具
├── libs/
│   ├── xlsx.full.min.js       # Excel 解析库
│   └── mammoth.browser.min.js # Word 解析库
├── assets/
│   ├── icons/                 # 扩展图标
│   └── styles/                # 样式文件
└── generate-icons.bat         # 图标生成脚本
```

## 安装步骤

### 1. 安装依赖库

本扩展需要以下第三方库来解析 Excel 和 Word 文件：

```bash
cd autofill-ai-extension
npm install xlsx mammoth
cp node_modules/xlsx/dist/xlsx.full.min.js libs/
cp node_modules/mammoth/mammoth.browser.min.js libs/
```

或者参考 [LIBS_README.md](LIBS_README.md) 了解更多安装方式。

### 2. 生成图标

运行图标生成脚本创建占位图标：

```bash
generate-icons.bat
```

**注意**: 这些是占位图标，生产环境建议使用专业的图标设计。

### 3. 加载扩展

1. 打开 Chrome 浏览器，访问 `chrome://extensions/`
2. 启用右上角的「开发者模式」
3. 点击「加载已解压的扩展程序」
4. 选择 `autofill-ai-extension` 文件夹

## 使用方法

### 配置 AI 服务

1. 点击扩展图标，打开弹出界面
2. 点击右上角的设置图标（齿轮）
3. 选择 AI 服务提供商（OpenAI、Claude 等）
4. 输入您的 API 密钥
5. 可选：选择模型、设置温度和最大 Token 数
6. 点击「保存设置」

### 自动填充表单

1. 访问包含表单的网页
2. 点击扩展图标
3. 扩展会自动检测页面中的表单
4. 选择表单类型（邮件、Bug 报告、通用表单）
5. 点击「生成并填充」
6. AI 将生成内容并自动填充到表单中

### 使用文件填充

1. 在弹出界面中，找到文件上传区域
2. 拖放或选择 Excel (.xlsx) 或 Word (.docx) 文件
3. 文件解析完成后，点击「从文件填充」
4. 扩展将解析文件内容并智能映射到表单字段

## 支持的表单字段类型

- 文本输入 (text, email, password, tel, url)
- 数字输入 (number)
- 日期选择 (date)
- 多行文本 (textarea)
- 下拉选择 (select)
- 复选框 (checkbox)
- 单选按钮 (radio)

## API 服务配置

### OpenAI

- API 密钥: https://platform.openai.com/api-keys
- 默认模型: gpt-3.5-turbo
- 支持模型: gpt-3.5-turbo, gpt-4, gpt-4-turbo

### Claude (Anthropic)

- API 密钥: https://console.anthropic.com/
- 默认模型: claude-3-sonnet-20240229
- 支持模型: claude-3-sonnet, claude-3-opus, claude-3-haiku

### Gemini (Google)

- API 密钥: https://aistudio.google.com/app/apikey
- 默认模型: gemini-pro
- 支持模型: gemini-pro, gemini-1.5-pro, gemini-1.5-flash

### DeepSeek

- API 密钥: https://platform.deepseek.com/
- 默认模型: deepseek-chat

### 智谱 GLM

- API 密钥: https://open.bigmodel.cn/
- 默认模型: glm-4
- 支持模型: glm-4, glm-4v, glm-3-turbo

## 开发

### 项目结构说明

- **manifest.json**: Manifest V3 扩展配置
- **background.js**: 后台服务，处理 AI API 请求
- **form-detector.js**: 表单检测核心，遍历 DOM 识别字段
- **content-injector.js**: 内容注入器，处理字段填充
- **ai-provider.js**: AI 服务抽象层，支持多种服务商
- **file-parser.js**: 文件解析工具，处理 Excel/Word
- **security.js**: 安全工具，XSS 防护和内容验证

### 调试

1. 加载扩展后，在扩展页面点击「服务工作者」或「background.html」
2. 或右键扩展图标 → 「管理扩展程序」→ 「背景页」
3. 使用 `console.log()` 进行调试

### 重新加载

修改代码后，需要在扩展页面点击「刷新」按钮重新加载。

## 安全注意事项

- API 密钥存储在浏览器本地存储中
- 文件上传限制为 10MB
- 支持的文件格式: .xlsx, .docx
- 包含 XSS 防护和内容验证机制
- 建议定期轮换 API 密钥

## 浏览器兼容性

- Chrome 88+
- Edge 88+
- 其他 Chromium 浏览器

## 许可证

MIT License

## 贡献

欢迎提交 Issue 和 Pull Request！
