import { useState, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { createUploadTask, updateUploadTaskStatus } from '@/services/api';
import { supabase } from '@/db/supabase';
import { Upload, FileText, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import DuplicateFileDialog from '@/components/DuplicateFileDialog';
import type { FileType } from '@/types';

interface UploadFile {
  file: File;
  status: 'pending' | 'uploading' | 'parsing' | 'success' | 'error';
  progress: number;
  error?: string;
  taskId?: string;
}

interface DuplicateFileInfo {
  index: number;
  fileName: string;
  originalName: string;
}

export default function UploadPage() {
  const { profile } = useAuth();
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [duplicateFile, setDuplicateFile] = useState<DuplicateFileInfo | null>(null);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const newFiles: UploadFile[] = acceptedFiles.map((file) => ({
      file,
      status: 'pending',
      progress: 0,
    }));
    setFiles((prev) => [...prev, ...newFiles]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/octet-stream': ['.o', '.n', '.17o', '.17n', '.18o', '.18n', '.19o', '.19n', '.20o', '.20n', '.21o', '.21n', '.22o', '.22n', '.23o', '.23n', '.24o', '.24n'],
      'text/plain': ['.txt'],
    },
    disabled: uploading,
  });

  const getFileType = (filename: string): FileType => {
    // RINEX文件格式：文件名+日期+类型标识
    // 例如：gxzy0010.17o (观测文件), auto0010.17n (导航文件)
    // 检查文件名的最后一个字符来判断类型
    const lastChar = filename.toLowerCase().slice(-1);
    if (lastChar === 'o') return 'observation';
    if (lastChar === 'n') return 'navigation';
    return 'text';
  };

  // 生成带版本号的文件名
  const generateVersionedFileName = (fileName: string, version: number): string => {
    const lastDotIndex = fileName.lastIndexOf('.');
    if (lastDotIndex === -1) {
      return `${fileName}(${version})`;
    }
    const nameWithoutExt = fileName.substring(0, lastDotIndex);
    const ext = fileName.substring(lastDotIndex);
    return `${nameWithoutExt}(${version})${ext}`;
  };

  // 查找可用的文件名（带版本号）
  const findAvailableFileName = async (userId: string, originalFileName: string): Promise<string> => {
    let version = 1;
    let newFileName = generateVersionedFileName(originalFileName, version);
    
    while (true) {
      const { data: existingFiles } = await supabase.storage
        .from('rinex-files')
        .list(`${userId}/uploads`, {
          search: newFileName
        });
      
      if (!existingFiles || existingFiles.length === 0) {
        return newFileName;
      }
      
      version++;
      newFileName = generateVersionedFileName(originalFileName, version);
      
      // 防止无限循环
      if (version > 100) {
        return `${Date.now()}_${originalFileName}`;
      }
    }
  };

  const uploadFile = async (uploadFile: UploadFile, index: number, forceFileName?: string) => {
    if (!profile) return;

    try {
      // 更新状态为上传中
      setFiles((prev) =>
        prev.map((f, i) => (i === index ? { ...f, status: 'uploading', progress: 10 } : f))
      );

      const fileType = getFileType(uploadFile.file.name);
      const fileName = forceFileName || uploadFile.file.name;
      
      // 如果没有强制指定文件名，检查是否存在同名文件
      if (!forceFileName) {
        const { data: existingFiles } = await supabase.storage
          .from('rinex-files')
          .list(`${profile.id}/uploads`, {
            search: fileName
          });
        
        if (existingFiles && existingFiles.length > 0) {
          // 存在同名文件，显示对话框
          setDuplicateFile({
            index,
            fileName,
            originalName: uploadFile.file.name
          });
          // 暂停上传，等待用户选择
          setFiles((prev) =>
            prev.map((f, i) => (i === index ? { ...f, status: 'pending', progress: 0 } : f))
          );
          return;
        }
      }
      
      // 修复：文件路径第一层必须是用户ID，以符合Storage RLS策略
      const filePath = `${profile.id}/uploads/${Date.now()}_${fileName}`;

      // 创建上传任务
      const taskId = await createUploadTask(
        profile.id,
        fileName,
        filePath,
        uploadFile.file.size,
        fileType
      );

      if (!taskId) {
        throw new Error('创建上传任务失败');
      }

      setFiles((prev) =>
        prev.map((f, i) => (i === index ? { ...f, taskId, progress: 30 } : f))
      );

      // 上传文件到Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from('rinex-files')
        .upload(filePath, uploadFile.file);

      if (uploadError) throw uploadError;

      setFiles((prev) =>
        prev.map((f, i) => (i === index ? { ...f, status: 'parsing', progress: 60 } : f))
      );

      // 读取文件内容
      const fileContent = await uploadFile.file.text();

      // 调用Edge Function解析文件
      const { data: parseResult, error: parseError } = await supabase.functions.invoke(
        'parse-rinex',
        {
          body: {
            taskId,
            fileContent,
            fileName: uploadFile.file.name,
            fileType,
          },
        }
      );

      if (parseError) throw parseError;

      // 更新状态为成功
      setFiles((prev) =>
        prev.map((f, i) =>
          i === index ? { ...f, status: 'success', progress: 100 } : f
        )
      );
    } catch (error: any) {
      console.error('上传失败:', error);
      setFiles((prev) =>
        prev.map((f, i) =>
          i === index
            ? { ...f, status: 'error', error: error.message || '上传失败' }
            : f
        )
      );

      // 更新任务状态为失败
      if (uploadFile.taskId) {
        await updateUploadTaskStatus(uploadFile.taskId, 'failed', error.message);
      }
    }
  };

  // 处理重命名上传
  const handleRenameUpload = async () => {
    if (!duplicateFile || !profile) return;
    
    const { index, originalName } = duplicateFile;
    setDuplicateFile(null);
    
    // 查找可用的文件名
    const newFileName = await findAvailableFileName(profile.id, originalName);
    
    // 使用新文件名上传
    await uploadFile(files[index], index, newFileName);
  };

  // 处理覆盖上传
  const handleOverwriteUpload = async () => {
    if (!duplicateFile || !profile) return;
    
    const { index, fileName } = duplicateFile;
    
    // 二次确认
    const confirmed = window.confirm(
      `确定要覆盖文件"${fileName}"吗？\n\n此操作不可逆，原文件将被永久删除。`
    );
    
    if (!confirmed) {
      setDuplicateFile(null);
      return;
    }
    
    setDuplicateFile(null);
    
    // 删除旧文件
    const { data: existingFiles } = await supabase.storage
      .from('rinex-files')
      .list(`${profile.id}/uploads`, {
        search: fileName
      });
    
    if (existingFiles && existingFiles.length > 0) {
      const oldFilePath = `${profile.id}/uploads/${existingFiles[0].name}`;
      await supabase.storage.from('rinex-files').remove([oldFilePath]);
    }
    
    // 使用原文件名上传
    await uploadFile(files[index], index, fileName);
  };

  // 处理取消上传
  const handleCancelUpload = () => {
    if (!duplicateFile) return;
    
    const { index } = duplicateFile;
    setDuplicateFile(null);
    
    // 标记为错误状态
    setFiles((prev) =>
      prev.map((f, i) => 
        i === index 
          ? { ...f, status: 'error', error: '用户取消上传' } 
          : f
      )
    );
  };

  const handleUploadAll = async () => {
    if (!((profile?.permissions as any)?.upload)) {
      alert('您没有上传权限');
      return;
    }

    setUploading(true);

    for (let i = 0; i < files.length; i++) {
      if (files[i].status === 'pending') {
        await uploadFile(files[i], i);
      }
    }

    setUploading(false);
  };

  const handleClearAll = () => {
    setFiles([]);
  };

  const getStatusIcon = (status: UploadFile['status']) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'error':
        return <XCircle className="h-5 w-5 text-destructive" />;
      case 'uploading':
      case 'parsing':
        return <Loader2 className="h-5 w-5 animate-spin text-primary" />;
      default:
        return <FileText className="h-5 w-5 text-muted-foreground" />;
    }
  };

  const getStatusText = (status: UploadFile['status']) => {
    switch (status) {
      case 'pending':
        return '等待上传';
      case 'uploading':
        return '上传中';
      case 'parsing':
        return '解析中';
      case 'success':
        return '完成';
      case 'error':
        return '失败';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-light text-foreground mb-2">数据上传</h1>
        <p className="text-muted-foreground">
          上传RINEX格式文件（如 gxzy0010.17o、auto0010.17n 等）进行解析和存储
        </p>
      </div>

      {!((profile?.permissions as any)?.upload) && (
        <Alert variant="destructive">
          <AlertDescription>您没有上传权限，请联系管理员开通</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-light">选择文件</CardTitle>
        </CardHeader>
        <CardContent>
          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-lg p-12 text-center cursor-pointer transition-colors ${
              isDragActive
                ? 'border-primary bg-accent'
                : 'border-border hover:border-primary hover:bg-accent'
            } ${uploading ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <input {...getInputProps()} />
            <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-foreground mb-2">
              {isDragActive ? '释放文件以上传' : '拖拽文件到此处，或点击选择文件'}
            </p>
            <p className="text-sm text-muted-foreground">
              支持 RINEX 格式文件（如 .17o, .17n, .18o, .18n 等）和 .txt 文件
            </p>
          </div>
        </CardContent>
      </Card>

      {files.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-xl font-light">
              文件列表 ({files.length})
            </CardTitle>
            <div className="flex space-x-2">
              <Button
                onClick={handleUploadAll}
                disabled={uploading || !((profile?.permissions as any)?.upload)}
              >
                {uploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                开始上传
              </Button>
              <Button variant="outline" onClick={handleClearAll} disabled={uploading}>
                清空列表
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {files.map((uploadFile, index) => (
                <div key={index} className="border border-border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-3">
                      {getStatusIcon(uploadFile.status)}
                      <div>
                        <p className="text-sm font-normal">{uploadFile.file.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {(uploadFile.file.size / 1024).toFixed(2)} KB
                        </p>
                      </div>
                    </div>
                    <span className="text-sm text-muted-foreground">
                      {getStatusText(uploadFile.status)}
                    </span>
                  </div>
                  {(uploadFile.status === 'uploading' || uploadFile.status === 'parsing') && (
                    <Progress value={uploadFile.progress} className="h-1" />
                  )}
                  {uploadFile.error && (
                    <p className="text-xs text-destructive mt-2">{uploadFile.error}</p>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 同名文件处理对话框 */}
      {duplicateFile && (
        <DuplicateFileDialog
          open={!!duplicateFile}
          fileName={duplicateFile.fileName}
          onRename={handleRenameUpload}
          onOverwrite={handleOverwriteUpload}
          onCancel={handleCancelUpload}
        />
      )}
    </div>
  );
}
