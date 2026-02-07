-- 启用RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.upload_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rinex_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.export_tasks ENABLE ROW LEVEL SECURITY;

-- 创建辅助函数：检查是否为管理员
CREATE OR REPLACE FUNCTION is_admin(uid UUID)
RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = uid AND p.role = 'admin'::user_role
  );
$$;

-- 创建辅助函数：检查用户权限
CREATE OR REPLACE FUNCTION has_permission(uid UUID, perm TEXT)
RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER AS $$
  SELECT COALESCE((
    SELECT (permissions->>perm)::boolean
    FROM profiles
    WHERE id = uid
  ), false);
$$;

-- Profiles表策略
CREATE POLICY "管理员可以查看所有用户" ON profiles
  FOR SELECT TO authenticated USING (is_admin(auth.uid()));

CREATE POLICY "用户可以查看自己的信息" ON profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);

CREATE POLICY "管理员可以更新所有用户" ON profiles
  FOR UPDATE TO authenticated USING (is_admin(auth.uid()));

CREATE POLICY "用户可以更新自己的信息（除角色外）" ON profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id)
  WITH CHECK (role IS NOT DISTINCT FROM (SELECT role FROM profiles WHERE id = auth.uid()));

-- 创建公开视图（用于共享用户信息）
CREATE VIEW public_profiles AS
  SELECT id, username, nickname, role FROM profiles;

-- Upload_tasks表策略
CREATE POLICY "用户可以查看自己的上传任务" ON upload_tasks
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE POLICY "管理员可以查看所有上传任务" ON upload_tasks
  FOR SELECT TO authenticated USING (is_admin(auth.uid()));

CREATE POLICY "有上传权限的用户可以创建上传任务" ON upload_tasks
  FOR INSERT TO authenticated WITH CHECK (
    user_id = auth.uid() AND has_permission(auth.uid(), 'upload')
  );

CREATE POLICY "用户可以更新自己的上传任务" ON upload_tasks
  FOR UPDATE TO authenticated USING (user_id = auth.uid());

CREATE POLICY "管理员可以更新所有上传任务" ON upload_tasks
  FOR UPDATE TO authenticated USING (is_admin(auth.uid()));

-- Rinex_data表策略
CREATE POLICY "用户可以查看自己的数据" ON rinex_data
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE POLICY "用户可以查看共享给所有人的数据" ON rinex_data
  FOR SELECT TO authenticated USING (is_shared = true AND shared_users = ARRAY[]::UUID[]);

CREATE POLICY "用户可以查看共享给自己的数据" ON rinex_data
  FOR SELECT TO authenticated USING (is_shared = true AND auth.uid() = ANY(shared_users));

CREATE POLICY "管理员可以查看所有数据" ON rinex_data
  FOR SELECT TO authenticated USING (is_admin(auth.uid()));

CREATE POLICY "有查询权限的用户可以插入数据" ON rinex_data
  FOR INSERT TO authenticated WITH CHECK (
    user_id = auth.uid() AND has_permission(auth.uid(), 'query')
  );

CREATE POLICY "管理员可以更新所有数据" ON rinex_data
  FOR UPDATE TO authenticated USING (is_admin(auth.uid()));

CREATE POLICY "用户可以更新自己的数据" ON rinex_data
  FOR UPDATE TO authenticated USING (user_id = auth.uid());

-- Export_tasks表策略
CREATE POLICY "用户可以查看自己的导出任务" ON export_tasks
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE POLICY "管理员可以查看所有导出任务" ON export_tasks
  FOR SELECT TO authenticated USING (is_admin(auth.uid()));

CREATE POLICY "有导出权限的用户可以创建导出任务" ON export_tasks
  FOR INSERT TO authenticated WITH CHECK (
    user_id = auth.uid() AND has_permission(auth.uid(), 'export')
  );

CREATE POLICY "用户可以更新自己的导出任务" ON export_tasks
  FOR UPDATE TO authenticated USING (user_id = auth.uid());