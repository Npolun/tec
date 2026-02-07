import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getStatistics } from '@/services/api';
import { Upload, Database, FileDown, CheckCircle } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

export default function HomePage() {
  const { profile } = useAuth();
  const [stats, setStats] = useState({
    totalUploads: 0,
    successUploads: 0,
    totalData: 0,
    totalExports: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (profile) {
      loadStatistics();
    }
  }, [profile]);

  const loadStatistics = async () => {
    if (!profile) return;
    setLoading(true);
    const data = await getStatistics(profile.id);
    setStats(data);
    setLoading(false);
  };

  const statCards = [
    {
      title: '总上传次数',
      value: stats.totalUploads,
      icon: <Upload className="h-6 w-6 text-muted-foreground" />,
    },
    {
      title: '成功解析',
      value: stats.successUploads,
      icon: <CheckCircle className="h-6 w-6 text-muted-foreground" />,
    },
    {
      title: '数据记录',
      value: stats.totalData,
      icon: <Database className="h-6 w-6 text-muted-foreground" />,
    },
    {
      title: '导出次数',
      value: stats.totalExports,
      icon: <FileDown className="h-6 w-6 text-muted-foreground" />,
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-light text-foreground mb-2">
          欢迎，{profile?.nickname || profile?.username}
        </h1>
        <p className="text-muted-foreground">
          华北电力大学空间物理数据处理系统
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((card, index) => (
          <Card key={index}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-normal text-muted-foreground">
                {card.title}
              </CardTitle>
              {card.icon}
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-8 w-16 bg-muted" />
              ) : (
                <div className="text-3xl font-light">{card.value}</div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-light">系统介绍</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-muted-foreground">
          <p>
            本系统专注于RINEX数据（GNSS观测数据和导航电文）的上传、解析、存储、查询与导出，
            为科研人员提供高效、便捷的数据管理和处理工具。
          </p>
          <div className="space-y-4">
            <h3 className="text-foreground font-normal">主要功能：</h3>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>支持RINEX格式文件上传（观测文件如 .17o、导航文件如 .17n 等）</li>
              <li>自动解析文件头信息和观测数据</li>
              <li>基于元数据的高级查询功能</li>
              <li>数据导出为TXT格式</li>
              <li>完整的上传和导出历史记录</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
