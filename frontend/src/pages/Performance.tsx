import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Activity, TrendingUp, Clock, Database } from 'lucide-react';
import api from '../lib/api';

interface BenchmarkRow {
  RUN_ID: number;
  NAME: string;
  RECORD_COUNT: number;
  ITERATIONS: number;
  STATUS: string;
  STARTED_AT: string;
  RESULT_ID: number;
  ARCHITECTURE: string;
  AVG_MS: number;
  MIN_MS: number;
  MAX_MS: number;
  THROUGHPUT_RPS: number;
  REPLICATION_LAG_MS: number;
  CONSISTENCY_PERCENT: number;
  AVAILABILITY_PERCENT: number;
}

export default function Performance() {
  const [runs, setRuns] = useState<BenchmarkRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const fetchBenchmarks = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get<BenchmarkRow[]>('/performance/benchmarks');
      setRuns(res || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load benchmark results');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchBenchmarks(); }, []);

  const handleRunBenchmark = async () => {
    setRunning(true);
    setError('');
    try {
      await api.post('/performance/run-benchmark', { iterations: 15 });
      await fetchBenchmarks();
    } catch (e: any) {
      setError(e.response?.data?.error || 'Benchmark run failed');
    } finally {
      setRunning(false);
    }
  };

  // Use latest run for charts
  const latestRunId = runs.length > 0 ? runs[0].RUN_ID : null;
  const latestRows = latestRunId ? runs.filter(r => r.RUN_ID === latestRunId) : [];

  const performanceData = latestRows.map(r => ({
    name: r.ARCHITECTURE,
    responseTime: Number(r.AVG_MS || 0),
    throughput: Number(r.THROUGHPUT_RPS || 0),
  }));

  const availabilityData = latestRows.map(r => ({
    name: r.ARCHITECTURE,
    availability: Number(r.AVAILABILITY_PERCENT || 0),
  }));

  const consistencyData = latestRows.map(r => ({
    name: r.ARCHITECTURE,
    consistency: Number(r.CONSISTENCY_PERCENT || 0),
  }));

  const avgResponse = latestRows.length
    ? (latestRows.reduce((s, r) => s + Number(r.AVG_MS || 0), 0) / latestRows.length).toFixed(1)
    : '0';
  const avgThroughput = latestRows.length
    ? (latestRows.reduce((s, r) => s + Number(r.THROUGHPUT_RPS || 0), 0) / latestRows.length).toFixed(0)
    : '0';
  const avgAvailability = latestRows.length
    ? (latestRows.reduce((s, r) => s + Number(r.AVAILABILITY_PERCENT || 0), 0) / latestRows.length).toFixed(1)
    : '100';
  const avgConsistency = latestRows.length
    ? (latestRows.reduce((s, r) => s + Number(r.CONSISTENCY_PERCENT || 0), 0) / latestRows.length).toFixed(1)
    : '100';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy">Performance Analytics</h1>
          <p className="text-gray-600 mt-1">Compare database configurations and live Oracle benchmark metrics</p>
        </div>
        <Button onClick={handleRunBenchmark} disabled={running}>
          <Activity className={`w-4 h-4 mr-2 ${running ? 'animate-spin' : ''}`} />
          {running ? 'Running Benchmark...' : 'Run Benchmark'}
        </Button>
      </div>

      {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>}

      {/* Performance Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary-100 rounded-lg"><Clock className="w-5 h-5 text-primary-600" /></div>
              <div>
                <p className="text-sm text-gray-600">Avg Response Time</p>
                <p className="text-2xl font-bold text-navy">{loading ? '...' : `${avgResponse}ms`}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg"><TrendingUp className="w-5 h-5 text-green-600" /></div>
              <div>
                <p className="text-sm text-gray-600">Avg Throughput</p>
                <p className="text-2xl font-bold text-navy">{loading ? '...' : `${avgThroughput} req/s`}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg"><Database className="w-5 h-5 text-blue-600" /></div>
              <div>
                <p className="text-sm text-gray-600">Availability</p>
                <p className="text-2xl font-bold text-navy">{loading ? '...' : `${avgAvailability}%`}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg"><Activity className="w-5 h-5 text-purple-600" /></div>
              <div>
                <p className="text-sm text-gray-600">Consistency</p>
                <p className="text-2xl font-bold text-navy">{loading ? '...' : `${avgConsistency}%`}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Response Time & Throughput */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>Response Time Comparison</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={performanceData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="responseTime" fill="#4F46E5" name="Avg Response (ms)" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Throughput Comparison</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={performanceData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="throughput" fill="#10B981" name="Throughput (req/s)" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Availability and Consistency */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>Availability Comparison</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={availabilityData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis domain={[95, 100]} />
                <Tooltip />
                <Legend />
                <Bar dataKey="availability" fill="#06B6D4" name="Availability (%)" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Consistency Comparison</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={consistencyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis domain={[95, 100]} />
                <Tooltip />
                <Legend />
                <Bar dataKey="consistency" fill="#F59E0B" name="Consistency (%)" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Benchmark Results Table */}
      <Card>
        <CardHeader><CardTitle>Benchmark Results (Oracle History)</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-8 text-center text-gray-500">Loading benchmark results...</div>
          ) : runs.length === 0 ? (
            <div className="py-8 text-center text-gray-500">No benchmark runs yet. Click "Run Benchmark" to execute one on Oracle.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Run</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Configuration</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Dataset Size</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Avg Response</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Min / Max</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Throughput</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Availability</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Consistency</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Lag</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((run) => (
                    <tr key={run.RESULT_ID} className="border-b border-gray-100">
                      <td className="py-3 px-4 font-mono text-xs">#{run.RUN_ID}</td>
                      <td className="py-3 px-4"><Badge variant="info">{run.ARCHITECTURE}</Badge></td>
                      <td className="py-3 px-4">{Number(run.RECORD_COUNT || 0).toLocaleString()}</td>
                      <td className="py-3 px-4">{run.AVG_MS}ms</td>
                      <td className="py-3 px-4">{run.MIN_MS}ms / {run.MAX_MS}ms</td>
                      <td className="py-3 px-4">{run.THROUGHPUT_RPS} req/s</td>
                      <td className="py-3 px-4 text-green-600">{run.AVAILABILITY_PERCENT}%</td>
                      <td className="py-3 px-4 text-blue-600">{run.CONSISTENCY_PERCENT}%</td>
                      <td className="py-3 px-4">{run.REPLICATION_LAG_MS}ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
