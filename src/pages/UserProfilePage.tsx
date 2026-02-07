import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { updateProfile } from '@/services/api';
import { supabase } from '@/db/supabase';
import { Loader2, Save, Key } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

export default function UserProfilePage() {
  const { profile, refreshProfile } = useAuth();
  const [nickname, setNickname] = useState(profile?.nickname || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);

  const handleSaveProfile = async () => {
    if (!profile) return;

    setSaving(true);
    setMessage('');

    const success = await updateProfile(profile.id, {
      nickname: nickname || null,
      email: email || null,
    });

    if (success) {
      setMessage('保存成功');
      await refreshProfile();
    } else {
      setMessage('保存失败');
    }

    setSaving(false);
  };

  const handleChangePassword = async () => {
    setPasswordMessage('');

    if (newPassword.length < 6) {
      setPasswordMessage('新密码长度至少为6个字符');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordMessage('两次输入的新密码不一致');
      return;
    }

    setChangingPassword(true);

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      setPasswordMessage(`修改失败：${error.message}`);
    } else {
      setPasswordMessage('密码修改成功');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => {
        setDialogOpen(false);
        setPasswordMessage('');
      }, 1500);
    }

    setChangingPassword(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-light text-foreground mb-2">个人中心</h1>
        <p className="text-muted-foreground">管理您的个人信息和账户设置</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-light">基本信息</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label>用户名</Label>
            <Input value={profile?.username || ''} disabled />
            <p className="text-xs text-muted-foreground">用户名不可修改</p>
          </div>

          <div className="space-y-2">
            <Label>角色</Label>
            <Input
              value={profile?.role === 'admin' ? '管理员' : '普通用户'}
              disabled
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="nickname">昵称</Label>
            <Input
              id="nickname"
              placeholder="输入昵称"
              value={nickname || ''}
              onChange={(e) => setNickname(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">邮箱</Label>
            <Input
              id="email"
              type="email"
              placeholder="输入邮箱"
              value={email || ''}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          {message && (
            <Alert>
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}

          <Button onClick={handleSaveProfile} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            <Save className="mr-2 h-4 w-4" />
            保存修改
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-light">账户安全</CardTitle>
        </CardHeader>
        <CardContent>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <Key className="mr-2 h-4 w-4" />
                修改密码
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>修改密码</DialogTitle>
                <DialogDescription>
                  请输入新密码，密码长度至少为6个字符
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="newPassword">新密码</Label>
                  <Input
                    id="newPassword"
                    type="password"
                    placeholder="至少6个字符"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">确认新密码</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    placeholder="再次输入新密码"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>

                {passwordMessage && (
                  <Alert variant={passwordMessage.includes('成功') ? 'default' : 'destructive'}>
                    <AlertDescription>{passwordMessage}</AlertDescription>
                  </Alert>
                )}

                <Button
                  onClick={handleChangePassword}
                  disabled={changingPassword}
                  className="w-full"
                >
                  {changingPassword && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  确认修改
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-light">权限信息</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground mb-1">上传权限</p>
              <p className="font-normal">
                {((profile?.permissions as any)?.upload) ? '✓ 已开通' : '✗ 未开通'}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-1">查询权限</p>
              <p className="font-normal">
                {((profile?.permissions as any)?.query) ? '✓ 已开通' : '✗ 未开通'}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-1">导出权限</p>
              <p className="font-normal">
                {((profile?.permissions as any)?.export) ? '✓ 已开通' : '✗ 未开通'}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-1">管理权限</p>
              <p className="font-normal">
                {((profile?.permissions as any)?.manage) ? '✓ 已开通' : '✗ 未开通'}
              </p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground mt-4">
            * 如需调整权限，请联系管理员
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
