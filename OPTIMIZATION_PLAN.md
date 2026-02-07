# 系统优化计划

## 优化需求清单

### 1. 文件上传功能优化 ✅
- [x] 在上传前检测Storage中是否存在同名文件
- [x] 创建DuplicateFileDialog组件提供专业的UI交互
- [x] 实现三个选项：
  - 重命名上传：自动生成带版本号的文件名（如：文件名(1).ext）
  - 覆盖文件：删除旧文件并上传新文件（带二次确认）
  - 取消上传：中止本次上传操作
- [x] 使用Dialog组件替代window.confirm，提供更好的用户体验

### 2. 数据库架构设计与导出功能
- [ ] 创建RINEX 2.x观测数据表 (rinex_observation_v2)
- [ ] 创建RINEX 3.x观测数据表 (rinex_observation_v3)
- [ ] 创建导航数据表 (rinex_navigation)
- [ ] 修改Edge Function，将数据存入对应的专用表
- [ ] 实现Text格式导出（保持原文件名）
- [ ] 实现MAT格式导出（MATLAB格式）

### 3. 数据预览界面数据完整性 ✅
- [x] 在数据详情页面补充站点名称显示
- [x] 在查询结果列表中显示站点名称
- [x] 确保所有关键字段都正确显示

### 4. 数据预览界面时间显示格式 ✅
- [x] 创建时间格式化工具函数（转换为北京时间）
- [x] 更新所有时间显示为 YYYY-MM-DD HH:MM:SS +08:00 格式
- [x] 应用到：数据详情页、查询结果、上传历史、导出历史
- [x] 将RINEX文件头部的时间标识从"GPS"或"UTC"替换为"北京时间"

### 5. 数据查询功能增强
- [x] 现有查询条件：站点名称、RINEX版本、时间范围
- [ ] 扩展查询条件：
  - 坐标范围（X, Y, Z）
  - 观测类型
  - 卫星系统
  - 文件类型（观测/导航）
- [ ] 更新查询表单UI
- [ ] 更新API查询逻辑

## 已完成功能

### 1. 文件上传同名检测（优化版）
- 创建专业的DuplicateFileDialog组件（`src/components/DuplicateFileDialog.tsx`）
- 提供三个明确的选项：
  - **重命名上传**：系统自动生成带版本号的文件名
    - 格式：`文件名(1).ext`、`文件名(2).ext`等
    - 自动查找可用的版本号，避免冲突
  - **覆盖文件**：删除旧文件并上传新文件
    - 提供二次确认对话框，提示操作不可逆
    - 确认后删除旧文件，使用原文件名上传
  - **取消上传**：中止本次上传操作
    - 将文件状态标记为错误，显示"用户取消上传"
- 实现位置：`src/pages/UploadPage.tsx`
- 核心函数：
  - `generateVersionedFileName()`: 生成带版本号的文件名
  - `findAvailableFileName()`: 查找可用的文件名
  - `handleRenameUpload()`: 处理重命名上传
  - `handleOverwriteUpload()`: 处理覆盖上传（带二次确认）
  - `handleCancelUpload()`: 处理取消上传

### 2. 时间格式统一
- 创建时间格式化工具：`src/utils/timeFormat.ts`
- 提供三个函数：
  - `toBeijingTime()`: 转换为北京时间，格式：YYYY-MM-DD HH:MM:SS +08:00
  - `toBeijingTimeDate()`: 转换为北京时间Date对象
  - `formatBeijingTimeShort()`: 简短格式（不含时区）
- 应用到所有页面：
  - DetailPage.tsx
  - QueryPage.tsx
  - UploadHistoryPage.tsx
  - ExportHistoryPage.tsx
- 修改RINEX文件解析逻辑，将时间标识从"GPS"或"UTC"替换为"北京时间"

### 3. 数据完整性
- 数据详情页面已显示站点名称（markerName）
- 查询结果列表已显示站点名称
- 所有关键字段（RINEX版本、文件类型、观测时间、坐标等）都正确显示

## 待实施功能

### 数据库架构优化（工作量大）
需要创建专门的表结构来存储不同版本的RINEX数据：

```sql
-- RINEX 2.x观测数据表
CREATE TABLE rinex_observation_v2 (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  task_id UUID REFERENCES upload_tasks(task_id),
  user_id UUID REFERENCES profiles(id),
  marker_name TEXT,
  rinex_version TEXT,
  position_x DOUBLE PRECISION,
  position_y DOUBLE PRECISION,
  position_z DOUBLE PRECISION,
  first_obs_time TIMESTAMPTZ,
  last_obs_time TIMESTAMPTZ,
  observation_types TEXT[],
  epoch_data JSONB, -- 历元数据
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RINEX 3.x观测数据表
CREATE TABLE rinex_observation_v3 (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  task_id UUID REFERENCES upload_tasks(task_id),
  user_id UUID REFERENCES profiles(id),
  marker_name TEXT,
  rinex_version TEXT,
  position_x DOUBLE PRECISION,
  position_y DOUBLE PRECISION,
  position_z DOUBLE PRECISION,
  first_obs_time TIMESTAMPTZ,
  last_obs_time TIMESTAMPTZ,
  observation_types JSONB, -- 按卫星系统分组
  epoch_data JSONB, -- 历元数据
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 导航数据表
CREATE TABLE rinex_navigation (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  task_id UUID REFERENCES upload_tasks(task_id),
  user_id UUID REFERENCES profiles(id),
  rinex_version TEXT,
  satellite_system TEXT, -- GPS, GLONASS, Galileo, BeiDou
  satellite_data JSONB, -- 卫星导航数据
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### MAT文件导出
- 需要生成MATLAB兼容的数据格式
- 可以使用JSON格式存储，MATLAB可以读取
- 文件扩展名：.mat
- 包含完整的头文件信息和解析数据

### 查询功能增强
- 添加坐标范围查询（X, Y, Z的最小值和最大值）
- 添加观测类型筛选（多选）
- 添加卫星系统筛选（GPS, GLONASS, Galileo, BeiDou）
- 添加文件类型筛选（观测文件/导航文件）
- 更新查询表单UI，使用Accordion或Tabs组织查询条件
- 更新API查询逻辑，支持更复杂的查询条件

## 技术要点

### 同名文件检测
```typescript
// 检查文件是否存在
const { data: existingFiles } = await supabase.storage
  .from('rinex-files')
  .list(`${userId}/uploads`, {
    search: fileName
  });

if (existingFiles && existingFiles.length > 0) {
  // 存在同名文件，询问用户
  const userChoice = window.confirm('...');
  if (userChoice) {
    // 删除旧文件
    await supabase.storage.from('rinex-files').remove([oldFilePath]);
  }
}
```

### 北京时间转换
```typescript
// UTC转北京时间（UTC+8）
function toBeijingTime(utcTime: string): string {
  const date = new Date(utcTime);
  const beijingTime = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds} +08:00`;
}
```

## 下一步计划

1. **优先级高**：查询功能增强（添加更多查询字段）
2. **优先级中**：数据库架构优化（创建专用表）
3. **优先级中**：MAT文件导出功能
