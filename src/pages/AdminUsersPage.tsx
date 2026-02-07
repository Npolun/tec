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
import { getAllUsers, updateUserPermissions, updateUserRole } from '@/services/api';
import { Settings } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { Profile } from '@/types';

export default function AdminUsersPage() {
  const { profile } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<Profile | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [permissions, setPermissions] = useState({
    upload: true,
    query: true,
    export: true,
    manage: false,
  });
  const [role, setRole] = useState<'user' | 'admin'>('user');

  useEffect(() => {
    if (profile?.role === 'admin') {
      loadUsers();
    }
  }, [profile]);

  const loadUsers = async () => {
    setLoading(true);
    const data = await getAllUsers();
    setUsers(data);
    setLoading(false);
  };

  const handleOpenDialog = (user: Profile) => {
    setSelectedUser(user);
    setPermissions(user.permissions as any);
    setRole(user.role as any);
    setDialogOpen(true);
  };

  const handleSaveChanges = async () => {
    if (!selectedUser) return;

    const permSuccess = await updateUserPermissions(selectedUser.id, permissions);
    const roleSuccess = await updateUserRole(selectedUser.id, role);

    if (permSuccess && roleSuccess) {
      alert('保存成功');
      setDialogOpen(false);
      loadUsers();
    } else {
      alert('保存失败');
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('zh-CN');
  };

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
        <h1 className="text-3xl font-light text-foreground mb-2">用户管理</h1>
        <p className="text-muted-foreground">管理系统用户和权限配置</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-light">
            用户列表 ({users.length} 人)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full bg-muted" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>用户名</TableHead>
                    <TableHead>昵称</TableHead>
                    <TableHead>邮箱</TableHead>
                    <TableHead>角色</TableHead>
                    <TableHead>注册时间</TableHead>
                    <TableHead>操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-normal">{user.username}</TableCell>
                      <TableCell>{user.nickname || '-'}</TableCell>
                      <TableCell>{user.email || '-'}</TableCell>
                      <TableCell>
                        <Badge variant={user.role === 'admin' ? 'default' : 'secondary'}>
                          {user.role === 'admin' ? '管理员' : '普通用户'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDate(user.created_at)}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenDialog(user)}
                          disabled={user.id === profile.id}
                        >
                          <Settings className="mr-1 h-3 w-3" />
                          配置
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>配置用户权限</DialogTitle>
            <DialogDescription>
              为 {selectedUser?.username} 配置角色和权限
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div className="space-y-2">
              <Label>用户角色</Label>
              <Select value={role} onValueChange={(v) => setRole(v as 'user' | 'admin')}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">普通用户</SelectItem>
                  <SelectItem value="admin">管理员</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-4">
              <Label>功能权限</Label>
              <div className="flex items-center justify-between">
                <span className="text-sm">上传权限</span>
                <Switch
                  checked={permissions.upload}
                  onCheckedChange={(checked) =>
                    setPermissions({ ...permissions, upload: checked })
                  }
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">查询权限</span>
                <Switch
                  checked={permissions.query}
                  onCheckedChange={(checked) =>
                    setPermissions({ ...permissions, query: checked })
                  }
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">导出权限</span>
                <Switch
                  checked={permissions.export}
                  onCheckedChange={(checked) =>
                    setPermissions({ ...permissions, export: checked })
                  }
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">管理权限</span>
                <Switch
                  checked={permissions.manage}
                  onCheckedChange={(checked) =>
                    setPermissions({ ...permissions, manage: checked })
                  }
                />
              </div>
            </div>

            <Button onClick={handleSaveChanges} className="w-full">
              保存修改
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}


