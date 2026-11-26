import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { RefreshCw, CheckCircle, XCircle, Clock, AlertTriangle } from 'lucide-react';
import api from '../lib/api';
import { formatDateTime } from '../lib/utils';

export default function Replication() {
  const [logs, setLogs] = useState<any[]>([]);
  const [queue, setQueue] = useState<any[]>([]);
  const [conflicts, setConflicts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState('');

  const fetchAll = async () => {
    try {
      setLoading(true);
      setError('');
      const [logsRes, qRes, confRes] = await Promise.all([
        api.get('/replication/logs'),
        api.get('/replication/queue'),
        api.get('/replication/conflicts'),
      ]);
      setLogs(logsRes || []);
      setQueue(qRes || []);
      setConflicts(confRes || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load replication data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      await api.post('/replication/sync', {});
      await fetchAll();
    } catch (e: any) {
      alert(e.response?.data?.error || 'Sync failed');
    } finally {
      setIsSyncing(false);
    }
  };

  const successCount = logs.filter(l => (l.STATUS || '').toUpperCase() === 'SUCCESS').length;
  const failedCount = logs.filter(l => (l.STATUS || '').toUpperCase() === 'FAILED').length;
  const pendingCount = queue.filter(q => (q.STATUS || '').toUpperCase() === 'PENDING').length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy">Replication Monitor</h1>
          <p className="text-gray-600 mt-1">Monitor medicine master replication across branches</p>
        </div>
        <Button onClick={handleSync} disabled={isSyncing}>
          <RefreshCw className={`w-4 h-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
          {isSyncing ? 'Syncing...' : 'Sync Now'}
        </Button>
      </div>

      {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>}

      {/* Replication Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg"><CheckCircle className="w-5 h-5 text-green-600" /></div>
              <div><p className="text-sm text-gray-600">Successful</p><p className="text-2xl font-bold text-green-600">{successCount}</p></div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-100 rounded-lg"><XCircle className="w-5 h-5 text-red-600" /></div>
              <div><p className="text-sm text-gray-600">Failed</p><p className="text-2xl font-bold text-red-600">{failedCount}</p></div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-yellow-100 rounded-lg"><Clock className="w-5 h-5 text-yellow-600" /></div>
              <div><p className="text-sm text-gray-600">Pending Queue</p><p className="text-2xl font-bold text-yellow-600">{pendingCount}</p></div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-100 rounded-lg"><AlertTriangle className="w-5 h-5 text-orange-600" /></div>
              <div><p className="text-sm text-gray-600">Conflicts</p><p className="text-2xl font-bold text-orange-600">{conflicts.length}</p></div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Replication Logs */}
      <Card>
        <CardHeader><CardTitle>Replication Logs</CardTitle></CardHeader>
        <CardContent className="p-0">
          {loading ? <div className="p-6 text-center text-gray-500">Loading logs...</div> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Medicine</TableHead>
                  <TableHead>Operation</TableHead>
                  <TableHead>Target Site</TableHead>
                  <TableHead>Attempt</TableHead>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-6 text-gray-500">No replication logs found</TableCell></TableRow>
                ) : logs.map((log) => (
                  <TableRow key={log.LOG_ID}>
                    <TableCell className="font-medium">{log.MEDICINE_NAME || `MED-${log.MEDICINE_ID}`}</TableCell>
                    <TableCell><Badge variant="default">{log.OPERATION}</Badge></TableCell>
                    <TableCell>{log.SITE_KEY}</TableCell>
                    <TableCell>{log.ATTEMPT_NO}</TableCell>
                    <TableCell>{log.STARTED_AT ? formatDateTime(log.STARTED_AT) : '-'}</TableCell>
                    <TableCell>
                      <Badge variant={log.STATUS === 'SUCCESS' ? 'success' : log.STATUS === 'FAILED' ? 'error' : 'warning'}>
                        {log.STATUS}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Replication Queue */}
      <Card>
        <CardHeader><CardTitle>Replication Queue</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Operation</TableHead>
                <TableHead>Medicine</TableHead>
                <TableHead>Version</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Attempts</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {queue.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="text-center py-6 text-gray-500">Replication queue is empty</TableCell></TableRow>
              ) : queue.map((item) => (
                <TableRow key={item.QUEUE_ID}>
                  <TableCell><Badge variant="default">{item.OPERATION}</Badge></TableCell>
                  <TableCell className="font-medium">{item.MEDICINE_NAME || `MED-${item.MEDICINE_ID}`}</TableCell>
                  <TableCell>v{item.VERSION_NO}</TableCell>
                  <TableCell>
                    <Badge variant={item.STATUS === 'COMPLETED' ? 'success' : item.STATUS === 'FAILED' ? 'error' : 'warning'}>
                      {item.STATUS}
                    </Badge>
                  </TableCell>
                  <TableCell>{item.ATTEMPTS}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Replication Conflicts */}
      {conflicts.length > 0 && (
        <Card className="border-orange-200">
          <CardHeader><CardTitle className="text-orange-800">Replication Conflicts</CardTitle></CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Medicine</TableHead>
                  <TableHead>Site</TableHead>
                  <TableHead>Conflict Type</TableHead>
                  <TableHead>Detected At</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {conflicts.map((c) => (
                  <TableRow key={c.CONFLICT_ID}>
                    <TableCell className="font-medium">{c.MEDICINE_NAME || `MED-${c.MEDICINE_ID}`}</TableCell>
                    <TableCell>{c.SITE_KEY}</TableCell>
                    <TableCell><Badge variant="warning">{c.CONFLICT_TYPE}</Badge></TableCell>
                    <TableCell>{c.DETECTED_AT ? formatDateTime(c.DETECTED_AT) : '-'}</TableCell>
                    <TableCell><Badge variant={c.STATUS === 'RESOLVED' ? 'success' : 'error'}>{c.STATUS}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
