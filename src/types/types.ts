// 类型定义
export type UserRole = 'user' | 'admin';

export type FileType = 'observation' | 'navigation' | 'text';

export type TaskStatus = 'uploading' | 'parsing' | 'success' | 'failed';

export interface Profile {
  id: string;
  username: string;
  email: string | null;
  nickname: string | null;
  role: UserRole;
  permissions: {
    upload: boolean;
    query: boolean;
    export: boolean;
    manage: boolean;
  };
  created_at: string;
  updated_at: string;
}

export interface UploadTask {
  task_id: string;
  user_id: string;
  original_filename: string;
  file_path: string;
  file_size: number;
  file_type: FileType;
  rinex_version: string | null;
  status: TaskStatus;
  start_time: string;
  end_time: string | null;
  error_message: string | null;
  created_at: string;
}

export interface RinexData {
  data_id: string;
  task_id: string;
  user_id: string;
  header_info: Record<string, any>;
  parsed_data: Record<string, any>;
  is_shared: boolean;
  shared_users: string[];
  created_at: string;
}

export interface ExportTask {
  export_id: string;
  user_id: string;
  data_ids: string[];
  query_criteria: Record<string, any> | null;
  exported_filename: string;
  export_path: string | null;
  export_size: number | null;
  status: TaskStatus;
  export_time: string;
  created_at: string;
}

export interface QueryCriteria {
  markerName?: string;
  startTime?: string;
  endTime?: string;
  rinexVersion?: string;
  fileType?: FileType;
}
