import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import UploadPage from './pages/UploadPage';
import UploadHistoryPage from './pages/UploadHistoryPage';
import QueryPage from './pages/QueryPage';
import DetailPage from './pages/DetailPage';
import ExportHistoryPage from './pages/ExportHistoryPage';
import UserProfilePage from './pages/UserProfilePage';
import AdminUsersPage from './pages/AdminUsersPage';
import AdminDataPage from './pages/AdminDataPage';
import type { ReactNode } from 'react';

interface RouteConfig {
  name: string;
  path: string;
  element: ReactNode;
  visible?: boolean;
}

const routes: RouteConfig[] = [
  {
    name: '首页',
    path: '/',
    element: <HomePage />
  },
  {
    name: '登录',
    path: '/login',
    element: <LoginPage />,
    visible: false
  },
  {
    name: '注册',
    path: '/register',
    element: <RegisterPage />,
    visible: false
  },
  {
    name: '数据上传',
    path: '/upload',
    element: <UploadPage />
  },
  {
    name: '上传历史',
    path: '/upload-history',
    element: <UploadHistoryPage />
  },
  {
    name: '数据查询',
    path: '/query',
    element: <QueryPage />
  },
  {
    name: '数据详情',
    path: '/data/:dataId',
    element: <DetailPage />,
    visible: false
  },
  {
    name: '导出历史',
    path: '/export-history',
    element: <ExportHistoryPage />
  },
  {
    name: '个人中心',
    path: '/profile',
    element: <UserProfilePage />,
    visible: false
  },
  {
    name: '用户管理',
    path: '/admin/users',
    element: <AdminUsersPage />,
    visible: false
  },
  {
    name: '数据管理',
    path: '/admin/data',
    element: <AdminDataPage />,
    visible: false
  }
];

export default routes;
