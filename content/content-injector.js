class ContentInjector {
  constructor() {
    this.injectDelay = 100;
    this.fieldMatchThreshold = 0.7;
  }

  async fillForm(formInfo, content, isFileData = false) {
    console.log('🔧 ContentInjector.fillForm 开始');
    console.log('   - formInfo.id:', formInfo.id);
    console.log('   - content:', content);
    console.log('   - isFileData:', isFileData);
    
    try {
      let fillData;
      if (isFileData) {
        console.log('   - 使用文件数据映射模式');
        fillData = this.mapFileDataToForm(formInfo.fields, content);
      } else {
        console.log('   - 使用 AI 内容解析模式');
        fillData = this.parseAIContentToFields(formInfo.fields, content);
      }
      
      console.log('   - 解析后的填充数据:', fillData);

      const fillPromises = formInfo.fields.map(field => {
        const fieldValue = fillData[field.name] || fillData[field.label] || "";
        console.log(`   - 字段 "${field.name}" (label: "${field.label}") => 值: "${fieldValue}"`);
        if (fieldValue) {
          // 使用 id 重新获取 DOM 元素（因为消息传递时 element 引用会丢失）
          const fieldId = field.element?.id || field.name;
          let element = document.getElementById(fieldId);
          
          // 如果通过 id 找不到，尝试通过 name 查找
          if (!element && field.name) {
            element = document.querySelector(`[name="${field.name}"]`);
          }
          
          console.log(`   - 重新获取元素: id="${fieldId}", element=`, element);
          
          if (element) {
            return this.fillField(element, fieldValue, field.type);
          } else {
            console.warn(`   ⚠️ 找不到元素: id="${fieldId}", name="${field.name}"`);
            return Promise.resolve(false);
          }
        }
        return Promise.resolve(true);
      });

      const results = await Promise.all(fillPromises);
      const successCount = results.filter(r => r).length;

      console.log(`✅ Form filling completed: ${successCount}/${formInfo.fields.length} fields filled`);

      return {
        success: successCount > 0,
        filledCount: successCount,
        totalCount: formInfo.fields.length
      };
    } catch (error) {
      console.error("❌ Form filling failed:", error);
      this.showError(`Fill failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  mapFileDataToForm(fields, fileData) {
    const mappedData = {};

    let fileContent = fileData.content || fileData;

    if (fileData.format === "xlsx" && fileData.parsedData) {
      const firstRow = fileData.parsedData[0];
      if (firstRow) {
        fileContent = firstRow;
      }
    } else if (fileData.format === "docx" && fileData.value) {
      const lines = fileData.value.split("\n").filter(line => line.includes(":"));
      fileContent = {};
      lines.forEach(line => {
        const colonIndex = line.indexOf(":");
        if (colonIndex > 0) {
          const key = line.substring(0, colonIndex).trim();
          const value = line.substring(colonIndex + 1).trim();
          fileContent[key] = value;
        }
      });
    }

    fields.forEach(field => {
      const fieldKeys = [field.name, field.label, field.placeholder].filter(Boolean);
      for (const key of fieldKeys) {
        const matchedKey = this.findBestMatch(key, Object.keys(fileContent));
        if (matchedKey !== null) {
          mappedData[field.name] = fileContent[matchedKey];
          break;
        }
      }
    });

    return mappedData;
  }

  findBestMatch(targetKey, sourceKeys) {
    let bestMatch = null;
    let highestScore = 0;

    const normalizedTarget = targetKey.toLowerCase().replace(/[_\-\s]/g, "");

    for (const key of sourceKeys) {
      const normalizedKey = key.toLowerCase().replace(/[_\-\s]/g, "");

      let score = 0;
      if (normalizedTarget === normalizedKey) {
        score = 1;
      } else if (normalizedKey.includes(normalizedTarget) || normalizedTarget.includes(normalizedKey)) {
        score = Math.min(normalizedTarget.length, normalizedKey.length) /
                Math.max(normalizedTarget.length, normalizedKey.length);
      } else {
        score = this.calculateSimilarity(normalizedTarget, normalizedKey);
      }

      if (score > highestScore && score >= this.fieldMatchThreshold) {
        highestScore = score;
        bestMatch = key;
      }
    }

    return bestMatch;
  }

  calculateSimilarity(str1, str2) {
    if (!str1 || !str2) return 0;

    const set1 = new Set(str1.toLowerCase().split(""));
    const set2 = new Set(str2.toLowerCase().split(""));
    const intersection = new Set([...set1].filter(x => set2.has(x)));
    const union = new Set([...set1, ...set2]);
    return union.size > 0 ? intersection.size / union.size : 0;
  }

  parseAIContentToFields(fields, aiContent) {
    console.log('🔍 parseAIContentToFields 开始');
    console.log('   - fields 数量:', fields.length);
    console.log('   - aiContent:', aiContent);
    console.log('   - aiContent 类型:', typeof aiContent);
    
    const fieldData = {};
    let normalizedContent = aiContent.replace(/\r\n/g, "\n").trim();
    console.log('   - normalizedContent:', normalizedContent);

    // 1. Try parsing as JSON first
    try {
      const jsonMatch = normalizedContent.match(/\{[\s\S]*\}/);
      console.log('   - JSON 匹配结果:', jsonMatch ? jsonMatch[0] : '无匹配');
      
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        console.log('   - JSON 解析成功:', parsed);
        
        fields.forEach(field => {
          const fieldId = field.element?.id;
          const fieldName = field.name;
          const fieldLabel = field.label;
          
          // 优先使用 id 匹配，然后是 name，最后是 label
          if (fieldId && parsed[fieldId] !== undefined) {
            fieldData[field.name] = parsed[fieldId];
            console.log(`   - 字段 "${field.name}" 从 id "${fieldId}" 获取值: "${parsed[fieldId]}"`);
          } else if (parsed[fieldName] !== undefined) {
            fieldData[field.name] = parsed[fieldName];
            console.log(`   - 字段 "${field.name}" 从 name 获取值: "${parsed[fieldName]}"`);
          } else if (fieldLabel && parsed[fieldLabel] !== undefined) {
            fieldData[field.name] = parsed[fieldLabel];
            console.log(`   - 字段 "${field.name}" 从 label "${fieldLabel}" 获取值: "${parsed[fieldLabel]}"`);
          } else {
            console.log(`   - 字段 "${field.name}" (id: ${fieldId}) 在 JSON 中未找到`);
          }
        });
        
        console.log('   - JSON 解析后的 fieldData:', fieldData);
        return fieldData;
      }
    } catch (e) {
      console.log("❌ Failed to parse JSON from AI content, trying natural language parsing:", e.message);
    }

    fields.forEach(field => {
      // Skip fields that already have values
      if (fieldData[field.name]) return;

      const fieldNames = [field.label, field.name, field.placeholder].filter(Boolean);
      let found = false;

      for (const name of fieldNames) {
        if (!name) continue;

        // Create flexible patterns for conversational content
        const patterns = [
          // Pattern 1: Field name followed by colon and value (supports multi-line)
          new RegExp(`(${name})[：:]\s*([\s\S]*?)(?:\n\S|$)`, "i"),
          // Pattern 2: Field name in quotes followed by colon
          new RegExp(`["'](${name})["']\s*[:：]\s*["']?([^"'\n]+)["']?`, "i"),
          // Pattern 3: Question style (What is your name? John Doe)
          new RegExp(`(?:What|What's|What is|What are|Who|Who's|Who is|Which|Which is|Where|Where is|When|When is)\s+.*?(${name})[?？]\s*([^\n]+)`, "i"),
          // Pattern 4: List item style (- Name: Value)
          new RegExp(`[-*•]\s*(${name})[:：]\s*([^\n]+)`, "i"),
          // Pattern 5: Simple key-value without colon
          new RegExp(`${name}\s+([^\n]+)`, "i"),
          // Pattern 6: Field name with capitalization variants
          new RegExp(`${name.charAt(0)}\w*[:：]\s*([^\n]+)`, "i"),
          // Pattern 7: Chinese style (我的名字叫XXX 电话是XXX)
          new RegExp(`(?:我的名字叫|我叫|名字叫|我的${name}是|${name}是|${name}：|${name}：)\s*([^\s，。；；]+)`, "i"),
          // Pattern 8: Chinese natural language (X叫XXX Y：XXX)
          new RegExp(`${name}\s*(?:叫|为|是|：|：)\s*([^\n，。；；]+)`, "i"),
          // Pattern 9: 特殊处理中文姓名格式
          new RegExp(`(?:我的名字|我|名字|姓名)\s*(?:叫|是|：)\s*([^\s，。；；]+)`, "i"),
          // Pattern 10: 处理"我的名字叫XXX"格式
          new RegExp(`我的名字叫\s*([^\s，。；；]+)`, "i")
        ];

        for (const pattern of patterns) {
          const match = normalizedContent.match(pattern);
          if (match) {
            let value;
            if (match[2]) {
              value = match[2].trim();
            } else if (match[1]) {
              value = match[1].trim();
            } else {
              continue;
            }
            // Clean up the value
            value = value.replace(/["'‘’“”]/g, "").trim();
            // Remove trailing punctuation
            value = value.replace(/[,.;:!?，。；：！？]+$/, "").trim();
            // 特殊处理中文姓名，移除开头的"叫"字
            if (name.toLowerCase().includes("name") || name.toLowerCase().includes("姓名")) {
              value = value.replace(/^叫/, "").trim();
            }
            
            fieldData[field.name] = value;
            found = true;
            break;
          }
        }

        if (found) break;
      }

      // 3. If still not found, try semantic matching
      if (!fieldData[field.name]) {
        const semanticValue = this.extractSemanticValue(field, normalizedContent);
        if (semanticValue) {
          fieldData[field.name] = semanticValue;
        }
      }
    });

    return fieldData;
  }

  extractSemanticValue(field, content) {
    // Extract semantic value based on field type
    const fieldType = field.type;
    
    switch (fieldType) {
      case "email":
        const emailMatch = content.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
        return emailMatch ? emailMatch[0] : null;
      
      case "tel":
        const phoneMatch = content.match(/[\+]?[\d\s\-()]{8,}/);
        return phoneMatch ? phoneMatch[0].replace(/\s+/g, "").replace(/\-/g, "").replace(/\(/g, "").replace(/\)/g, "") : null;
      
      case "url":
        const urlMatch = content.match(/https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)/);
        return urlMatch ? urlMatch[0] : null;
      
      case "date":
        const dateMatch = content.match(/\d{4}[-\/]\d{1,2}[-\/]\d{1,2}|\d{1,2}[-\/]\d{1,2}[-\/]\d{4}|[A-Za-z]+\s+\d{1,2},\s+\d{4}/);
        return dateMatch ? dateMatch[0] : null;
      
      case "number":
        const numberMatch = content.match(/\b\d+(\.\d+)?\b/);
        return numberMatch ? numberMatch[0] : null;
      
      case "text":
      case "textarea":
        // For text fields, try to extract relevant content
        if (field.label.toLowerCase().includes("name") || field.name.toLowerCase().includes("name") ||
            field.label.toLowerCase().includes("姓名") || field.name.toLowerCase().includes("姓名")) {
          // 提取姓名
          const namePatterns = [
            /(?:姓名|name|Name)[:：]?\s*([^\s，。；]+)/i,
            /(?:我的名字|我叫|I am|I'm)\s*([^\s，。；]+)/i,
            /(?:名字|Name)\s*(?:是|叫|为|:|：)\s*([^\s，。；]+)/i
          ];
          for (const pattern of namePatterns) {
            const match = content.match(pattern);
            if (match && match[1]) {
              return match[1].trim();
            }
          }
        } else if (field.label.toLowerCase().includes("message") || field.name.toLowerCase().includes("message") ||
            field.label.toLowerCase().includes("description") || field.name.toLowerCase().includes("description") ||
            field.label.toLowerCase().includes("comment") || field.name.toLowerCase().includes("comment")) {
          // Extract paragraphs that seem like messages or descriptions
          const paragraphs = content.split(/\n\s*\n/);
          const longParagraph = paragraphs.find(p => p.length > 50);
          return longParagraph ? longParagraph.trim() : null;
        }
        return null;
      
      default:
        return null;
    }
  }

  async fillField(element, value, fieldType) {
    console.log(`🖊️ fillField 开始: type=${fieldType}, value="${value}"`);
    console.log(`   - element:`, element);
    console.log(`   - element 是否存在:`, !!element);
    console.log(`   - element.tagName:`, element?.tagName);
    console.log(`   - element.id:`, element?.id);
    console.log(`   - element.name:`, element?.name);
    
    return new Promise(resolve => {
      setTimeout(async () => {
        try {
          if (!element) {
            console.error('❌ element 为空！');
            resolve(false);
            return;
          }
          
          console.log(`   - 开始设置值，当前 element.value: "${element.value}"`);
          console.log(`   - 要设置的值: "${value}"`);
          console.log(`   - String(value): "${String(value)}"`);
          
          switch (fieldType) {
            case "text":
            case "email":
            case "password":
            case "number":
            case "date":
            case "tel":
            case "url":
            case "search":
              const newValue = String(value).substring(0, element.maxLength > 0 ? element.maxLength : 10000);
              console.log(`   - 准备设置的值: "${newValue}"`);
              element.value = newValue;
              element.setAttribute('value', newValue);
              console.log(`   - 设置后 element.value: "${element.value}"`);
              break;
            case "textarea":
              element.value = String(value);
              element.textContent = String(value);
              console.log(`   - textarea 设置后 element.value: "${element.value}"`);
              break;
            case "select":
              const selectOption = Array.from(element.options).find(
                opt => opt.value === String(value) ||
                       opt.textContent.trim() === String(value).trim()
              );
              if (selectOption) {
                element.value = selectOption.value;
              } else if (element.options.length > 0) {
                const normalizedValue = String(value).toLowerCase();
                const matchedOption = Array.from(element.options).find(
                  opt => opt.textContent.toLowerCase().includes(normalizedValue) ||
                         opt.value.toLowerCase().includes(normalizedValue)
                );
                if (matchedOption) {
                  element.value = matchedOption.value;
                }
              }
              console.log(`   - select 设置后 element.value: "${element.value}"`);
              break;
            case "checkbox":
              const checkboxValue = String(value).toLowerCase();
              element.checked = checkboxValue === "true" ||
                               checkboxValue === "1" ||
                               checkboxValue === "是" ||
                               checkboxValue === "yes" ||
                               checkboxValue === "on";
              break;
            case "radio":
              const radioGroup = document.querySelectorAll(`input[type="radio"][name="${element.name}"]`);
              const normalizedValue = String(value).toLowerCase();
              radioGroup.forEach(radio => {
                if (radio.value.toLowerCase() === normalizedValue ||
                    radio.id.toLowerCase() === normalizedValue ||
                    radio.parentElement?.textContent?.toLowerCase().includes(normalizedValue)) {
                  radio.checked = true;
                }
              });
              break;
          }

          this.dispatchFieldEvents(element);
          console.log(`   ✅ fillField 完成`);

          resolve(true);
        } catch (error) {
          console.error(`❌ Failed to fill field ${fieldType}:`, error);
          resolve(false);
        }
      }, this.injectDelay);
    });
  }

  dispatchFieldEvents(element) {
    const events = ["input", "change", "blur", "focusout"];
    events.forEach(eventType => {
      element.dispatchEvent(new Event(eventType, { bubbles: true, cancelable: true }));
    });

    if (typeof element.dispatchEvent === "function") {
      const inputEvent = new InputEvent("input", { bubbles: true, cancelable: true, inputType: "insertText", data: element.value });
      element.dispatchEvent(inputEvent);
    }
  }

  showError(message) {
    const existingError = document.querySelector(".ai-autofill-error");
    if (existingError) {
      existingError.remove();
    }

    const errorElement = document.createElement("div");
    errorElement.className = "ai-autofill-error";
    errorElement.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #dc3545;
      color: white;
      padding: 12px 20px;
      border-radius: 6px;
      z-index: 2147483647;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 14px;
      max-width: 300px;
      word-wrap: break-word;
      animation: slideIn 0.3s ease-out;
    `;

    const styleSheet = document.createElement("style");
    styleSheet.textContent = `
      @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
      }
      @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
      }
    `;
    document.head.appendChild(styleSheet);

    errorElement.innerHTML = `
      <div style="display: flex; align-items: center; gap: 8px;">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        <span>${message}</span>
      </div>
    `;

    document.body.appendChild(errorElement);

    setTimeout(() => {
      errorElement.style.animation = "slideOut 0.3s ease-out forwards";
      setTimeout(() => errorElement.remove(), 300);
    }, 4000);
  }

  showSuccess(message) {
    const existingSuccess = document.querySelector(".ai-autofill-success");
    if (existingSuccess) {
      existingSuccess.remove();
    }

    const successElement = document.createElement("div");
    successElement.className = "ai-autofill-success";
    successElement.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #28a745;
      color: white;
      padding: 12px 20px;
      border-radius: 6px;
      z-index: 2147483647;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 14px;
      max-width: 300px;
      word-wrap: break-word;
    `;

    successElement.innerHTML = `
      <div style="display: flex; align-items: center; gap: 8px;">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
          <polyline points="22 4 12 14.01 9 11.01"/>
        </svg>
        <span>${message}</span>
      </div>
    `;

    document.body.appendChild(successElement);

    setTimeout(() => {
      successElement.remove();
    }, 3000);
  }
}

const contentInjector = new ContentInjector();

// 暴露到全局作用域，供content.js使用
window.ContentInjector = ContentInjector;
window.contentInjector = contentInjector;
