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
      header.firstObsTime = line.substring(0, 60).trim();
    } else if (line.includes('TIME OF LAST OBS')) {
      header.lastObsTime = line.substring(0, 60).trim();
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

// 解析观测数据，按卫星分组
function parseObservationData(content: string, header: Record<string, any>): any[] {
  const lines = content.split('\n');
  const epochs: any[] = [];
  let inData = false;
  let currentEpoch: any = null;
  let currentSatellites: string[] = [];
  let satIndex = 0;
  let lineIndex = 0;
  
  // 获取观测类型列表
  let obsTypes: string[] = [];
  if (header.observationTypes) {
    if (Array.isArray(header.observationTypes)) {
      // RINEX 2.x
      obsTypes = header.observationTypes;
    } else {
      // RINEX 3.x - 使用GPS的观测类型
      obsTypes = header.observationTypes['G'] || [];
    }
  }
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    if (line.includes('END OF HEADER')) {
      inData = true;
      continue;
    }
    
    if (!inData) continue;
    
    // 检查是否是历元行（以 > 开头）
    if (line.startsWith('>')) {
      // 保存上一个历元
      if (currentEpoch && Object.keys(currentEpoch.satellites).length > 0) {
        epochs.push(currentEpoch);
        if (epochs.length >= 10) break; // 只取前10个历元作为示例
      }
      
      // 解析新历元
      const parts = line.trim().split(/\s+/);
      currentEpoch = {
        timestamp: `${parts[1]}-${parts[2].padStart(2, '0')}-${parts[3].padStart(2, '0')} ${parts[4].padStart(2, '0')}:${parts[5].padStart(2, '0')}:${parts[6]}`,
        flag: parts[7],
        numSatellites: parseInt(parts[8] || '0'),
        satellites: {}
      };
      currentSatellites = [];
      satIndex = 0;
      lineIndex = 0;
    } else if (currentEpoch && line.trim()) {
      // 解析卫星观测数据
      // RINEX 3.x 格式：每行一个卫星的所有观测值
      const satId = line.substring(0, 3).trim();
      
      if (satId && satId.length >= 2) {
        // 这是一个卫星ID行
        const satData: Record<string, string> = {};
        const dataLine = line.substring(3).trim();
        
        // 每个观测值占16个字符
        let pos = 0;
        for (let j = 0; j < obsTypes.length && pos < dataLine.length; j++) {
          const obsValue = dataLine.substring(pos, pos + 16).trim();
          if (obsValue) {
            satData[obsTypes[j]] = obsValue;
          }
          pos += 16;
        }
        
        if (Object.keys(satData).length > 0) {
          currentEpoch.satellites[satId] = satData;
        }
      }
    }
  }
  
  // 保存最后一个历元
  if (currentEpoch && Object.keys(currentEpoch.satellites).length > 0) {
    epochs.push(currentEpoch);
  }
  
  return epochs;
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

// 解析导航数据（简化版）
function parseNavigationData(content: string): any[] {
  const lines = content.split('\n');
  const data: any[] = [];
  let inData = false;
  let count = 0;
  
  for (const line of lines) {
    if (line.includes('END OF HEADER')) {
      inData = true;
      continue;
    }
    
    if (inData && line.trim() && count < 100) {
      data.push({ raw: line.trim() });
      count++;
    }
  }
  
  return data;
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
