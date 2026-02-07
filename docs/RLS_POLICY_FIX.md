# RLS策略修复说明

## 问题描述
用户上传文件时报错：`new row violates row-level security policy`

## 问题分析

### 问题1：Storage存储桶RLS策略不匹配
**原因**：
- Storage的INSERT策略要求文件路径的第一层文件夹必须是用户UUID
- 策略：`(storage.foldername(name))[1] = uid()`
- 但前端代码使用的路径格式是：`uploads/${userId}/文件名`
- 第一层是 `uploads`，不是用户UUID，导致违反策略

**解决方案**：
修改前端上传路径格式为：`${userId}/uploads/文件名`

**修改文件**：`src/pages/UploadPage.tsx`
```javascript
// 修改前
const filePath = `uploads/${profile.id}/${Date.now()}_${uploadFile.file.name}`;

// 修改后
const filePath = `${profile.id}/uploads/${Date.now()}_${uploadFile.file.name}`;
```

### 问题2：rinex_data表INSERT策略权限检查错误
**原因**：
- 原策略要求用户有 `query` 权限才能插入数据
- 但实际上，插入rinex_data是在文件上传解析后进行的
- 应该检查 `upload` 权限，而不是 `query` 权限

**解决方案**：
删除旧策略，创建新策略检查 `upload` 权限

**SQL修改**：
```sql
-- 删除旧策略
DROP POLICY IF EXISTS "有查询权限的用户可以插入数据" ON rinex_data;

-- 创建新策略
CREATE POLICY "有上传权限的用户可以插入解析数据"
  ON rinex_data
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND has_permission(auth.uid(), 'upload')
  );
```

## 验证步骤

1. **检查用户权限**：
```sql
SELECT id, username, role, permissions
FROM profiles
WHERE username = 'admin';
```
确保用户有 `upload: true` 权限

2. **测试文件上传**：
   - 登录系统
   - 进入"数据上传"页面
   - 上传一个RINEX文件（如 gxzy0010.17o）
   - 确认上传成功，状态变为"完成"

3. **检查数据库**：
```sql
-- 检查上传任务
SELECT task_id, original_filename, status, created_at
FROM upload_tasks
ORDER BY created_at DESC
LIMIT 5;

-- 检查解析数据
SELECT data_id, task_id, created_at
FROM rinex_data
ORDER BY created_at DESC
LIMIT 5;
```

## 相关文件
- `src/pages/UploadPage.tsx` - 文件上传逻辑
- `supabase/migrations/` - 数据库迁移文件
- `supabase/functions/parse-rinex/index.ts` - 文件解析Edge Function

## 注意事项
1. Storage路径格式必须是 `${userId}/...`，第一层必须是用户UUID
2. 所有数据插入操作都需要相应的权限检查
3. Edge Function使用service_role_key可以绕过RLS，但仍需确保数据正确性
