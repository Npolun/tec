import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { getRinexDataById, createExportTask } from '@/services/api';
import { ArrowLeft, Download, Loader2 } from 'lucide-react';
import type { RinexData } from '@/types';
import { toBeijingTime } from '@/utils/timeFormat';

export default function DetailPage() {
  const { dataId } = useParams<{ dataId: string }>();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<RinexData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (dataId) {
      loadData();
    }
  }, [dataId]);

  const loadData = async () => {
    if (!dataId) return;
    setLoading(true);
    const result = await getRinexDataById(dataId);
    setData(result);
    setLoading(false);
  };

  const handleExport = async () => {
    if (!profile || !data) return;

    if (!(profile.permissions as any).export) {
      alert('您没有导出权限');
      return;
    }

    setExporting(true);

    const filename = `export_${data.data_id}_${Date.now()}.txt`;
    const exportId = await createExportTask(profile.id, [data.data_id], null, filename);

    if (exportId) {
      // 生成导出内容
      const content = generateExportContent(data);
      const blob = new Blob([content], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);

      alert('导出成功');
    } else {
      alert('导出失败');
    }

    setExporting(false);
  };

  const generateExportContent = (data: RinexData): string => {
    let content = '========== RINEX数据导出 ==========\n\n';
    content += '【头文件信息】\n';
    content += JSON.stringify(data.header_info, null, 2);
    content += '\n\n【观测数据】\n';
    content += JSON.stringify(data.parsed_data, null, 2);
    content += '\n\n========== 导出完成 ==========\n';
    return content;
  };

  const formatDate = (dateString: string) => {
    return toBeijingTime(dateString);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64 bg-muted" />
        <Skeleton className="h-96 w-full bg-muted" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <Alert variant="destructive">
          <AlertDescription>数据不存在或您没有权限查看</AlertDescription>
        </Alert>
        <Button variant="outline" onClick={() => navigate('/query')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          返回查询
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-light text-foreground mb-2">数据详情</h1>
          <p className="text-muted-foreground">查看RINEX数据的完整信息</p>
        </div>
        <div className="flex space-x-2">
          <Button variant="outline" onClick={() => navigate(-1)}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            返回
          </Button>
          <Button
            onClick={handleExport}
            disabled={exporting || !(profile?.permissions as any)?.export}
          >
            {exporting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            <Download className="mr-2 h-4 w-4" />
            导出数据
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-light">头文件信息</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground mb-1">站点名称</p>
              <p className="font-normal">{data.header_info?.markerName || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-1">RINEX版本</p>
              <p className="font-normal">{data.header_info?.rinexVersion || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-1">文件类型</p>
              <p className="font-normal">{data.header_info?.fileType || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-1">首次观测时间</p>
              <p className="font-normal">{data.header_info?.firstObsTime || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-1">末次观测时间</p>
              <p className="font-normal">{data.header_info?.lastObsTime || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-1">创建时间</p>
              <p className="font-normal">{formatDate(data.created_at)}</p>
            </div>
            {data.header_info?.position && (
              <>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">坐标 X</p>
                  <p className="font-normal">{data.header_info.position.x}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">坐标 Y</p>
                  <p className="font-normal">{data.header_info.position.y}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">坐标 Z</p>
                  <p className="font-normal">{data.header_info.position.z}</p>
                </div>
              </>
            )}
            {data.header_info?.numObservationTypes && (
              <div>
                <p className="text-sm text-muted-foreground mb-1">观测类型数量</p>
                <p className="font-normal">{data.header_info.numObservationTypes}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-light">
            {data.header_info?.fileType?.includes('NAVIGATION') || 
             data.header_info?.fileType?.includes('N') ? '导航数据示例' : '观测数据示例'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* 观测数据展示（按历元） */}
            {data.parsed_data?.records && Array.isArray(data.parsed_data.records) && 
             data.parsed_data.records.length > 0 && 
             data.parsed_data.records[0]?.satellites ? (
              data.parsed_data.records.slice(0, 3).map((epoch: any, idx: number) => (
                <div key={idx} className="border border-border rounded-md p-4">
                  <div className="mb-3">
                    <span className="text-sm font-medium text-foreground">
                      历元时间：{epoch.timestamp || '-'}
                    </span>
                    <span className="ml-4 text-sm text-muted-foreground">
                      卫星数量：{epoch.numSatellites || Object.keys(epoch.satellites || {}).length}
                    </span>
                  </div>
                  <div className="bg-muted p-4 rounded-md overflow-x-auto">
                    <pre className="text-xs text-foreground">
                      {JSON.stringify(epoch.satellites, null, 2)}
                    </pre>
                  </div>
                </div>
              ))
            ) : 
            /* 导航数据展示（按卫星） */
            Array.isArray(data.parsed_data?.records) && data.parsed_data.records.length > 0 ? (
              data.parsed_data.records.slice(0, 5).map((satellite: any, idx: number) => (
                <div key={idx} className="border border-border rounded-md p-4">
                  <div className="mb-3">
                    <span className="text-sm font-medium text-foreground">
                      卫星PRN：{satellite.sPRN || '-'}
                    </span>
                    <span className="ml-4 text-sm text-muted-foreground">
                      历元时间：{satellite.year && satellite.month && satellite.day ? 
                        `20${satellite.year}-${satellite.month}-${satellite.day} ${satellite.hour}:${satellite.minute}:${satellite.second}` : '-'}
                    </span>
                  </div>
                  <div className="bg-muted p-4 rounded-md overflow-x-auto">
                    <pre className="text-xs text-foreground">
                      {JSON.stringify(satellite, null, 2)}
                    </pre>
                  </div>
                </div>
              ))
            ) : (
              <div className="bg-muted p-4 rounded-md overflow-x-auto">
                <pre className="text-xs text-foreground">
                  {JSON.stringify(data.parsed_data, null, 2)}
                </pre>
              </div>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-4">
            * 此处仅显示部分数据示例，完整数据请导出查看
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
