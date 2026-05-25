import { defineStore } from 'pinia';
import api from '../services/api';

const IP_MAP = {
  '0:0:0:0:0:0:0:1': 'CNC-01',
  '127.0.0.1': 'CNC-01',
  '192.168.1.10': 'CNC-01',
  '192.168.1.11': 'CNC-02',
  '192.168.1.12': 'CNC-03',
  '192.168.1.13': 'CNC-04',
  '192.168.1.14': 'CNC-05',
  '192.168.1.15': 'CNC-06',
  '192.168.1.16': 'CNC-07',
  '192.168.1.17': 'CNC-08',
  '192.168.1.18': 'CNC-09',
  '192.168.1.19': 'CNC-10',
  '192.168.1.20': 'CNC-11',
  '192.168.1.21': 'CNC-12',
  '192.168.1.22': 'CNC-13',
  '192.168.1.23': 'CNC-14',
};

const MACHINE_LINES = {
  'CNC-01': 'Linha A', 'CNC-02': 'Linha A', 'CNC-03': 'Linha A',
  'CNC-04': 'Linha B', 'CNC-05': 'Linha B', 'CNC-06': 'Linha B',
  'CNC-07': 'Linha C', 'CNC-08': 'Linha C', 'CNC-09': 'Linha C',
  'CNC-10': 'Linha D', 'CNC-11': 'Linha D', 'CNC-12': 'Linha D',
  'CNC-13': 'Linha E', 'CNC-14': 'Linha E',
};

function getMachineId(ip) {
  return IP_MAP[ip] || `CNC-${ip.split('.').pop() || ip}`;
}

export const useDashboardStore = defineStore('dashboard', {
  state: () => ({
    logs: [],
    isLoading: false,
    error: null,
    isOffline: false,
    lastFetchTime: null,
    refreshKey: 0,
  }),

  getters: {
    kpis: (state) => {
      if (state.logs.length === 0) {
        return {
          req: '0',
          ok: '0%',
          lat: '0ms',
          maqActive: 0,
          maqTotal: 14,
        };
      }

      // 1. Requests/hour (just count of logs in the array, or scale if necessary)
      const reqCount = state.logs.length;

      // 2. Success rate
      const successCount = state.logs.filter(
        (l) => l.result === 'SUCCESS' || (l.httpStatus >= 200 && l.httpStatus < 400)
      ).length;
      const successRate = reqCount > 0 ? ((successCount / reqCount) * 100).toFixed(1) : '100';

      // 3. Average latency
      const totalLat = state.logs.reduce((sum, l) => sum + (l.durationMs || 0), 0);
      const avgLat = reqCount > 0 ? Math.round(totalLat / reqCount) : 0;

      // 4. Active machines
      const uniqueIps = new Set(state.logs.map((l) => l.machineIp));
      // Map IPs to CNC ids
      const activeCNC = new Set([...uniqueIps].map(ip => getMachineId(ip)));
      // Filter out offline machines (CNC-13 and CNC-14 are offline in mock, but if real they are active if in logs)
      const activeCount = activeCNC.size;

      return {
        req: reqCount.toLocaleString('pt-BR'),
        ok: `${successRate}%`,
        lat: `${avgLat}ms`,
        maqActive: activeCount,
        maqTotal: Math.max(14, activeCount),
      };
    },

    maquinasList: (state) => {
      // Create initial list of 14 machines with defaults
      const maquinas = {};
      for (let i = 1; i <= 14; i++) {
        const id = `CNC-${i.toString().padStart(2, '0')}`;
        maquinas[id] = {
          id,
          linha: MACHINE_LINES[id] || 'Linha A',
          status: id === 'CNC-13' || id === 'CNC-14' ? 'offline' : 'ok',
          ultimo: id === 'CNC-13' ? 'há 47min' : id === 'CNC-14' ? 'há 2h' : 'sem dados',
          req: 0,
          rawLastTime: 0
        };
      }

      // Update with log data
      state.logs.forEach((log) => {
        const id = getMachineId(log.machineIp);
        const logTime = new Date(log.createdAt).getTime();

        if (!maquinas[id]) {
          maquinas[id] = {
            id,
            linha: MACHINE_LINES[id] || 'Linha Aux',
            status: 'ok',
            ultimo: '',
            req: 0,
            rawLastTime: 0
          };
        }

        maquinas[id].req += 1;

        if (logTime > maquinas[id].rawLastTime) {
          maquinas[id].rawLastTime = logTime;
          // Determine status from latest log
          const isError = log.result === 'ERROR' || log.error || log.httpStatus >= 500;
          const isWarn = log.httpStatus === 408 || log.httpStatus === 503 || log.durationMs > 500;

          if (isError) {
            maquinas[id].status = 'error';
          } else if (isWarn) {
            maquinas[id].status = 'warn';
          } else {
            maquinas[id].status = 'ok';
          }
        }
      });

      // Format relative time for active machines
      const now = new Date().getTime();
      return Object.values(maquinas).map((m) => {
        if (m.rawLastTime > 0) {
          const diffSec = Math.floor((now - m.rawLastTime) / 1000);
          if (diffSec < 60) {
            m.ultimo = 'agora';
          } else if (diffSec < 3600) {
            const min = Math.floor(diffSec / 60);
            m.ultimo = `há ${min}min`;
          } else {
            const hr = Math.floor(diffSec / 3600);
            m.ultimo = `há ${hr}h`;
          }
        }
        return m;
      });
    },

    falhasList: (state) => {
      return state.logs
        .filter((l) => l.result === 'ERROR' || l.error || l.httpStatus >= 500 || l.httpStatus === 408 || l.httpStatus === 503)
        .map((l) => {
          const date = new Date(l.createdAt);
          const isWarn = l.httpStatus === 408 || l.httpStatus === 503;
          return {
            id: l.id,
            maq: getMachineId(l.machineIp),
            tipo: isWarn ? 'warn' : 'error',
            desc: `${l.httpMethod} ${l.endpoint} → HTTP ${l.httpStatus || 500}`,
            time: date.toLocaleTimeString('pt-BR'),
            msg: l.error || (l.result === 'ERROR' ? 'Erro interno no servidor' : 'Falha desconhecida'),
            rawTime: date.getTime()
          };
        })
        .sort((a, b) => b.rawTime - a.rawTime);
    },

    endpointsList: (state) => {
      const groups = {};
      state.logs.forEach((l) => {
        const key = `${l.httpMethod} ${l.endpoint}`;
        if (!groups[key]) {
          groups[key] = {
            method: l.httpMethod,
            path: l.endpoint,
            req: 0,
            totalLat: 0,
          };
        }
        groups[key].req += 1;
        groups[key].totalLat += l.durationMs || 0;
      });

      const list = Object.values(groups).map((g) => ({
        method: g.method,
        path: g.path,
        req: g.req,
        lat: `${Math.round(g.totalLat / g.req)}ms`,
        rawReq: g.req
      }));

      // Calculate percentage based on max req count
      const maxReq = Math.max(...list.map((l) => l.rawReq), 1);
      return list
        .map((l) => ({
          ...l,
          pct: Math.round((l.rawReq / maxReq) * 100),
        }))
        .sort((a, b) => b.rawReq - a.rawReq);
    },

    chartVolumeData: (state) => {
      // Group by hours (last 12 hours)
      const now = new Date();
      const labels = [];
      const sucesso = [];
      const falhas = [];

      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 60 * 60 * 1000);
        const hrStr = `${d.getHours().toString().padStart(2, '0')}h`;
        labels.push(i === 0 ? 'agora' : hrStr);

        // Find logs in this hour
        const start = new Date(d);
        start.setMinutes(0, 0, 0);
        const end = new Date(d);
        end.setMinutes(59, 59, 999);

        const hourLogs = state.logs.filter((l) => {
          const t = new Date(l.createdAt).getTime();
          return t >= start.getTime() && t <= end.getTime();
        });

        const errorLogs = hourLogs.filter((l) => l.result === 'ERROR' || l.error || l.httpStatus >= 400).length;
        const successLogs = hourLogs.length - errorLogs;

        sucesso.push(successLogs);
        falhas.push(errorLogs);
      }

      return { labels, sucesso, falhas };
    },

    chartLatencyData: (state) => {
      const now = new Date();
      const labels = [];
      const p50 = [];
      const p95 = [];

      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 60 * 60 * 1000);
        const hrStr = `${d.getHours().toString().padStart(2, '0')}h`;
        labels.push(i === 0 ? 'agora' : hrStr);

        // Find logs in this hour
        const start = new Date(d);
        start.setMinutes(0, 0, 0);
        const end = new Date(d);
        end.setMinutes(59, 59, 999);

        const hourLogs = state.logs.filter((l) => {
          const t = new Date(l.createdAt).getTime();
          return t >= start.getTime() && t <= end.getTime();
        });

        if (hourLogs.length === 0) {
          p50.push(0);
          p95.push(0);
          continue;
        }

        const latencies = hourLogs.map((l) => l.durationMs || 0).sort((a, b) => a - b);
        
        // p50 (median)
        const midIdx = Math.floor(latencies.length * 0.5);
        p50.push(latencies[midIdx] || 0);

        // p95
        const p95Idx = Math.floor(latencies.length * 0.95);
        p95.push(latencies[p95Idx] || latencies[latencies.length - 1] || 0);
      }

      return { labels, p50, p95 };
    }
  },
  actions: {
    async fetchLogs() {
      this.isLoading = true;
      this.error = null;
      try {
        const response = await api.get('/dashboard/logs');
        if (response.data && Array.isArray(response.data.content)) {
          this.logs = response.data.content;
          this.isOffline = false;
        } else if (response.data && Array.isArray(response.data)) {
          this.logs = response.data;
          this.isOffline = false;
        } else {
          throw new Error('Formato de resposta do endpoint desconhecido');
        }
      } catch (err) {
        console.error('Erro ao conectar com o backend Spring Boot:', err.message);
        this.isOffline = true;
        this.error = err.message;
        this.logs = [];
      } finally {
        this.isLoading = false;
        this.lastFetchTime = new Date();
        this.refreshKey += 1;
      }
    }
  }
});
