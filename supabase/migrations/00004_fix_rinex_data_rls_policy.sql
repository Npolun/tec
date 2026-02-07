-- 修复rinex_data表的INSERT策略
-- 问题：原策略要求'query'权限，但应该要求'upload'权限
-- 解决：删除旧策略，创建新策略

-- 1. 删除旧的INSERT策略
DROP POLICY IF EXISTS "有查询权限的用户可以插入数据" ON rinex_data;

-- 2. 创建新的INSERT策略：要求upload权限
CREATE POLICY "有上传权限的用户可以插入解析数据"
  ON rinex_data
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND has_permission(auth.uid(), 'upload')
  );

-- 3. 添加注释说明
COMMENT ON POLICY "有上传权限的用户可以插入解析数据" ON rinex_data IS 
  '用户上传文件后，Edge Function解析完成会插入数据到此表，需要upload权限';