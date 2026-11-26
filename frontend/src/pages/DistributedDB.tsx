import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { Database, Server, ArrowRight, Play } from 'lucide-react';
import api from '../lib/api';
import { formatDateTime } from '../lib/utils';

export default function DistributedDB() {
  const [sites, setSites] = useState<any[]>([]);
  const [fragments, setFragments] = useState<any[]>([]);
  const [queryLogs, setQueryLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [queryType, setQueryType] = useState('branch_sales_summary');
  const [queryResult, setQueryResult] = useState<any | null>(null);
  const [executing, setExecuting] = useState(false);

  const fetchAll = async () => {
    try {
      setLoading(true);
      setError('');
      const [sitesRes, fragRes, logsRes] = await Promise.all([
        api.get('/distributed-db/sites'),
        api.get('/distributed-db/fragments'),
        api.get('/distributed-db/query-logs'),
      ]);
      setSites(sitesRes || []);
      setFragments(fragRes || []);
      setQueryLogs(logsRes || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load distributed database metadata');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const handleExecuteQuery = async () => {
    setExecuting(true);
    try {
      const res = await api.post('/distributed-db/execute-query', { queryType });
      setQueryResult(res);
      const logsRes = await api.get('/distributed-db/query-logs');
      setQueryLogs(logsRes || []);
    } catch (e: any) {
      alert(e.message || 'Query execution failed');
    } finally {
      setExecuting(false);
    }
  };

  const branchSites = sites.filter(s => s.BRANCH_ID !== null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy">Distributed Database Overview</h1>
        <p className="text-gray-600 mt-1">View distributed database architecture, fragments, and live query execution</p>
      </div>

      {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>}

      {/* Architecture Diagram */}
      <Card>
        <CardHeader>
          <CardTitle>Architecture Diagram</CardTitle>
          <CardDescription>MediBranch Distributed Database Architecture</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="bg-gray-50 rounded-lg p-8">
            <div className="flex flex-col items-center space-y-4">
              <div className="bg-white border-2 border-primary-500 rounded-lg p-4 w-64 text-center">
                <p className="font-semibold text-navy">React Frontend</p>
                <p className="text-xs text-gray-600">Vite + TypeScript + Tailwind</p>
              </div>
              <ArrowRight className="w-6 h-6 text-gray-400 rotate-90" />
              <div className="bg-white border-2 border-primary-500 rounded-lg p-4 w-64 text-center">
                <p className="font-semibold text-navy">Express Backend</p>
                <p className="text-xs text-gray-600">Node.js + TypeScript + Oracle Pool</p>
              </div>
              <ArrowRight className="w-6 h-6 text-gray-400 rotate-90" />
              <div className="flex flex-wrap justify-center gap-4 items-center">
                <div className="bg-white border-2 border-green-500 rounded-lg p-4 w-48 text-center">
                  <Database className="w-8 h-8 mx-auto text-green-600 mb-2" />
                  <p className="font-semibold text-navy text-sm">Central DB</p>
                  <p className="text-xs text-gray-600">Branch, Medicine, Supplier</p>
                </div>
                <ArrowRight className="w-6 h-6 text-gray-400" />
                <div className="flex flex-wrap gap-2">
                  {branchSites.map((site) => (
                    <div key={site.SITE_ID} className="bg-white border-2 border-blue-500 rounded-lg p-3 w-40 text-center">
                      <Database className="w-6 h-6 mx-auto text-blue-600 mb-1" />
                      <p className="font-semibold text-navy text-xs">{site.SITE_NAME}</p>
                      <p className="text-xs text-gray-600">{site.DISTRIBUTION_MODE || 'FRAGMENTED'}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Database Sites Status */}
      <Card>
        <CardHeader><CardTitle>Database Sites Status</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-6 text-center text-gray-500">Loading sites...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {sites.map((site) => (
                <Card key={site.SITE_ID} className="border-2">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Database className="w-5 h-5 text-primary-600" />
                        <span className="font-medium text-sm">{site.BRANCH_ID ? 'Branch' : 'Central'}</span>
                      </div>
                      <Badge variant={site.ENABLED === 'Y' ? 'success' : 'error'}>
                        {site.ENABLED === 'Y' ? 'online' : 'offline'}
                      </Badge>
                    </div>
                    <p className="font-semibold text-navy">{site.SITE_NAME}</p>
                    <p className="text-xs text-gray-500">{site.HOST_NAME} / {site.SERVICE_NAME}</p>
                    <div className="mt-3 space-y-1.5 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Avg Response</span>
                        <span className="font-medium">{site.AVG_RESPONSE_MS ?? '-'}ms</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Online Checks</span>
                        <span className="font-medium text-green-600">{site.ONLINE_CHECKS || 0}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Distributed Query Runner */}
      <Card>
        <CardHeader>
          <CardTitle>Execute Distributed Query</CardTitle>
          <CardDescription>Run live SQL across fragmented/central Oracle tables and log execution</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-3">
            <select
              className="px-3 py-2 border border-gray-300 rounded-lg flex-1"
              value={queryType}
              onChange={e => setQueryType(e.target.value)}
            >
              <option value="branch_sales_summary">Branch Sales Summary (Cross-Site Aggregation)</option>
              <option value="branch_stock_summary">Branch Stock Summary (Horizontal Fragments)</option>
              <option value="medicine_catalog">Medicine Catalog Summary (Central Master)</option>
            </select>
            <Button onClick={handleExecuteQuery} disabled={executing}>
              <Play className="w-4 h-4 mr-2" />
              {executing ? 'Executing...' : 'Execute Query'}
            </Button>
          </div>
          {queryResult && (
            <div className="bg-gray-50 p-4 rounded-lg space-y-2">
              <p className="text-xs text-gray-600">
                Sites: <strong>{queryResult.sitesAccessed}</strong> | Duration: <strong>{queryResult.durationMs}ms</strong> | Rows: <strong>{queryResult.rows?.length || 0}</strong>
              </p>
              <pre className="text-xs bg-white p-3 rounded border overflow-x-auto">{JSON.stringify(queryResult.rows, null, 2)}</pre>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Fragmentation Overview */}
      <Card>
        <CardHeader>
          <CardTitle>Data Fragmentation Overview</CardTitle>
          <CardDescription>Horizontal & vertical fragmentation metadata from Oracle</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {fragments.length === 0 ? (
              <p className="text-sm text-gray-500">No fragment metadata found.</p>
            ) : fragments.map((frag, idx) => (
              <div key={`${frag.FRAGMENT_ID}-${idx}`} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-4">
                  <Server className="w-5 h-5 text-primary-600" />
                  <div>
                    <p className="font-medium text-navy">{frag.FRAGMENT_KEY} ({frag.ENTITY_NAME})</p>
                    <p className="text-sm text-gray-600">{frag.FRAGMENT_TYPE} | {frag.PREDICATE_TEXT || frag.DESCRIPTION}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-600">Site: {frag.SITE_NAME || frag.SITE_KEY || 'Central'}</p>
                  <p className="text-xs text-gray-500">{frag.OBJECT_NAME || '-'}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Query Execution Logs */}
      <Card>
        <CardHeader><CardTitle>Distributed Query Logs</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Query Type</TableHead>
                <TableHead>Sites Accessed</TableHead>
                <TableHead>Rows</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Executed At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {queryLogs.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-6 text-gray-500">No query logs yet</TableCell></TableRow>
              ) : queryLogs.map(log => (
                <TableRow key={log.QUERY_ID}>
                  <TableCell className="font-medium">{log.QUERY_TYPE}</TableCell>
                  <TableCell>{log.SITES_ACCESSED}</TableCell>
                  <TableCell>{log.ROW_COUNT}</TableCell>
                  <TableCell>{log.DURATION_MS}ms</TableCell>
                  <TableCell><Badge variant={log.STATUS === 'SUCCESS' ? 'success' : 'error'}>{log.STATUS}</Badge></TableCell>
                  <TableCell>{log.EXECUTED_AT ? formatDateTime(log.EXECUTED_AT) : '-'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
