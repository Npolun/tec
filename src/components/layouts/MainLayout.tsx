import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import {
  Home,
  Upload,
  History,
  Search,
  FileDown,
  Users,
  Database,
  Menu,
} from 'lucide-react';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';

interface NavItem {
  name: string;
  path: string;
  icon: React.ReactNode;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { name: '首页', path: '/', icon: <Home className="h-5 w-5" /> },
  { name: '数据上传', path: '/upload', icon: <Upload className="h-5 w-5" /> },
  { name: '上传历史', path: '/upload-history', icon: <History className="h-5 w-5" /> },
  { name: '数据查询', path: '/query', icon: <Search className="h-5 w-5" /> },
  { name: '导出历史', path: '/export-history', icon: <FileDown className="h-5 w-5" /> },
  { name: '用户管理', path: '/admin/users', icon: <Users className="h-5 w-5" />, adminOnly: true },
  { name: '数据管理', path: '/admin/data', icon: <Database className="h-5 w-5" />, adminOnly: true },
];

function NavLinks({ mobile = false, onNavigate }: { mobile?: boolean; onNavigate?: () => void }) {
  const location = useLocation();
  const { profile } = useAuth();

  const filteredItems = navItems.filter(
    (item) => !item.adminOnly || profile?.role === 'admin'
  );

  return (
    <nav className={cn('space-y-1', mobile ? 'px-2' : '')}>
      {filteredItems.map((item) => {
        const isActive = location.pathname === item.path;
        return (
          <Link
            key={item.path}
            to={item.path}
            onClick={onNavigate}
            className={cn(
              'flex items-center space-x-3 px-4 py-3 rounded-md text-sm transition-colors',
              isActive
                ? 'bg-accent text-accent-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            )}
          >
            {item.icon}
            <span>{item.name}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen w-full">
      {/* 桌面侧边栏 */}
      <aside className="hidden lg:block w-64 border-r border-border bg-sidebar-background shrink-0">
        <div className="sticky top-0 h-screen overflow-y-auto py-6">
          <NavLinks />
        </div>
      </aside>

      {/* 移动端菜单 */}
      <div className="lg:hidden fixed top-20 left-4 z-50">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0">
            <div className="py-6">
              <NavLinks mobile onNavigate={() => {}} />
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {/* 主内容区 */}
      <main className="flex-1 overflow-auto">
        <div className="container mx-auto px-6 py-8">{children}</div>
      </main>
    </div>
  );
}
