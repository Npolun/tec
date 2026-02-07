-- 创建用户角色枚举
CREATE TYPE public.user_role AS ENUM ('user', 'admin');

-- 创建文件类型枚举
CREATE TYPE public.file_type AS ENUM ('observation', 'navigation', 'text');

-- 创建任务状态枚举
CREATE TYPE public.task_status AS ENUM ('uploading', 'parsing', 'success', 'failed');

-- 创建用户配置表（同步auth.users）
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  email TEXT,
  nickname TEXT,
  role user_role NOT NULL DEFAULT 'user',
  permissions JSONB NOT NULL DEFAULT '{"upload": true, "query": true, "export": true, "manage": false}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 创建上传任务表
CREATE TABLE public.upload_tasks (
  task_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  original_filename TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  file_type file_type NOT NULL,
  rinex_version TEXT,
  status task_status NOT NULL DEFAULT 'uploading',
  start_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  end_time TIMESTAMPTZ,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 创建RINEX数据记录表
CREATE TABLE public.rinex_data (
  data_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.upload_tasks(task_id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  header_info JSONB NOT NULL DEFAULT '{}'::jsonb,
  parsed_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_shared BOOLEAN NOT NULL DEFAULT false,
  shared_users UUID[] DEFAULT ARRAY[]::UUID[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 创建导出任务表
CREATE TABLE public.export_tasks (
  export_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  data_ids UUID[] NOT NULL,
  query_criteria JSONB,
  exported_filename TEXT NOT NULL,
  export_path TEXT,
  export_size BIGINT,
  status task_status NOT NULL DEFAULT 'uploading',
  export_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 创建索引以提升查询性能
CREATE INDEX idx_upload_tasks_user_id ON public.upload_tasks(user_id);
CREATE INDEX idx_upload_tasks_status ON public.upload_tasks(status);
CREATE INDEX idx_rinex_data_user_id ON public.rinex_data(user_id);
CREATE INDEX idx_rinex_data_task_id ON public.rinex_data(task_id);
CREATE INDEX idx_rinex_data_header_info ON public.rinex_data USING gin(header_info);
CREATE INDEX idx_export_tasks_user_id ON public.export_tasks(user_id);

-- 创建触发器函数：自动更新updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 创建触发器函数：同步auth.users到profiles
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  user_count INT;
  extracted_username TEXT;
BEGIN
  SELECT COUNT(*) INTO user_count FROM profiles;
  
  -- 从email中提取用户名（去掉@miaoda.com）
  extracted_username := SPLIT_PART(NEW.email, '@', 1);
  
  -- 插入profile记录
  INSERT INTO public.profiles (id, username, email, role)
  VALUES (
    NEW.id,
    extracted_username,
    NEW.email,
    CASE WHEN user_count = 0 THEN 'admin'::public.user_role ELSE 'user'::public.user_role END
  );
  RETURN NEW;
END;
$$;

-- 创建触发器：当用户确认后同步到profiles
DROP TRIGGER IF EXISTS on_auth_user_confirmed ON auth.users;
CREATE TRIGGER on_auth_user_confirmed
  AFTER UPDATE ON auth.users
  FOR EACH ROW
  WHEN (OLD.confirmed_at IS NULL AND NEW.confirmed_at IS NOT NULL)
  EXECUTE FUNCTION handle_new_user();