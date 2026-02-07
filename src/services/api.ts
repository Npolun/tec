// @ts-nocheck
import { supabase } from '@/db/supabase';
import type {
  Profile,
  UploadTask,
  RinexData,
  ExportTask,
  QueryCriteria,
  FileType,
  TaskStatus,
} from '@/types';

// ==================== 用户相关 ====================

export async function getAllUsers(): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('获取用户列表失败:', error);
    return [];
  }
  return data || [];
}

export async function updateUserPermissions(
  userId: string,
  permissions: Profile['permissions']
): Promise<boolean> {
  const { error } = await supabase
    .from('profiles')
    .update({ permissions: permissions as any })
    .eq('id', userId);

  if (error) {
    console.error('更新用户权限失败:', error);
    return false;
  }
  return true;
}

export async function updateUserRole(userId: string, role: 'user' | 'admin'): Promise<boolean> {
  const { error } = await supabase
    .from('profiles')
    .update({ role: role as any })
    .eq('id', userId);

  if (error) {
    console.error('更新用户角色失败:', error);
    return false;
  }
  return true;
}

export async function updateProfile(
  userId: string,
  updates: Partial<Pick<Profile, 'nickname' | 'email'>>
): Promise<boolean> {
  const { error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId);

  if (error) {
    console.error('更新用户信息失败:', error);
    return false;
  }
  return true;
}

// ==================== 上传任务相关 ====================

export async function createUploadTask(
  userId: string,
  filename: string,
  filePath: string,
  fileSize: number,
  fileType: FileType
): Promise<string | null> {
  const { data, error } = await supabase
    .from('upload_tasks')
    .insert({
      user_id: userId,
      original_filename: filename,
      file_path: filePath,
      file_size: fileSize,
      file_type: fileType,
      status: 'uploading' as TaskStatus,
    } as any)
    .select('task_id')
    .maybeSingle();

  if (error) {
    console.error('创建上传任务失败:', error);
    return null;
  }
  return data?.task_id || null;
}

export async function updateUploadTaskStatus(
  taskId: string,
  status: TaskStatus,
  errorMessage?: string
): Promise<boolean> {
  const updates: any = {
    status,
    end_time: new Date().toISOString(),
  };

  if (errorMessage) {
    updates.error_message = errorMessage;
  }

  const { error } = await supabase
    .from('upload_tasks')
    .update(updates)
    .eq('task_id', taskId);

  if (error) {
    console.error('更新上传任务状态失败:', error);
    return false;
  }
  return true;
}

export async function getUploadTasks(
  userId: string,
  limit = 50,
  offset = 0
): Promise<{ tasks: UploadTask[]; total: number }> {
  const { data, error, count } = await supabase
    .from('upload_tasks')
    .select('*', { count: 'exact' })
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    console.error('获取上传任务失败:', error);
    return { tasks: [], total: 0 };
  }
  return { tasks: data || [], total: count || 0 };
}

export async function getAllUploadTasks(
  limit = 50,
  offset = 0
): Promise<{ tasks: UploadTask[]; total: number }> {
  const { data, error, count } = await supabase
    .from('upload_tasks')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    console.error('获取所有上传任务失败:', error);
    return { tasks: [], total: 0 };
  }
  return { tasks: data || [], total: count || 0 };
}

// ==================== RINEX数据相关 ====================

export async function queryRinexData(
  userId: string,
  criteria: QueryCriteria,
  limit = 50,
  offset = 0
): Promise<{ data: RinexData[]; total: number }> {
  let query = supabase
    .from('rinex_data')
    .select('*', { count: 'exact' });

  // 用户只能查看自己的数据或共享数据（RLS会自动处理）
  
  // 根据查询条件过滤
  if (criteria.markerName) {
    query = query.ilike('header_info->>markerName', `%${criteria.markerName}%`);
  }

  if (criteria.rinexVersion) {
    query = query.eq('header_info->>rinexVersion', criteria.rinexVersion);
  }

  if (criteria.startTime) {
    query = query.gte('header_info->>firstObsTime', criteria.startTime);
  }

  if (criteria.endTime) {
    query = query.lte('header_info->>lastObsTime', criteria.endTime);
  }

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    console.error('查询RINEX数据失败:', error);
    return { data: [], total: 0 };
  }
  return { data: data || [], total: count || 0 };
}

export async function getRinexDataById(dataId: string): Promise<RinexData | null> {
  const { data, error } = await supabase
    .from('rinex_data')
    .select('*')
    .eq('data_id', dataId)
    .maybeSingle();

  if (error) {
    console.error('获取RINEX数据详情失败:', error);
    return null;
  }
  return data;
}

export async function updateRinexDataSharing(
  dataId: string,
  isShared: boolean,
  sharedUsers: string[]
): Promise<boolean> {
  const { error } = await supabase
    .from('rinex_data')
    .update({
      is_shared: isShared,
      shared_users: sharedUsers,
    } as any)
    .eq('data_id', dataId);

  if (error) {
    console.error('更新数据共享设置失败:', error);
    return false;
  }
  return true;
}

export async function getAllRinexData(
  limit = 50,
  offset = 0
): Promise<{ data: RinexData[]; total: number }> {
  const { data, error, count } = await supabase
    .from('rinex_data')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    console.error('获取所有RINEX数据失败:', error);
    return { data: [], total: 0 };
  }
  return { data: data || [], total: count || 0 };
}

// ==================== 导出任务相关 ====================

export async function createExportTask(
  userId: string,
  dataIds: string[],
  queryCriteria: QueryCriteria | null,
  filename: string
): Promise<string | null> {
  const { data, error } = await supabase
    .from('export_tasks')
    .insert({
      user_id: userId,
      data_ids: dataIds,
      query_criteria: queryCriteria,
      exported_filename: filename,
      status: 'uploading' as TaskStatus,
    } as any)
    .select('export_id')
    .maybeSingle();

  if (error) {
    console.error('创建导出任务失败:', error);
    return null;
  }
  return data?.export_id || null;
}

export async function updateExportTask(
  exportId: string,
  exportPath: string,
  exportSize: number
): Promise<boolean> {
  const { error } = await supabase
    .from('export_tasks')
    .update({
      export_path: exportPath,
      export_size: exportSize,
      status: 'success' as TaskStatus,
    } as any)
    .eq('export_id', exportId);

  if (error) {
    console.error('更新导出任务失败:', error);
    return false;
  }
  return true;
}

export async function getExportTasks(
  userId: string,
  limit = 50,
  offset = 0
): Promise<{ tasks: ExportTask[]; total: number }> {
  const { data, error, count } = await supabase
    .from('export_tasks')
    .select('*', { count: 'exact' })
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    console.error('获取导出任务失败:', error);
    return { tasks: [], total: 0 };
  }
  return { tasks: data || [], total: count || 0 };
}

// ==================== 统计相关 ====================

export async function getStatistics(userId: string): Promise<{
  totalUploads: number;
  successUploads: number;
  totalData: number;
  totalExports: number;
}> {
  const [uploads, data, exports] = await Promise.all([
    supabase
      .from('upload_tasks')
      .select('status', { count: 'exact', head: true })
      .eq('user_id', userId),
    supabase
      .from('rinex_data')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId),
    supabase
      .from('export_tasks')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId),
  ]);

  const successUploads = await supabase
    .from('upload_tasks')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('status', 'success');

  return {
    totalUploads: uploads.count || 0,
    successUploads: successUploads.count || 0,
    totalData: data.count || 0,
    totalExports: exports.count || 0,
  };
}


// ==================== 用户相关 ====================

