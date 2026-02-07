// Edge Function: 解析RINEX文件
// RINEX文件格式说明：
// - 观测文件：如 gxzy0010.17o（文件名+日期+o）
// - 导航文件：如 auto0010.17n（文件名+日期+n）
// - 文件类型通过文件名最后一个字符判断
import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ParseRequest {
  taskId: string;
  fileContent: string;
  fileName: string;
  fileType: 'observation' | 'navigation' | 'text';
}

// 解析RINEX观测文件头部信息
function parseObservationHeader(content: string): Record<string, any> {
  const lines = content.split('\n');
  const header: Record<string, any> = {};
  
  for (const line of lines) {
    if (line.includes('END OF HEADER')) break;
    
    if (line.includes('RINEX VERSION')) {
      header.rinexVersion = line.substring(0, 20).trim();
      header.fileType = line.substring(20, 40).trim();
    } else if (line.includes('MARKER NAME')) {
      header.markerName = line.substring(0, 60).trim();
    } else if (line.includes('APPROX POSITION XYZ')) {
      const coords = line.substring(0, 60).trim().split(/\s+/);
      header.position = {
        x: parseFloat(coords[0]),
        y: parseFloat(coords[1]),
        z: parseFloat(coords[2])
      };
    } else if (line.includes('TIME OF FIRST OBS')) {
      // 提取时间字符串并替换GPS为北京时间
      const timeStr = line.substring(0, 60).trim();
      header.firstObsTime = timeStr.replace(/GPS/gi, '北京时间').replace(/UTC/gi, '北京时间');
    } else if (line.includes('TIME OF LAST OBS')) {
      // 提取时间字符串并替换GPS为北京时间
      const timeStr = line.substring(0, 60).trim();
      header.lastObsTime = timeStr.replace(/GPS/gi, '北京时间').replace(/UTC/gi, '北京时间');
    } else if (line.includes('SYS / # / OBS TYPES')) {
      // RINEX 3.x 格式
      const system = line.substring(0, 1).trim();
      const numObs = parseInt(line.substring(3, 6).trim());
      const obsTypes = [];
      const obsLine = line.substring(7, 60).trim();
      const types = obsLine.split(/\s+/);
      obsTypes.push(...types);
      
      if (!header.observationTypes) {
        header.observationTypes = {};
      }
      header.observationTypes[system] = obsTypes;
    } else if (line.includes('# / TYPES OF OBSERV')) {
      // RINEX 2.x 格式
      const numObs = parseInt(line.substring(0, 6).trim());
      header.observationTypes = line.substring(6, 60).trim().split(/\s+/);
      header.numObservationTypes = numObs;
    }
  }
  
  return header;
}

// 解析观测数据，支持RINEX 2.x和3.x格式
function parseObservationData(content: string, header: Record<string, any>): any[] {
  const lines = content.split('\n');
  
  // 判断RINEX版本
  const version = header.rinexVersion || '';
  const isVersion2 = version.startsWith('2');
  
  if (isVersion2) {
    return parseObservationDataV2(lines, header);
  } else {
    return parseObservationDataV3(lines, header);
  }
}

// 解析RINEX 2.x格式的观测数据
function parseObservationDataV2(lines: string[], header: Record<string, any>): any[] {
  const dataList: any[] = [];
  let inData = false;
  let satelliteData: string[] = [];
  
  // 获取观测类型列表
  const obsTypes: string[] = header.observationTypes || [];
  
  // 判断是否为数据块头部（包含大写字母或?）
  const isBodyHeaderLine = (line: string): boolean => {
    for (const char of line) {
      if (char >= 'A' && char <= 'Z' || char === '?') {
        return true;
      }
    }
    return false;
  };
  
  for (const line of lines) {
    if (line.includes('END OF HEADER')) {
      inData = true;
      continue;
    }
    
    if (!inData) continue;
    
    // 检查是否为数据块头部
    if (isBodyHeaderLine(line)) {
      // 解析时间和卫星信息
      const year = line.substring(1, 3).trim();
      const month = line.substring(4, 6).trim();
      const day = line.substring(7, 9).trim();
      const hour = line.substring(10, 12).trim();
      const minute = line.substring(13, 15).trim();
      const milliseconds = line.substring(15, 26).trim();
      const deviation = line.substring(27, 29).trim();
      const satelliteInfo = line.substring(30).trimEnd();
      
      const data = {
        year,
        month,
        day,
        hour,
        minute,
        milliseconds,
        deviation,
        satellite_info: satelliteInfo,
        satellite_data: [...satelliteData]
      };
      
      satelliteData = [];
      dataList.push(data);
    } else {
      // 存储卫星观测数据行
      satelliteData.push(line);
    }
  }
  
  // 删除最后一个可能重复的数据块
  if (dataList.length > 0) {
    dataList.pop();
  }
  
  // 合并数据块（处理跨行的卫星信息）
  const mergedDataList = mergeDataBlocks(dataList);
  
  // 解析卫星信息
  analyzeSatelliteInfo(mergedDataList);
  
  // 处理卫星数据，将卫星与观测数据一一对应
  const processedDataList = processMultipleSatelliteData(mergedDataList);
  
  // 将观测类型与数据对应
  const finalDataList = processedDataList.map(data => 
    extractSatelliteData(data, obsTypes)
  );
  
  // 只返回前10个历元
  return finalDataList.slice(0, 10);
}

// 合并数据块
function mergeDataBlocks(dataList: any[]): any[] {
  const mergedList: any[] = [];
  let prevData: any = null;
  
  for (const data of dataList) {
    const isEmpty = !data.year && !data.month && !data.day && 
                    !data.hour && !data.minute && !data.milliseconds && 
                    !data.deviation;
    const hasSatInfo = data.satellite_info.trim() !== '';
    
    if (isEmpty && hasSatInfo && prevData) {
      // 合并到上一个数据块
      prevData.satellite_info += data.satellite_info.trim();
      prevData.satellite_data.push(...data.satellite_data);
    } else {
      // 添加新数据块
      mergedList.push({ ...data });
      prevData = mergedList[mergedList.length - 1];
    }
  }
  
  return mergedList;
}

// 解析卫星信息
function analyzeSatelliteInfo(dataList: any[]): void {
  for (const data of dataList) {
    const satInfo = data.satellite_info;
    const numSatellites = parseInt(satInfo.substring(0, 2).trim()) || 0;
    const satelliteNames: string[] = [];
    
    for (let i = 2; i < satInfo.length; i += 3) {
      const satName = satInfo.substring(i, i + 3).trim();
      if (satName) satelliteNames.push(satName);
    }
    
    data.num_satellites = numSatellites;
    data.satellite_names = satelliteNames;
  }
}

// 处理多个卫星数据
function processMultipleSatelliteData(dataList: any[]): any[] {
  return dataList.map(data => processSatelliteData(data));
}

// 处理单个数据块的卫星数据
function processSatelliteData(data: any): any {
  let numSatelliteData = data.satellite_data.length;
  if (numSatelliteData % 2 !== 0) {
    numSatelliteData += 1;
  }
  
  const A = Math.floor(numSatelliteData / data.num_satellites);
  const processedDataBlocks: any[] = [];
  
  let m = 0;
  for (let i = 0; i < data.satellite_data.length; i += A) {
    if (m >= data.satellite_names.length) break;
    
    const satelliteName = data.satellite_names[m];
    const block: any = {};
    block[satelliteName] = data.satellite_data.slice(i, i + A);
    processedDataBlocks.push(block);
    m++;
  }
  
  return {
    ...data,
    process_data: processedDataBlocks
  };
}

// 提取卫星数据并与观测类型对应
function extractSatelliteData(data: any, obsTypes: string[]): any {
  const satelliteData: Record<string, any[]> = {};
  
  // 处理每个卫星的数据
  for (const entry of data.process_data) {
    for (const [satellite, dataLines] of Object.entries(entry)) {
      if (!satelliteData[satellite]) {
        satelliteData[satellite] = [];
      }
      
      let i = 0;
      while (i < (dataLines as string[]).length) {
        const line = (dataLines as string[])[i];
        const processedLine = line.trim().split(/\s+/);
        
        if (i + 1 < (dataLines as string[]).length) {
          const nextLine = (dataLines as string[])[i + 1];
          const nextProcessedLine = nextLine.trim().split(/\s+/);
          const combinedLine = [...processedLine, ...nextProcessedLine];
          satelliteData[satellite].push(combinedLine);
          i += 2;
        } else {
          satelliteData[satellite].push(processedLine);
          i += 1;
        }
      }
    }
  }
  
  // 将观测值与观测类型对应
  const processedSatelliteData: Record<string, any[]> = {};
  for (const [satellite, dataLines] of Object.entries(satelliteData)) {
    processedSatelliteData[satellite] = [];
    
    for (const line of dataLines) {
      const observationMapping: Record<string, string> = {};
      for (let i = 0; i < line.length; i++) {
        if (i < obsTypes.length) {
          observationMapping[obsTypes[i]] = line[i];
        } else {
          observationMapping[`NULL${i - obsTypes.length + 1}`] = line[i];
        }
      }
      processedSatelliteData[satellite].push(observationMapping);
    }
  }
  
  // 构建最终数据结构
  const timestamp = `20${data.year}-${data.month.padStart(2, '0')}-${data.day.padStart(2, '0')} ${data.hour.padStart(2, '0')}:${data.minute.padStart(2, '0')}:${data.milliseconds}`;
  
  return {
    timestamp,
    flag: data.deviation,
    numSatellites: data.num_satellites,
    satellites: processedSatelliteData
  };
}

// 解析RINEX 3.x格式的观测数据
function parseObservationDataV3(lines: string[], header: Record<string, any>): any[] {
  const dataBlocks: any[] = [];
  let inData = false;
  let currentHeader: any = null;
  let currentBody: Record<string, string[]> = {};
  
  // 获取观测类型字典（按卫星系统分组）
  const obsTypesDict: Record<string, string[]> = {};
  if (header.observationTypes && typeof header.observationTypes === 'object') {
    // RINEX 3.x格式：按卫星系统分别定义
    for (const [system, types] of Object.entries(header.observationTypes)) {
      if (Array.isArray(types)) {
        obsTypesDict[system] = types;
      }
    }
  }
  
  for (const line of lines) {
    if (line.includes('END OF HEADER')) {
      inData = true;
      continue;
    }
    
    if (!inData) continue;
    
    // 检查是否是历元行（以 > 开头）
    if (line.startsWith('>')) {
      // 保存上一个数据块
      if (currentHeader !== null) {
        dataBlocks.push({
          header: currentHeader,
          body: currentBody
        });
        currentBody = {};
      }
      
      // 解析新历元的头部信息
      const year = line.substring(2, 6).trim();
      const month = line.substring(7, 9).trim();
      const day = line.substring(10, 12).trim();
      const hour = line.substring(13, 15).trim();
      const minute = line.substring(16, 18).trim();
      const milliseconds = line.substring(19, 28).trim();
      const status = line.substring(30, 31).trim();
      const numSatellites = line.substring(31, 34).trim();
      const deviation = line.substring(35).trim();
      
      currentHeader = {
        year,
        month,
        day,
        hour,
        minute,
        milliseconds,
        status,
        num_satellites: numSatellites,
        deviation
      };
    } else if (line.trim()) {
      // 解析卫星观测数据行
      const satellite = line.substring(0, 3).trim();
      
      if (satellite) {
        // 从第4个字符开始，每16个字符提取一个观测值
        const dataValues: string[] = [];
        for (let i = 3; i < line.length; i += 16) {
          const value = line.substring(i, i + 16).trim();
          if (value) {
            dataValues.push(value);
          }
        }
        
        currentBody[satellite] = dataValues;
      }
    }
  }
  
  // 保存最后一个数据块
  if (currentHeader !== null) {
    dataBlocks.push({
      header: currentHeader,
      body: currentBody
    });
  }
  
  // 将观测值与观测类型对应
  const combinedData = combineDataWithObsTypes(obsTypesDict, dataBlocks);
  
  // 只返回前10个历元
  return combinedData.slice(0, 10);
}

// 将观测值与观测类型对应
function combineDataWithObsTypes(obsTypesDict: Record<string, string[]>, dataBlocks: any[]): any[] {
  const combinedData: any[] = [];
  
  for (const block of dataBlocks) {
    const header = block.header;
    const body = block.body;
    const combinedBody: Record<string, Record<string, string>> = {};
    
    for (const [satellite, values] of Object.entries(body)) {
      const firstLetter = satellite[0]; // 获取卫星系统标识（首字母）
      
      if (obsTypesDict[firstLetter]) {
        const obsTypes = obsTypesDict[firstLetter];
        const combinedSubBody: Record<string, string> = {};
        
        // 将观测值与观测类型一一对应
        for (let i = 0; i < obsTypes.length && i < (values as string[]).length; i++) {
          combinedSubBody[obsTypes[i]] = (values as string[])[i];
        }
        
        combinedBody[satellite] = combinedSubBody;
      }
    }
    
    // 构建最终数据结构
    const timestamp = `${header.year}-${header.month.padStart(2, '0')}-${header.day.padStart(2, '0')} ${header.hour.padStart(2, '0')}:${header.minute.padStart(2, '0')}:${header.milliseconds}`;
    
    combinedData.push({
      timestamp,
      flag: header.status,
      numSatellites: parseInt(header.num_satellites) || 0,
      satellites: combinedBody
    });
  }
  
  return combinedData;
}

// 解析RINEX导航文件头部信息
function parseNavigationHeader(content: string): Record<string, any> {
  const lines = content.split('\n');
  const header: Record<string, any> = {};
  
  for (const line of lines) {
    if (line.includes('END OF HEADER')) break;
    
    if (line.includes('RINEX VERSION')) {
      header.rinexVersion = line.substring(0, 20).trim();
      header.fileType = line.substring(20, 40).trim();
    } else if (line.includes('ION ALPHA')) {
      header.ionAlpha = line.substring(0, 60).trim();
    } else if (line.includes('ION BETA')) {
      header.ionBeta = line.substring(0, 60).trim();
    }
  }
  
  return header;
}

// 解析导航数据，每8行为一个卫星的完整导航数据块
function parseNavigationData(content: string): any[] {
  const lines = content.split('\n');
  const result: any[] = [];
  let inData = false;
  let blockLines: string[] = [];
  
  // 定义数据字段名称（对应第2-8行的数据项）
  const keys = [
    "IODE", "Crs", "deltan", "M0", 
    "Cuc", "e", "Cus", "sqrtA",
    "TOE", "Cic", "OMEGA", "Cis", 
    "i0", "Crc", "omega", "deltaomega",
    "IDOT", "L2code", "GPSweek", "L2Pflag", 
    "sACC", "sHEA", "TGD", "IODC",
    "TTN", "fit", "spare1", "spare2"
  ];
  
  for (const line of lines) {
    // 检查是否到达数据部分
    if (line.includes('END OF HEADER')) {
      inData = true;
      continue;
    }
    
    if (!inData) continue;
    
    // 跳过空行
    if (!line.trim()) continue;
    
    // 将当前行添加到数据块
    blockLines.push(line);
    
    // 每8行组成一个完整的导航数据块
    if (blockLines.length === 8) {
      const dataDict: Record<string, string> = {};
      
      // 处理第一行：卫星PRN和时间信息
      const firstLine = blockLines[0];
      dataDict.sPRN = firstLine.substring(0, 2).trim();
      dataDict.year = firstLine.substring(3, 5).trim();
      dataDict.month = firstLine.substring(6, 8).trim();
      dataDict.day = firstLine.substring(9, 11).trim();
      dataDict.hour = firstLine.substring(12, 14).trim();
      dataDict.minute = firstLine.substring(15, 17).trim();
      dataDict.second = firstLine.substring(18, 22).trim();
      dataDict.sa0 = firstLine.substring(22, 41).trim();
      dataDict.sa1 = firstLine.substring(41, 60).trim();
      dataDict.sa2 = firstLine.substring(60, 79).trim();
      
      // 处理第2-8行：每行4个数据项，每项19个字符
      for (let i = 1; i < 8; i++) {
        const line = blockLines[i];
        // 从第4个字符开始，每19个字符一个数据项
        const items: string[] = [];
        for (let j = 3; j < line.length; j += 19) {
          const item = line.substring(j, j + 19).trim();
          if (item) items.push(item);
        }
        
        // 将数据项映射到对应的字段名
        const rowKeys = keys.slice((i - 1) * 4, i * 4);
        for (let k = 0; k < items.length && k < rowKeys.length; k++) {
          dataDict[rowKeys[k]] = items[k];
        }
      }
      
      result.push(dataDict);
      blockLines = [];
      
      // 限制解析数量，避免处理过大文件
      if (result.length >= 50) break;
    }
  }
  
  // 处理最后一个不完整的数据块（如果有）
  if (blockLines.length > 0 && blockLines.length === 8) {
    const dataDict: Record<string, string> = {};
    const firstLine = blockLines[0];
    dataDict.sPRN = firstLine.substring(0, 2).trim();
    dataDict.year = firstLine.substring(3, 5).trim();
    dataDict.month = firstLine.substring(6, 8).trim();
    dataDict.day = firstLine.substring(9, 11).trim();
    dataDict.hour = firstLine.substring(12, 14).trim();
    dataDict.minute = firstLine.substring(15, 17).trim();
    dataDict.second = firstLine.substring(18, 22).trim();
    dataDict.sa0 = firstLine.substring(22, 41).trim();
    dataDict.sa1 = firstLine.substring(41, 60).trim();
    dataDict.sa2 = firstLine.substring(60, 79).trim();
    
    for (let i = 1; i < 8; i++) {
      const line = blockLines[i];
      const items: string[] = [];
      for (let j = 3; j < line.length; j += 19) {
        const item = line.substring(j, j + 19).trim();
        if (item) items.push(item);
      }
      
      const rowKeys = keys.slice((i - 1) * 4, i * 4);
      for (let k = 0; k < items.length && k < rowKeys.length; k++) {
        dataDict[rowKeys[k]] = items[k];
      }
    }
    
    result.push(dataDict);
  }
  
  return result;
}

Deno.serve(async (req) => {
  // 处理CORS预检请求
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { taskId, fileContent, fileName, fileType }: ParseRequest = await req.json();

    // 根据文件类型解析
    let headerInfo: Record<string, any> = {};
    let parsedData: any[] = [];

    if (fileType === 'observation') {
      headerInfo = parseObservationHeader(fileContent);
      parsedData = parseObservationData(fileContent, headerInfo);
    } else if (fileType === 'navigation') {
      headerInfo = parseNavigationHeader(fileContent);
      parsedData = parseNavigationData(fileContent);
    } else {
      // 文本文件简单处理
      headerInfo = { fileName, fileType: 'text' };
      parsedData = [{ content: fileContent.substring(0, 1000) }]; // 仅存储前1000字符
    }

    // 获取任务信息
    const { data: task, error: taskError } = await supabase
      .from('upload_tasks')
      .select('user_id')
      .eq('task_id', taskId)
      .maybeSingle();

    if (taskError || !task) {
      throw new Error('任务不存在');
    }

    // 插入解析后的数据
    const { error: insertError } = await supabase
      .from('rinex_data')
      .insert({
        task_id: taskId,
        user_id: task.user_id,
        header_info: headerInfo,
        parsed_data: { records: parsedData }
      });

    if (insertError) throw insertError;

    // 更新任务状态为成功
    const { error: updateError } = await supabase
      .from('upload_tasks')
      .update({
        status: 'success',
        end_time: new Date().toISOString(),
        rinex_version: headerInfo.rinexVersion || 'unknown'
      })
      .eq('task_id', taskId);

    if (updateError) throw updateError;

    return new Response(
      JSON.stringify({ success: true, headerInfo, recordCount: parsedData.length }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('解析错误:', error);
    
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
