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
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { getAllRinexData, updateRinexDataSharing, getAllUsers } from '@/services/api';
import { Share2, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import type { RinexData, Profile } from '@/types';

export default function AdminDataPage() {
  const { profile } = useAuth();
  const [data, setData] = useState<RinexData[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [selectedData, setSelectedData] = useState<RinexData | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isShared, setIsShared] = useState(false);
  const [shareToAll, setShareToAll] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);

  useEffect(() => {
    if (profile?.role === 'admin') {
      loadData();
      loadUsers();
    }
  }, [profile, page]);

  const loadData = async () => {
    setLoading(true);
    const { data: result, total: count } = await getAllRinexData(
      pageSize,
      (page - 1) * pageSize
    );
    setData(result);
    setTotal(count);
    setLoading(false);
  };

  const loadUsers = async () => {
    const result = await getAllUsers();
    setUsers(result);
  };

  const handleOpenDialog = (item: RinexData) => {
    setSelectedData(item);
    setIsShared(item.is_shared);
    setShareToAll(item.shared_users.length === 0 && item.is_shared);
    setSelectedUsers(item.shared_users);
    setDialogOpen(true);
  };

  const handleSaveSharing = async () => {
    if (!selectedData) return;

    const sharedUsers = shareToAll ? [] : selectedUsers;
    const success = await updateRinexDataSharing(
      selectedData.data_id,
      isShared,
      sharedUsers
    );

    if (success) {
      alert('保存成功');
      setDialogOpen(false);
      loadData();
    } else {
      alert('保存失败');
    }
  };

  const toggleUserSelection = (userId: string) => {
    setSelectedUsers((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId]
    );
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('zh-CN');
  };

  const totalPages = Math.ceil(total / pageSize);

  if (profile?.role !== 'admin') {
    return (
      <Alert variant="destructive">
        <AlertDescription>您没有权限访问此页面</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-light text-foreground mb-2">数据管理</h1>
        <p className="text-muted-foreground">管理系统中所有用户的数据记录</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-light">
            数据记录 ({total} 条)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full bg-muted" />
              ))}
            </div>
          ) : data.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              暂无数据记录
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>站点名称</TableHead>
                      <TableHead>RINEX版本</TableHead>
                      <TableHead>文件类型</TableHead>
                      <TableHead>共享状态</TableHead>
                      <TableHead>创建时间</TableHead>
                      <TableHead>操作</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.map((item) => (
                      <TableRow key={item.data_id}>
                        <TableCell className="font-normal">
                          {item.header_info?.markerName || '-'}
                        </TableCell>
                        <TableCell>{item.header_info?.rinexVersion || '-'}</TableCell>
                        <TableCell>{item.header_info?.fileType || '-'}</TableCell>
                        <TableCell>
                          {item.is_shared ? (
                            <Badge variant="default">
                              {item.shared_users.length === 0
                                ? '公开'
                                : `共享给${item.shared_users.length}人`}
                            </Badge>
                          ) : (
                            <Badge variant="secondary">私有</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDate(item.created_at)}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenDialog(item)}
                          >
                            <Share2 className="mr-1 h-3 w-3" />
                            共享设置
                          </Button>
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>数据共享设置</DialogTitle>
            <DialogDescription>
              配置数据的共享范围和可见性
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div className="flex items-center justify-between">
              <Label>启用共享</Label>
              <Switch checked={isShared} onCheckedChange={setIsShared} />
            </div>

            {isShared && (
              <>
                <div className="flex items-center justify-between">
                  <Label>共享给所有用户</Label>
                  <Switch checked={shareToAll} onCheckedChange={setShareToAll} />
                </div>

                {!shareToAll && (
                  <div className="space-y-2">
                    <Label>选择共享用户</Label>
                    <div className="border border-border rounded-md p-4 max-h-64 overflow-y-auto space-y-2">
                      {users
                        .filter((u) => u.id !== selectedData?.user_id)
                        .map((user) => (
                          <div key={user.id} className="flex items-center space-x-2">
                            <Checkbox
                              id={user.id}
                              checked={selectedUsers.includes(user.id)}
                              onCheckedChange={() => toggleUserSelection(user.id)}
                            />
                            <label
                              htmlFor={user.id}
                              className="text-sm cursor-pointer"
                            >
                              {user.username} ({user.nickname || '无昵称'})
                            </label>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </>
            )}

            <Button onClick={handleSaveSharing} className="w-full">
              保存设置
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
