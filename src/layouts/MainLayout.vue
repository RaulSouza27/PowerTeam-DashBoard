<template>
  <q-layout view="hHh Lpr fFf" style="background: var(--bg)">
    <!-- HEADER -->
    <header class="q-px-lg">
      <div class="logo">
        <div class="logo-icon">⬡</div>
        <div>
          <div class="logo-text">API Monitor</div>
          <div class="logo-sub">LINHA DE PRODUÇÃO — v2.4.1</div>
        </div>
      </div>
      <div class="header-right">
        <div class="live-badge" :style="{ color: store.isOffline ? 'var(--danger)' : 'var(--accent2)' }">
          <div class="live-dot" :style="{ background: store.isOffline ? 'var(--danger)' : 'var(--accent2)', boxShadow: store.isOffline ? '0 0 6px var(--danger)' : '0 0 6px var(--accent2)' }"></div>
          {{ store.isOffline ? 'CONEXÃO AD VERSA (OFFLINE)' : 'AO VIVO' }}
        </div>
        <div style="text-align:right">
          <div id="clock">{{ timeStr }}</div>
          <div id="date-display">{{ dateStr }}</div>
        </div>
      </div>
    </header>

    <!-- MAIN BODY -->
    <q-page-container>
      <router-view />
    </q-page-container>

    <!-- FOOTER -->
    <footer>
      <div class="footer-info">
        API: <span>java-producao-api</span> &nbsp;|&nbsp;
        Java: <span>1.8.0.51</span> &nbsp;|&nbsp;
        DB: <span>PostgreSQL</span> &nbsp;|&nbsp;
        Ambiente: <span class="text-red font-weight-bold">PRODUÇÃO</span>
      </div>
      <div style="display:flex;align-items:center;gap:10px">
        <div class="footer-info">próx. atualização</div>
        <div class="refresh-bar-wrap">
          <div class="refresh-bar" :key="store.refreshKey"></div>
        </div>
      </div>
    </footer>
  </q-layout>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useDashboardStore } from '../stores/dashboard'

const store = useDashboardStore()

const timeStr = ref('--:--:--')
const dateStr = ref('--/--/----')

const updateClock = () => {
  const now = new Date()
  timeStr.value = now.toLocaleTimeString('pt-BR')
  dateStr.value = now.toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).toUpperCase()
}

let clockInterval = null

onMounted(() => {
  updateClock()
  clockInterval = setInterval(updateClock, 1000)
})

onBeforeUnmount(() => {
  if (clockInterval) clearInterval(clockInterval)
})
</script>

<style scoped>
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 28px;
  height: 56px;
  background: var(--bg2);
  border-bottom: 1px solid var(--border);
  position: relative;
}
header::after {
  content: '';
  position: absolute;
  bottom: 0; left: 0; right: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--accent), transparent);
  opacity: 0.5;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 24px;
}

footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 28px;
  border-top: 1px solid var(--border);
  background: var(--bg2);
}
</style>
