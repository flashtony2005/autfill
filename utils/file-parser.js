class FileParser {
  constructor() {
    this.maxFileSize = 10 * 1024 * 1024;
    this.supportedFormats = {
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
      "text/plain": "txt"
    };
  }

  validateFile(file) {
    if (file.size > this.maxFileSize) {
      throw new Error(`File size exceeds limit (max ${this.maxFileSize / 1024 / 1024}MB)`);
    }
    const format = this.supportedFormats[file.type];
    if (!format) {
      throw new Error(`Unsupported file format: ${file.type}. Only Excel(.xlsx) and Word(.docx) files are supported`);
    }
    return format;
  }

  readFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = () => reject(new Error("File read failed"));
      reader.readAsArrayBuffer(file);
    });
  }

  async parseExcel(arrayBuffer) {
    if (typeof window === "undefined" || !window.XLSX) {
      throw new Error("XLSX library not loaded. Please include xlsx.full.min.js");
    }

    const workbook = await window.XLSX.read(arrayBuffer, { type: "array" });
    const result = {
      SheetNames: workbook.SheetNames,
      Sheets: {},
      parsedData: []
    };

    workbook.SheetNames.forEach(sheetName => {
      const sheet = workbook.Sheets[sheetName];
      result.Sheets[sheetName] = sheet;
      const jsonData = window.XLSX.utils.sheet_to_json(sheet);
      if (jsonData.length > 0) {
        result.parsedData.push(...jsonData);
      }
    });

    return result;
  }

  async parseDocx(arrayBuffer) {
    if (typeof window === "undefined" || !window.mammoth) {
      throw new Error("Mammoth library not loaded. Please include mammoth.browser.min.js");
    }

    const result = await window.mammoth.extractRawText({ arrayBuffer });
    return {
      type: "docx",
      value: result.value,
      messages: result.messages
    };
  }

  async parse(file) {
    const format = this.validateFile(file);
    const fileData = await this.readFile(file);

    let parsedResult;
    if (format === "xlsx") {
      parsedResult = await this.parseExcel(fileData);
    } else if (format === "docx") {
      parsedResult = await this.parseDocx(fileData);
    } else {
      throw new Error(`Unsupported format: ${format}`);
    }

    return {
      format,
      fileName: file.name,
      fileSize: file.size,
      lastModified: file.lastModified,
      ...parsedResult
    };
  }

  extractKeyValuePairs(parsedData) {
    if (parsedData.format === "xlsx") {
      const keyValuePairs = {};
      parsedData.parsedData.forEach(row => {
        Object.keys(row).forEach(key => {
          if (!keyValuePairs[key]) {
            keyValuePairs[key] = [];
          }
          keyValuePairs[key].push(row[key]);
        });
      });
      return keyValuePairs;
    } else if (parsedData.format === "docx") {
      const lines = parsedData.value.split("\n").filter(line => line.includes(":"));
      const keyValuePairs = {};
      lines.forEach(line => {
        const colonIndex = line.indexOf(":");
        if (colonIndex > 0) {
          const key = line.substring(0, colonIndex).trim();
          const value = line.substring(colonIndex + 1).trim();
          keyValuePairs[key] = value;
        }
      });
      return keyValuePairs;
    }
    return {};
  }

  getFirstRowData(parsedData) {
    if (parsedData.format === "xlsx" && parsedData.parsedData.length > 0) {
      return parsedData.parsedData[0];
    }
    return {};
  }
}

const fileParser = new FileParser();
export default fileParser;
export { FileParser };
