// 时间格式化工具函数

/**
 * 将UTC时间转换为北京时间格式
 * @param utcTime UTC时间字符串
 * @returns 北京时间字符串，格式：YYYY-MM-DD HH:MM:SS +08:00
 */
export function toBeijingTime(utcTime: string | null | undefined): string {
  if (!utcTime) return '-';
  
  try {
    const date = new Date(utcTime);
    
    // 检查日期是否有效
    if (isNaN(date.getTime())) {
      return '-';
    }
    
    // 转换为北京时间（UTC+8）
    const beijingTime = new Date(date.getTime() + 8 * 60 * 60 * 1000);
    
    // 格式化为 YYYY-MM-DD HH:MM:SS +08:00
    const year = beijingTime.getUTCFullYear();
    const month = String(beijingTime.getUTCMonth() + 1).padStart(2, '0');
    const day = String(beijingTime.getUTCDate()).padStart(2, '0');
    const hours = String(beijingTime.getUTCHours()).padStart(2, '0');
    const minutes = String(beijingTime.getUTCMinutes()).padStart(2, '0');
    const seconds = String(beijingTime.getUTCSeconds()).padStart(2, '0');
    
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds} +08:00`;
  } catch (error) {
    console.error('时间转换错误:', error);
    return '-';
  }
}

/**
 * 将UTC时间转换为北京时间Date对象
 * @param utcTime UTC时间字符串
 * @returns 北京时间Date对象
 */
export function toBeijingTimeDate(utcTime: string | null | undefined): Date | null {
  if (!utcTime) return null;
  
  try {
    const date = new Date(utcTime);
    
    // 检查日期是否有效
    if (isNaN(date.getTime())) {
      return null;
    }
    
    // 转换为北京时间（UTC+8）
    return new Date(date.getTime() + 8 * 60 * 60 * 1000);
  } catch (error) {
    console.error('时间转换错误:', error);
    return null;
  }
}

/**
 * 格式化时间为简短格式（不含时区）
 * @param utcTime UTC时间字符串
 * @returns 格式化的时间字符串，格式：YYYY-MM-DD HH:MM:SS
 */
export function formatBeijingTimeShort(utcTime: string | null | undefined): string {
  if (!utcTime) return '-';
  
  try {
    const date = new Date(utcTime);
    
    // 检查日期是否有效
    if (isNaN(date.getTime())) {
      return '-';
    }
    
    // 转换为北京时间（UTC+8）
    const beijingTime = new Date(date.getTime() + 8 * 60 * 60 * 1000);
    
    // 格式化为 YYYY-MM-DD HH:MM:SS
    const year = beijingTime.getUTCFullYear();
    const month = String(beijingTime.getUTCMonth() + 1).padStart(2, '0');
    const day = String(beijingTime.getUTCDate()).padStart(2, '0');
    const hours = String(beijingTime.getUTCHours()).padStart(2, '0');
    const minutes = String(beijingTime.getUTCMinutes()).padStart(2, '0');
    const seconds = String(beijingTime.getUTCSeconds()).padStart(2, '0');
    
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  } catch (error) {
    console.error('时间转换错误:', error);
    return '-';
  }
}
