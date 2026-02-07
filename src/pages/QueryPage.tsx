import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { queryRinexData } from '@/services/api';
import { Search, Eye, ChevronLeft, ChevronRight } from 'lucide-react';
import type { RinexData, QueryCriteria } from '@/types';

export default function QueryPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [criteria, setCriteria] = useState<QueryCriteria>({});
  const [results, setResults] = useState<RinexData[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const handleSearch = async () => {
    if (!profile) return;

    if (!((profile.permissions as any)?.query)) {
      alert('您没有查询权限');
      return;
    }

    setLoading(true);
    setSearched(true);
    setPage(1);

    const { data, total: count } = await queryRinexData(
      profile.id,
      criteria,
      pageSize,
      0
    );

    setResults(data);
    setTotal(count);
    setLoading(false);
  };

  const handlePageChange = async (newPage: number) => {
    if (!profile) return;
    setLoading(true);
    setPage(newPage);

    const { data, total: count } = await queryRinexData(
      profile.id,
      criteria,
      pageSize,
      (newPage - 1) * pageSize
    );

    setResults(data);
    setTotal(count);
    setLoading(false);
  };

  const handleViewDetail = (dataId: string) => {
    navigate(`/data/${dataId}`);
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleString('zh-CN');
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-light text-foreground mb-2">数据查询</h1>
        <p className="text-muted-foreground">
          根据元数据条件查询RINEX数据记录
        </p>
      </div>

      {!((profile?.permissions as any)?.query) && (
        <Alert variant="destructive">
          <AlertDescription>您没有查询权限，请联系管理员开通</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-light">查询条件</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div className="space-y-2">
              <Label htmlFor="markerName">站点名称</Label>
              <Input
                id="markerName"
                placeholder="输入站点名称"
                value={criteria.markerName || ''}
                onChange={(e) =>
                  setCriteria({ ...criteria, markerName: e.target.value })
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="rinexVersion">RINEX版本</Label>
              <Input
                id="rinexVersion"
                placeholder="例如：2.11 或 3.04"
                value={criteria.rinexVersion || ''}
                onChange={(e) =>
                  setCriteria({ ...criteria, rinexVersion: e.target.value })
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="startTime">开始时间</Label>
              <Input
                id="startTime"
                type="datetime-local"
                value={criteria.startTime || ''}
                onChange={(e) =>
                  setCriteria({ ...criteria, startTime: e.target.value })
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="endTime">结束时间</Label>
              <Input
                id="endTime"
                type="datetime-local"
                value={criteria.endTime || ''}
                onChange={(e) =>
                  setCriteria({ ...criteria, endTime: e.target.value })
                }
              />
            </div>
          </div>

          <Button onClick={handleSearch} disabled={loading || !((profile?.permissions as any)?.query)}>
            <Search className="mr-2 h-4 w-4" />
            查询
          </Button>
        </CardContent>
      </Card>

      {searched && (
        <Card>
          <CardHeader>
            <CardTitle className="text-xl font-light">
              查询结果 ({total} 条)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full bg-muted" />
                ))}
              </div>
            ) : results.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                未找到符合条件的数据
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
                        <TableHead>首次观测时间</TableHead>
                        <TableHead>创建时间</TableHead>
                        <TableHead>操作</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {results.map((data) => (
                        <TableRow key={data.data_id}>
                          <TableCell className="font-normal">
                            {data.header_info?.markerName || '-'}
                          </TableCell>
                          <TableCell>
                            {data.header_info?.rinexVersion || '-'}
                          </TableCell>
                          <TableCell>
                            {data.header_info?.fileType || '-'}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {data.header_info?.firstObsTime || '-'}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatDate(data.created_at)}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleViewDetail(data.data_id)}
                            >
                              <Eye className="mr-1 h-3 w-3" />
                              查看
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
                        onClick={() => handlePageChange(page - 1)}
                        disabled={page === 1}
                      >
                        <ChevronLeft className="h-4 w-4" />
                        上一页
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handlePageChange(page + 1)}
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
      )}
    </div>
  );
}
