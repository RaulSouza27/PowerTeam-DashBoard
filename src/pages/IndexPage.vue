<template>
  <main class="q-pa-lg">
    <!-- BACKEND OFFLINE ALERT -->
    <div v-if="store.isOffline" class="offline-alert q-pa-md q-mb-md">
      <div class="alert-title">▲ CONEXÃO COM BACKEND DETECTADA COMO DOWN</div>
      <div class="alert-desc">
        Não foi possível comunicar com o endpoint <code>{{ configUrl }}</code>.
        O sistema está sem sinal. Tentando reconectar a cada 30 segundos...
      </div>
    </div>

    <!-- KPIs -->
    <div class="kpi-row q-mb-md">
      <!-- Req/h -->
      <div class="kpi blue">
        <div class="kpi-label">Requisições / hora</div>
        <div class="kpi-value blue">{{ store.kpis.req }}</div>
        <div class="kpi-unit">total logs no banco</div>
        <div class="kpi-delta up" v-if="!store.isOffline">▲ ativo</div>
        <div class="kpi-delta down" v-else>● desconectado</div>
      </div>

      <!-- Success Rate -->
      <div class="kpi green">
        <div class="kpi-label">Taxa de sucesso</div>
        <div class="kpi-value green">{{ store.kpis.ok }}</div>
        <div class="kpi-unit">sucessos / total</div>
        <div class="kpi-delta up">▲ estável</div>
      </div>

      <!-- Latency -->
      <div class="kpi yellow">
        <div class="kpi-label">Latência média</div>
        <div class="kpi-value yellow">{{ store.kpis.lat }}</div>
        <div class="kpi-unit">média de duração</div>
        <div class="kpi-delta down">▼ estável</div>
      </div>

      <!-- Active Machines -->
      <div class="kpi red">
        <div class="kpi-label">Máquinas ativas</div>
        <div class="kpi-value" :class="{ 'red': store.kpis.maqActive < store.kpis.maqTotal, 'green': store.kpis.maqActive === store.kpis.maqTotal }">
          {{ store.kpis.maqActive }}<span style="font-size:22px;color:var(--text-dim)">/{{ store.kpis.maqTotal }}</span>
        </div>
        <div class="kpi-unit">online agora</div>
        <div class="kpi-delta down" v-if="store.kpis.maqActive < store.kpis.maqTotal">● {{ store.kpis.maqTotal - store.kpis.maqActive }} sem sinal</div>
        <div class="kpi-delta up" v-else>● todas online</div>
      </div>
    </div>

    <!-- CHARTS -->
    <div class="mid-row q-mb-md">
      <div class="panel">
        <div class="panel-header">
          <div class="panel-title">Volume de Requisições — Últimas 12h</div>
          <div class="panel-tag">AUTO-REFRESH 30s</div>
        </div>
        <div class="panel-body">
          <div class="chart-wrap">
            <canvas ref="chartVolumeRef"></canvas>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <div class="panel-title">Latência p50 / p95</div>
          <div class="panel-tag">ms</div>
        </div>
        <div class="panel-body">
          <div class="chart-wrap">
            <canvas ref="chartLatencyRef"></canvas>
          </div>
        </div>
      </div>
    </div>

    <!-- BOTTOM PANELS -->
    <div class="bot-row">
      <!-- Machines -->
      <div class="panel">
        <div class="panel-header">
          <div class="panel-title">Status das Máquinas</div>
          <div class="panel-tag">{{ store.maquinasList.length }} MÁQUINAS</div>
        </div>
        <div class="panel-body" style="padding:0">
          <table class="maq-table">
            <thead>
              <tr>
                <th>Máquina</th>
                <th>Último ping</th>
                <th>Req</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in store.maquinasList" :key="m.id">
                <td>
                  <span class="status-dot" :class="m.status"></span>
                  <strong style="color:var(--text-bright)">{{ m.id }}</strong>
                  <span style="color:var(--text-dim);font-size:10px;margin-left:4px">{{ m.linha }}</span>
                </td>
                <td style="color:var(--text-dim)">{{ m.ultimo }}</td>
                <td style="color:var(--text-bright)">{{ m.req }}</td>
                <td><span class="tag" :class="m.status">{{ translateStatus(m.status) }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Failures -->
      <div class="panel">
        <div class="panel-header">
          <div class="panel-title">Últimas Falhas</div>
          <div class="panel-tag">{{ store.falhasList.length }} FALHAS</div>
        </div>
        <div class="panel-body">
          <div class="falhas-list">
            <div 
              v-for="f in store.falhasList.slice(0, 8)" 
              :key="f.id" 
              class="falha-item" 
              :class="{ 'warn': f.tipo === 'warn' }"
            >
              <div class="falha-icon">{{ f.tipo === 'warn' ? '⚠' : '✕' }}</div>
              <div class="falha-body">
                <div class="falha-maq">
                  {{ f.maq }} 
                  <span style="color:var(--text-dim);font-weight:normal;font-size:9px;margin-left:4px">{{ f.desc }}</span>
                </div>
                <div class="falha-desc" :title="f.msg">{{ f.msg }}</div>
              </div>
              <div class="falha-time">{{ f.time }}</div>
            </div>
            <div v-if="store.falhasList.length === 0" class="text-center text-dim q-pa-md" style="font-family: var(--mono); font-size: 11px;">
              NENHUMA FALHA REGISTRADA
            </div>
          </div>
        </div>
      </div>

      <!-- Endpoints -->
      <div class="panel">
        <div class="panel-header">
          <div class="panel-title">Endpoints Mais Usados</div>
          <div class="panel-tag">HISTÓRICO</div>
        </div>
        <div class="panel-body" style="padding:0">
          <table class="ep-table">
            <thead>
              <tr>
                <th>Endpoint</th>
                <th>Req</th>
                <th>Lat</th>
                <th>Volume</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="e in store.endpointsList" :key="e.path + e.method">
                <td>
                  <span class="method" :class="e.method">{{ e.method }}</span>
                  <span style="margin-left:6px;color:var(--text);font-size:10px">{{ e.path }}</span>
                </td>
                <td style="color:var(--text-bright)">{{ e.req }}</td>
                <td style="color:var(--warn)">{{ e.lat }}</td>
                <td>
                  <div class="bar-wrap">
                    <div class="bar-bg">
                      <div class="bar-fill" :style="{ width: e.pct + '%' }"></div>
                    </div>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </main>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { useDashboardStore } from '../stores/dashboard'
import { Chart, registerables } from 'chart.js'
import { API_CONFIG } from '../config/api'

Chart.register(...registerables)

const store = useDashboardStore()
const configUrl = API_CONFIG.baseURL

const chartVolumeRef = ref(null)
const chartLatencyRef = ref(null)

let chartVolInstance = null
let chartLatInstance = null

const translateStatus = (status) => {
  const map = {
    ok: 'OK',
    warn: 'LENTO',
    error: 'ERRO',
    offline: 'OFFLINE'
  }
  return map[status] || status.toUpperCase()
}

const renderCharts = () => {
  if (!chartVolumeRef.value || !chartLatencyRef.value) return

  // Volume Chart
  const ctxVol = chartVolumeRef.value.getContext('2d')
  if (chartVolInstance) chartVolInstance.destroy()

  const volData = store.chartVolumeData
  chartVolInstance = new Chart(ctxVol, {
    type: 'bar',
    data: {
      labels: volData.labels,
      datasets: [
        {
          label: 'Sucesso',
          data: volData.sucesso,
          backgroundColor: 'rgba(0,212,255,0.25)',
          borderColor: 'rgba(0,212,255,0.7)',
          borderWidth: 1,
          borderRadius: 2,
        },
        {
          label: 'Falhas',
          data: volData.falhas,
          backgroundColor: 'rgba(255,59,92,0.4)',
          borderColor: 'rgba(255,59,92,0.8)',
          borderWidth: 1,
          borderRadius: 2,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color:'#4a6080', font:{ family:"'Share Tech Mono'", size:10 }, boxWidth:10 } }
      },
      scales: {
        x: {
          stacked: true,
          grid: { color:'rgba(30,45,69,0.3)' },
          ticks: { color:'#4a6080', font:{ family:"'Share Tech Mono'", size:9 } }
        },
        y: {
          stacked: true,
          grid: { color:'rgba(30,45,69,0.3)' },
          ticks: { color:'#4a6080', font:{ family:"'Share Tech Mono'", size:9 } }
        }
      }
    }
  })

  // Latency Chart
  const ctxLat = chartLatencyRef.value.getContext('2d')
  if (chartLatInstance) chartLatInstance.destroy()

  const latData = store.chartLatencyData
  chartLatInstance = new Chart(ctxLat, {
    type: 'line',
    data: {
      labels: latData.labels,
      datasets: [
        {
          label: 'p50',
          data: latData.p50,
          borderColor: 'rgba(10,240,160,0.8)',
          backgroundColor: 'rgba(10,240,160,0.05)',
          borderWidth: 2,
          pointRadius: 2,
          tension: 0.4,
          fill: true,
        },
        {
          label: 'p95',
          data: latData.p95,
          borderColor: 'rgba(255,184,0,0.7)',
          backgroundColor: 'rgba(255,184,0,0.04)',
          borderWidth: 2,
          pointRadius: 2,
          tension: 0.4,
          fill: true,
          borderDash: [4,3],
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color:'#4a6080', font:{ family:"'Share Tech Mono'", size:10 }, boxWidth:10 } }
      },
      scales: {
        x: {
          grid: { color:'rgba(30,45,69,0.3)' },
          ticks: { color:'#4a6080', font:{ family:"'Share Tech Mono'", size:9 } }
        },
        y: {
          grid: { color:'rgba(30,45,69,0.3)' },
          ticks: { 
            color:'#4a6080', 
            font:{ family:"'Share Tech Mono'", size:9 },
            callback: (v) => v + 'ms'
          }
        }
      }
    }
  })
}

// Watch for data changes and re-render charts
watch(() => store.logs, () => {
  nextTick(() => {
    renderCharts()
  })
}, { deep: true })

let fetchInterval = null

onMounted(async () => {
  // Initial fetch
  await store.fetchLogs()
  
  // Set up 30-second polling interval
  fetchInterval = setInterval(async () => {
    await store.fetchLogs()
  }, 30000)

  // Initial render of charts after next tick to ensure canvas elements are in DOM
  nextTick(() => {
    renderCharts()
  })
})

onBeforeUnmount(() => {
  if (fetchInterval) clearInterval(fetchInterval)
  if (chartVolInstance) chartVolInstance.destroy()
  if (chartLatInstance) chartLatInstance.destroy()
})
</script>

<style scoped>
main {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.kpi-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
}

.mid-row {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 14px;
}

.bot-row {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 14px;
}

.offline-alert {
  background: rgba(255, 59, 92, 0.08);
  border: 1px solid var(--danger);
  border-left: 5px solid var(--danger);
  border-radius: 4px;
  color: var(--danger);
  font-family: var(--mono);
}

.alert-title {
  font-weight: bold;
  font-size: 13px;
  letter-spacing: 1px;
  margin-bottom: 4px;
}

.alert-desc {
  font-size: 11px;
  color: var(--text-dim);
}

.alert-desc code {
  color: var(--text-bright);
  background: rgba(0, 0, 0, 0.3);
  padding: 1px 4px;
  border-radius: 2px;
}
</style>
