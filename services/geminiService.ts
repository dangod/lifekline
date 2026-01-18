import { UserInput, LifeDestinyResult, Gender } from "../types";
import { BAZI_SYSTEM_INSTRUCTION } from "../constants";
import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";

// TODO: 替换为您从 Google AI Studio 获取的 API Key
const API_KEY = "YOUR_GEMINI_API_KEY"; 
const genAI = new GoogleGenerativeAI(API_KEY);

// 辅助函数：确定天干阴阳
const getStemPolarity = (pillar: string): 'YANG' | 'YIN' => {
  if (!pillar) return 'YANG';
  const firstChar = pillar.trim().charAt(0);
  const yangStems = ['甲', '丙', '戊', '庚', '壬'];
  const yinStems = ['乙', '丁', '己', '辛', '癸'];
  
  if (yangStems.includes(firstChar)) return 'YANG';
  if (yinStems.includes(firstChar)) return 'YIN';
  return 'YANG';
};

export const generateLifeAnalysis = async (input: UserInput): Promise<LifeDestinyResult> => {
  
  if (!API_KEY || API_KEY === "YOUR_GEMINI_API_KEY") {
    console.warn("警告: Gemini API Key 尚未设置。");
  }

  // 获取模型实例 (建议使用 1.5 Pro 处理复杂的命理逻辑)
  const model = genAI.getGenerativeModel({ 
    model: "gemini-1.5-pro",
    // 强制模型输出 JSON 格式
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.7,
    },
    // 将系统提示词作为 System Instruction 传入
    systemInstruction: BAZI_SYSTEM_INSTRUCTION,
  });

  const genderStr = input.gender === Gender.MALE ? '男 (乾造)' : '女 (坤造)';
  const startAgeInt = parseInt(input.startAge) || 1;
  const yearStemPolarity = getStemPolarity(input.yearPillar);
  
  // 计算大运排列方向
  const isForward = input.gender === Gender.MALE 
    ? yearStemPolarity === 'YANG' 
    : yearStemPolarity === 'YIN';

  const daYunDirectionStr = isForward ? '顺行 (Forward)' : '逆行 (Backward)';
  const directionExample = isForward 
    ? "例如：第一步是【戊申】，第二步则是【己酉】（顺排）" 
    : "例如：第一步是【戊申】，第二步则是【丁未】（逆排）";

  const userPrompt = `
    请根据以下八字数据进行分析，并生成 JSON 格式的 1-100 岁人生流年数据。
    
    【基本信息】
    性别：${genderStr} | 姓名：${input.name || "未提供"} | 出生年份：${input.birthYear}
    
    【八字四柱】
    年柱：${input.yearPillar} (${yearStemPolarity === '阳' ? '阳' : '阴'})
    月柱：${input.monthPillar}
    日柱：${input.dayPillar}
    时柱：${input.hourPillar}
    
    【大运核心参数】
    1. 起运年龄：${input.startAge} 岁
    2. 第一步大运：${input.firstDaYun}
    3. 排序方向：${daYunDirectionStr} (${directionExample})
    
    要求：
    1. 严格计算 1-100 岁的流年干支(ganZhi)和大运干支(daYun)。
    2. daYun 字段在起运前填"童限"，起运后每10年根据方向更换。
    3. 输出包含 chartPoints 数组和各维度(wealth, marriage等)的评分与分析。
  `;

  try {
    const result = await model.generateContent(userPrompt);
    const response = await result.response;
    const text = response.text();

    if (!text) {
      throw new Error("Gemini 未返回任何内容。");
    }

    // 解析 JSON 数据
    const data = JSON.parse(text);

    // 结构化返回
    return {
      chartData: data.chartPoints || [],
      analysis: {
        bazi: data.bazi || [],
        summary: data.summary || "分析生成失败",
        summaryScore: data.summaryScore || 60,
        industry: data.industry || "未提供",
        industryScore: data.industryScore || 60,
        wealth: data.wealth || "未提供",
        wealthScore: data.wealthScore || 60,
        marriage: data.marriage || "未提供",
        marriageScore: data.marriageScore || 60,
        health: data.health || "未提供",
        healthScore: data.healthScore || 60,
        family: data.family || "未提供",
        familyScore: data.familyScore || 60,
      },
    };
  } catch (error) {
    console.error("Gemini API 调用失败:", error);
    throw error;
  }
};
