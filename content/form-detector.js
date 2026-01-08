class FormDetector {
  constructor() {
    this.formScoreThreshold = 0.3; // 降低阈值，使更多表单能被检测到
    this.fieldTypes = [
      "text", "email", "password", "textarea",
      "select", "checkbox", "radio", "number", "date", "tel", "url"
    ];
    // 基础表单类型关键字（作为默认值）
    this.baseFormTypeKeywords = {
      email: ["email", "mail", "收件人", "发件人", "主题", "正文", "to", "from", "subject", "body", "message"],
      bug: ["bug", "缺陷", "问题", "错误", "report", "issue", "复现步骤", "预期结果", "实际结果", "severity", "priority"],
      general: ["name", "phone", "地址", "备注", "姓名", "电话", "address", "comment", "description"]
    };
    // 动态生成的表单类型关键字
    this.formTypeKeywords = { ...this.baseFormTypeKeywords };
  }

  detectForms() {
    const startTime = performance.now();
    const forms = [];
    
    console.log("\n" + "=" .repeat(60));
    console.log("🔍 表单检测开始");
    console.log("=" .repeat(60));
    
    // 1. 从页面内容中提取关键字，动态生成表单类型关键字
    this.extractPageKeywords();
    
    // 2. 获取所有form元素（包括对话框中的）
    const formElements = document.querySelectorAll("form");
    console.log(`📋 检测到 <form> 元素数量: ${formElements.length}`);
    
    // 3. 获取所有可能包含表单的容器，包括对话框
    const containerSelectors = [
      "div", "section", "article", "main", "aside", 
      "dialog", ".modal", ".popup", ".dialog", "[role='dialog']",
      ".form-container", ".form-wrapper", ".form-section", "[data-form]",
      ".container", ".card", ".panel", ".box",
      "[class*='form']", "[class*='input']", "[class*='field']"
    ];
    
    const inputContainers = document.querySelectorAll(containerSelectors.join(", "));
    console.log(`📦 检测到潜在表单容器数量: ${inputContainers.length}`);
    
    // 4. 获取所有输入元素，用于兜底检测
    const allInputs = document.querySelectorAll("input:not([type=hidden]), textarea, select");
    console.log(`🎯 检测到可见输入元素数量: ${allInputs.length}`);
    
    // 处理所有form元素
    console.log("\n" + "-" .repeat(60));
    console.log("📝 处理 <form> 元素");
    console.log("-" .repeat(60));
    
    formElements.forEach((form, index) => {
      console.log(`\n${index + 1}. 处理 <form> 元素:`);
      console.log(`   - 选择器: ${this.getElementSelector(form)}`);
      console.log(`   - ID: ${form.id || "无"}`);
      console.log(`   - Class: ${form.className || "无"}`);
      
      const formInfo = this.analyzeForm(form);
      console.log(`   - 字段数量: ${formInfo.fields.length}`);
      console.log(`   - 表单评分: ${formInfo.score.toFixed(2)} (阈值: ${this.formScoreThreshold})`);
      console.log(`   - 表单类型: ${formInfo.type}`);
      console.log(`   - 置信度: ${(formInfo.typeConfidence * 100).toFixed(0)}%`);
      
      if (formInfo.fields.length > 0) {
        console.log(`   - 字段详情: ${formInfo.fields.map(f => f.label || f.name).join(", ")}`);
      }
      
      if (formInfo.score >= this.formScoreThreshold) {
        forms.push(formInfo);
        console.log(`   ✅ 符合条件，已添加到表单列表`);
      } else {
        console.log(`   ⚠️  分数不足，未添加到表单列表`);
      }
    });

    // 处理包含输入框的容器
    console.log("\n" + "-" .repeat(60));
    console.log("📦 处理表单容器元素");
    console.log("-" .repeat(60));
    
    inputContainers.forEach((container, index) => {
      // 跳过已经作为form元素处理过的容器
      if (container.tagName === "FORM" || container.closest("form")) {
        return;
      }

      const inputs = container.querySelectorAll("input:not([type=hidden]), textarea, select");
      if (inputs.length >= 1) {
        console.log(`\n${index + 1}. 处理容器:`);
        console.log(`   - 标签: ${container.tagName}`);
        console.log(`   - 选择器: ${this.getElementSelector(container)}`);
        console.log(`   - Class: ${container.className || "无"}`);
        console.log(`   - 包含输入元素数量: ${inputs.length}`);
        
        const formInfo = this.analyzeForm(container);
        console.log(`   - 有效字段数量: ${formInfo.fields.length}`);
        console.log(`   - 表单评分: ${formInfo.score.toFixed(2)} (阈值: ${this.formScoreThreshold})`);
        console.log(`   - 表单类型: ${formInfo.type}`);
        
        if (formInfo.fields.length > 0) {
          console.log(`   - 字段详情: ${formInfo.fields.map(f => f.label || f.name).join(", ")}`);
        }
        
        if (formInfo.score >= this.formScoreThreshold) {
          forms.push(formInfo);
          console.log(`   ✅ 符合条件，已添加到表单列表`);
        } else {
          console.log(`   ⚠️  分数不足，未添加到表单列表`);
        }
      }
    });
    
    // 兜底机制：如果没有检测到表单但有输入元素，将整个页面作为表单处理
    console.log("\n" + "-" .repeat(60));
    console.log("🔧 执行兜底检测");
    console.log("-" .repeat(60));
    
    if (forms.length === 0) {
      if (allInputs.length > 0) {
        console.log(`⚠️  未检测到标准表单，但页面有 ${allInputs.length} 个输入元素`);
        console.log(`✅ 将整个页面作为表单处理`);
        
        const bodyForm = {
          id: "body-form",
          element: document.body,
          fields: Array.from(allInputs).map(input => this.analyzeField(input)).filter(Boolean),
          score: 0.5, // 确保能达到阈值
          type: "general",
          typeConfidence: 0,
          timestamp: Date.now()
        };
        forms.push(bodyForm);
        
        console.log(`📋 兜底表单信息:`);
        console.log(`   - ID: ${bodyForm.id}`);
        console.log(`   - 字段数量: ${bodyForm.fields.length}`);
        console.log(`   - 表单类型: ${bodyForm.type}`);
        console.log(`   - 字段详情: ${bodyForm.fields.map(f => f.label || f.name).join(", ")}`);
      } else {
        console.log(`❌ 页面中未检测到任何可见输入元素`);
      }
    }

    const endTime = performance.now();
    const duration = (endTime - startTime).toFixed(2);
    
    console.log("\n" + "=" .repeat(60));
    console.log("🎉 表单检测完成");
    console.log("=" .repeat(60));
    console.log(`📊 检测结果:`);
    console.log(`   - 总耗时: ${duration}ms`);
    console.log(`   - 检测到表单数量: ${forms.length}`);
    
    if (forms.length > 0) {
      console.log(`\n📋 表单详情:`);
      forms.forEach((form, index) => {
        console.log(`\n${index + 1}. 表单 ID: ${form.id}`);
        console.log(`   - 选择器: ${this.getElementSelector(form.element)}`);
        console.log(`   - 字段数量: ${form.fields.length}`);
        console.log(`   - 表单类型: ${form.type}`);
        console.log(`   - 表单评分: ${form.score.toFixed(2)}`);
        console.log(`   - 字段列表:`);
        
        form.fields.forEach((field, fieldIndex) => {
          console.log(`     ${fieldIndex + 1}. ${field.label || field.name} (${field.type})`);
        });
      });
    }
    
    console.log("\n" + "=" .repeat(60));
    
    return forms;
  }

  // 生成元素的选择器，用于调试
  getElementSelector(element) {
    if (element.id) {
      return `#${element.id}`;
    }
    
    if (element.className && element.className.trim()) {
      const classes = element.className.trim().split(/\s+/).map(cls => `.${cls}`).join('');
      return `${element.tagName.toLowerCase()}${classes}`;
    }
    
    return element.tagName.toLowerCase();
  }

  analyzeForm(element) {
    const fields = [];
    let typeScores = { email: 0, bug: 0, general: 0 };

    const inputs = element.querySelectorAll("input:not([type=hidden]), textarea, select");
    inputs.forEach(input => {
      const fieldInfo = this.analyzeField(input);
      if (fieldInfo) {
        fields.push(fieldInfo);

        Object.entries(this.formTypeKeywords).forEach(([type, keywords]) => {
          keywords.forEach(keyword => {
            const fieldName = fieldInfo.name.toLowerCase();
            const fieldLabel = fieldInfo.label.toLowerCase();
            if (fieldName.includes(keyword.toLowerCase()) || fieldLabel.includes(keyword.toLowerCase())) {
              typeScores[type] += 1;
            }
          });
        });
      }
    });

    const totalScore = Object.values(typeScores).reduce((a, b) => a + b, 0);
    
    // 改进评分算法：
    // 1. 基础分：每个字段0.2分，至少0.1分
    // 2. 类型匹配分：根据关键字匹配程度增加0-0.5分
    // 3. 确保至少1个字段的表单也能被检测到
    const baseScore = Math.max(0.1, fields.length * 0.2);
    const typeMatchScore = totalScore > 0 ? Math.min(0.5, totalScore / 10) : 0;
    const score = Math.min(1, baseScore + typeMatchScore);
    
    const formType = totalScore > 0
      ? Object.entries(typeScores).sort((a, b) => b[1] - a[1])[0][0]
      : "general";

    return {
      id: element.id || `form-${Math.random().toString(36).substr(2, 9)}`,
      element,
      fields,
      score,
      type: formType,
      typeConfidence: totalScore > 0 ? typeScores[formType] / totalScore : 0,
      timestamp: Date.now()
    };
  }

  analyzeField(input) {
    if (input.type === "hidden" || input.disabled || input.readOnly) return null;

    let label = "";
    const labelElement = document.querySelector(`label[for="${input.id}"]`);
    if (labelElement) {
      label = labelElement.textContent.trim();
    } else if (input.placeholder) {
      label = input.placeholder.trim();
    } else if (input.parentElement) {
      const parentLabel = input.parentElement.closest("label");
      if (parentLabel) {
        label = parentLabel.textContent.replace(input.outerHTML, "").trim();
      } else if (input.parentElement.tagName === "LABEL") {
        label = input.parentElement.textContent.trim();
      } else if (input.parentElement.textContent?.trim()) {
        label = input.parentElement.textContent.trim().substring(0, 100);
      }
    }

    const name = input.name || input.id || `field-${Math.random().toString(36).substr(2, 9)}`;

    return {
      name,
      type: this.getFieldType(input),
      label,
      element: input,
      value: input.value || "",
      required: input.required,
      maxLength: input.maxLength || null,
      pattern: input.pattern || null,
      placeholder: input.placeholder || "",
      position: this.getFieldPosition(input)
    };
  }

  getFieldType(input) {
    if (input.tagName === "TEXTAREA") return "textarea";
    if (input.tagName === "SELECT") return "select";
    if (input.type === "checkbox") return "checkbox";
    if (input.type === "radio") return "radio";
    return this.fieldTypes.includes(input.type) ? input.type : "text";
  }

  getFieldPosition(input) {
    const rect = input.getBoundingClientRect();
    return {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height
    };
  }

  // 从页面内容中提取关键字，动态生成表单类型关键字
  extractPageKeywords() {
    console.log("=== Extracting Page Keywords ===");
    
    // 获取页面所有文本内容
    const pageText = document.body.innerText.toLowerCase();
    
    // 从页面标题和元数据中提取关键字
    const titleKeywords = this.extractFromTitle();
    const metaKeywords = this.extractFromMeta();
    const formKeywords = this.extractFromForms();
    
    // 合并所有关键字
    const allKeywords = [
      ...titleKeywords,
      ...metaKeywords,
      ...formKeywords
    ].filter((keyword, index, self) => self.indexOf(keyword) === index); // 去重
    
    console.log("Extracted page keywords:", allKeywords);
    
    // 基于页面内容动态调整表单类型关键字
    this.updateFormTypeKeywords(allKeywords);
  }

  // 从页面标题中提取关键字
  extractFromTitle() {
    const keywords = [];
    const title = document.title.toLowerCase();
    
    if (title) {
      // 分割标题为单词
      const words = title.split(/[\s,.;:!?"'()\[\]{}<>\-_+=|\/\\~`@#$%^&*]+/).filter(word => word.length > 2);
      keywords.push(...words);
    }
    
    return keywords;
  }

  // 从meta标签中提取关键字
  extractFromMeta() {
    const keywords = [];
    
    // 提取description
    const descriptionMeta = document.querySelector('meta[name="description"]');
    if (descriptionMeta && descriptionMeta.content) {
      const words = descriptionMeta.content.toLowerCase().split(/[\s,.;:!?"'()\[\]{}<>\-_+=|\/\\~`@#$%^&*]+/).filter(word => word.length > 2);
      keywords.push(...words.slice(0, 10)); // 只取前10个关键字
    }
    
    // 提取keywords
    const keywordsMeta = document.querySelector('meta[name="keywords"]');
    if (keywordsMeta && keywordsMeta.content) {
      const words = keywordsMeta.content.toLowerCase().split(/[,;]/).map(word => word.trim()).filter(word => word.length > 2);
      keywords.push(...words);
    }
    
    return keywords;
  }

  // 从表单字段中提取关键字
  extractFromForms() {
    const keywords = [];
    
    // 提取所有输入框的标签、名称和占位符
    const inputs = document.querySelectorAll('input:not([type=hidden]), textarea, select');
    inputs.forEach(input => {
      const labels = this.getFieldLabels(input);
      labels.forEach(label => {
        if (label && label.length > 2) {
          keywords.push(label.toLowerCase());
        }
      });
    });
    
    return keywords;
  }

  // 获取字段的所有可能标签
  getFieldLabels(input) {
    const labels = [];
    
    // 从for属性匹配的label中获取
    const labelElement = document.querySelector(`label[for="${input.id}"]`);
    if (labelElement && labelElement.textContent.trim()) {
      labels.push(labelElement.textContent.trim());
    }
    
    // 从占位符中获取
    if (input.placeholder && input.placeholder.trim()) {
      labels.push(input.placeholder.trim());
    }
    
    // 从name属性中获取
    if (input.name && input.name.trim()) {
      labels.push(input.name.trim());
    }
    
    // 从id属性中获取
    if (input.id && input.id.trim()) {
      labels.push(input.id.trim());
    }
    
    // 从父元素中获取
    if (input.parentElement) {
      const parentLabel = input.parentElement.closest("label");
      if (parentLabel && parentLabel.textContent.trim()) {
        labels.push(parentLabel.textContent.trim().replace(input.outerHTML, "").trim());
      } else if (input.parentElement.tagName === "LABEL" && input.parentElement.textContent.trim()) {
        labels.push(input.parentElement.textContent.trim());
      }
    }
    
    return labels;
  }

  // 基于页面关键字更新表单类型关键字
  updateFormTypeKeywords(pageKeywords) {
    // 重置为基础关键字
    this.formTypeKeywords = { ...this.baseFormTypeKeywords };
    
    // 根据页面内容动态添加关键字
    pageKeywords.forEach(keyword => {
      // 检查关键字是否与特定表单类型相关
      const relatedType = this.identifyRelatedFormType(keyword);
      if (relatedType && !this.formTypeKeywords[relatedType].includes(keyword)) {
        this.formTypeKeywords[relatedType].push(keyword);
      }
    });
    
    console.log("Updated form type keywords:", this.formTypeKeywords);
  }

  // 识别关键字与哪个表单类型相关
  identifyRelatedFormType(keyword) {
    // 检查关键字是否包含特定类型的特征词
    const typeFeatures = {
      email: ["email", "mail", "to", "from", "subject", "body", "message", "收件人", "发件人", "主题", "正文"],
      bug: ["bug", "缺陷", "问题", "错误", "report", "issue", "复现", "测试", "缺陷", "bug报告"],
      general: ["name", "phone", "address", "comment", "description", "备注", "姓名", "电话", "地址"]
    };
    
    for (const [type, features] of Object.entries(typeFeatures)) {
      if (features.some(feature => keyword.includes(feature))) {
        return type;
      }
    }
    
    // 如果没有匹配到特定类型，返回general
    return "general";
  }

  getPromptTemplate(formType, fields, fileData = null) {
    const fieldDescriptions = fields.map(f => {
      const typeInfo = this.getFieldTypeDescription(f.type);
      return `- ${f.label || f.name} (${typeInfo}, ${f.required ? "required" : "optional"})`;
    }).join("\n");

    let basePrompt = "";
    switch (formType) {
      case "email":
        basePrompt = `请根据以下邮件表单字段生成一封完整的邮件内容。\n\n表单字段：\n${fieldDescriptions}\n\n要求：\n1. 语言自然流畅，符合商务邮件规范\n2. 根据字段类型生成合适的邮件内容\n3. 如果有正文字段，内容应完整且有礼貌`;
        break;
      case "bug":
        basePrompt = `请根据以下 Bug 报告表单字段生成一份详细的 Bug 报告。\n\n表单字段：\n${fieldDescriptions}\n\n要求：\n1. 描述清晰准确，便于开发人员理解问题\n2. 复现步骤应具体可操作\n3. 预期结果和实际结果描述分明\n4. 严重程度和优先级评估合理`;
        break;
      default:
        basePrompt = `请根据以下表单字段生成合理的填充内容。\n\n表单字段：\n${fieldDescriptions}\n\n要求：\n1. 内容真实有效，符合各字段的类型和要求\n2. 如果有描述字段，内容应详细且相关\n3. 确保数据格式正确`;
    }

    if (fileData && fileData.content) {
      basePrompt += `\n\n参考文件内容：\n${JSON.stringify(fileData.content, null, 2)}`;
      basePrompt += `\n\n请将文件中的数据合理映射到对应的表单字段中。`;
    }

    return basePrompt;
  }

  getFieldTypeDescription(type) {
    const descriptions = {
      text: "文本输入",
      email: "邮箱地址",
      password: "密码",
      textarea: "多行文本",
      select: "下拉选择",
      checkbox: "复选框",
      radio: "单选按钮",
      number: "数字",
      date: "日期",
      tel: "电话",
      url: "网址"
    };
    return descriptions[type] || type;
  }

  isFormElement(element) {
    return element.tagName === "FORM" ||
      (element.querySelectorAll("input, textarea, select").length >= 2 &&
       !element.closest("form"));
  }

  getDomSnapshot() {
    // Clone body to avoid modifying the page
    const clone = document.body.cloneNode(true);
    
    // Remove scripts, styles, and other non-visible elements
    const elementsToRemove = clone.querySelectorAll('script, style, svg, path, noscript, iframe, link, meta');
    elementsToRemove.forEach(el => el.remove());
    
    // Simplify the HTML to reduce token usage
    // We want to keep structure but remove long attributes (except id, class, name, placeholder, aria-label)
    const walker = document.createTreeWalker(clone, NodeFilter.SHOW_ELEMENT);
    let currentNode = walker.currentNode;
    
    while (currentNode) {
      const attrs = currentNode.attributes;
      if (attrs) {
        const toRemove = [];
        for (let i = 0; i < attrs.length; i++) {
          const name = attrs[i].name;
          if (!['id', 'class', 'name', 'placeholder', 'aria-label', 'type', 'role', 'for'].includes(name)) {
            toRemove.push(name);
          }
        }
        toRemove.forEach(name => currentNode.removeAttribute(name));
      }
      currentNode = walker.nextNode();
    }
    
    // Return simplified HTML, truncated if too long
    let html = clone.innerHTML.replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ').trim();
    return html.substring(0, 15000); // Limit to ~15k chars
  }

  createFormFromAI(aiData) {
    if (!aiData || !Array.isArray(aiData.fields)) return null;
    
    const fields = [];
    aiData.fields.forEach(fieldInfo => {
      let element = null;
      
      // Try to find element by selector
      if (fieldInfo.selector) {
        try {
          element = document.querySelector(fieldInfo.selector);
        } catch (e) { console.warn('Invalid selector:', fieldInfo.selector); }
      }
      
      // Fallback strategies
      if (!element && fieldInfo.id) element = document.getElementById(fieldInfo.id);
      if (!element && fieldInfo.name) element = document.querySelector(`[name="${fieldInfo.name}"]`);
      
      if (element) {
        fields.push({
          name: fieldInfo.name || element.name || element.id || 'unknown',
          label: fieldInfo.label || fieldInfo.name || 'Unknown',
          type: fieldInfo.type || element.type || 'text',
          element: element,
          required: element.required || false,
          value: element.value || ''
        });
      }
    });
    
    if (fields.length === 0) return null;
    
    return {
      id: 'ai-detected-form',
      element: document.body, // Virtual form container
      fields: fields,
      score: 0.9,
      type: 'general',
      typeConfidence: 0.8,
      timestamp: Date.now()
    };
  }
}

const formDetector = new FormDetector();

// 暴露到全局作用域，供content.js使用
window.FormDetector = FormDetector;
window.formDetector = formDetector;
