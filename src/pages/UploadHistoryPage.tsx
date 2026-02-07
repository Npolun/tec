import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getUploadTasks } from '@/services/api';
import { Skeleton } from '@/components/ui/skeleton';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { UploadTask } from '@/types';
import { toBeijingTime } from '@/utils/timeFormat';

export default function UploadHistoryPage() {
  const { profile } = useAuth();
  const [tasks, setTasks] = useState<UploadTask[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  useEffect(() => {
    if (profile) {
      loadTasks();
    }
  }, [profile, page]);

  const loadTasks = async () => {
    if (!profile) return;
    setLoading(true);
    const { tasks: data, total: count } = await getUploadTasks(
      profile.id,
      pageSize,
      (page - 1) * pageSize
    );
    setTasks(data);
    setTotal(count);
    setLoading(false);
  };

  const getStatusBadge = (status: UploadTask['status']) => {
    const variants: Record<UploadTask['status'], 'default' | 'secondary' | 'destructive' | 'outline'> = {
      uploading: 'secondary',
      parsing: 'secondary',
      success: 'default',
      failed: 'destructive',
    };

    const labels: Record<UploadTask['status'], string> = {
      uploading: '上传中',
      parsing: '解析中',
      success: '成功',
      failed: '失败',
    };

    return <Badge variant={variants[status]}>{labels[status]}</Badge>;
  };

  const getFileTypeName = (type: string) => {
    const names: Record<string, string> = {
      observation: '观测文件',
      navigation: '导航文件',
      text: '文本文件',
    };
    return names[type] || type;
  };

  const formatDate = (dateString: string) => {
    return toBeijingTime(dateString);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-light text-foreground mb-2">上传历史</h1>
        <p className="text-muted-foreground">查看所有上传任务的历史记录</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-light">
            上传记录 ({total} 条)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full bg-muted" />
              ))}
            </div>
          ) : tasks.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              暂无上传记录
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>文件名</TableHead>
                      <TableHead>文件类型</TableHead>
                      <TableHead>RINEX版本</TableHead>
                      <TableHead>文件大小</TableHead>
                      <TableHead>状态</TableHead>
                      <TableHead>上传时间</TableHead>
                      <TableHead>完成时间</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tasks.map((task) => (
                      <TableRow key={task.task_id}>
                        <TableCell className="font-normal">
                          {task.original_filename}
                        </TableCell>
                        <TableCell>{getFileTypeName(task.file_type)}</TableCell>
                        <TableCell>{task.rinex_version || '-'}</TableCell>
                        <TableCell>{formatFileSize(task.file_size)}</TableCell>
                        <TableCell>{getStatusBadge(task.status)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDate(task.start_time)}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {task.end_time ? formatDate(task.end_time) : '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-6">
                  <div className="text-sm text-muted-foreground">
                    第 {page} 页，共 {totalPages} 页
                  </div>
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      上一页
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                    >
                      下一页
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
