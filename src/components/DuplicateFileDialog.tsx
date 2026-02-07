import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle } from 'lucide-react';

interface DuplicateFileDialogProps {
  open: boolean;
  fileName: string;
  onRename: () => void;
  onOverwrite: () => void;
  onCancel: () => void;
}

export default function DuplicateFileDialog({
  open,
  fileName,
  onRename,
  onOverwrite,
  onCancel,
}: DuplicateFileDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
            </div>
            <DialogTitle className="text-xl font-light">检测到同名文件</DialogTitle>
          </div>
          <DialogDescription className="pt-4 text-base">
            目标目录下已存在文件：
            <span className="block mt-2 font-medium text-foreground">
              {fileName}
            </span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-4">
          <p className="text-sm text-muted-foreground">
            请选择以下操作之一：
          </p>
          <div className="space-y-2">
            <div className="flex items-start gap-2 text-sm">
              <span className="font-medium text-foreground">选项一：</span>
              <span className="text-muted-foreground">
                重命名上传（系统将自动为文件添加版本号）
              </span>
            </div>
            <div className="flex items-start gap-2 text-sm">
              <span className="font-medium text-foreground">选项二：</span>
              <span className="text-muted-foreground">
                覆盖现有文件（此操作不可逆，请谨慎选择）
              </span>
            </div>
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button
            variant="outline"
            onClick={onCancel}
            className="w-full sm:w-auto"
          >
            取消上传
          </Button>
          <Button
            variant="secondary"
            onClick={onRename}
            className="w-full sm:w-auto"
          >
            重命名上传
          </Button>
          <Button
            variant="destructive"
            onClick={onOverwrite}
            className="w-full sm:w-auto"
          >
            覆盖文件
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
