-- 创建存储桶用于存储RINEX文件
INSERT INTO storage.buckets (id, name, public)
VALUES ('rinex-files', 'rinex-files', false)
ON CONFLICT (id) DO NOTHING;

-- 设置存储桶策略
CREATE POLICY "用户可以上传自己的文件" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'rinex-files' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "用户可以查看自己的文件" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'rinex-files' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "管理员可以查看所有文件" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'rinex-files' AND
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );