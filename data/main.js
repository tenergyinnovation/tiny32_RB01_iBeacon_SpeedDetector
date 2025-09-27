/**
 * =============================================================================
 * Tenergy32Hub LoRa Gateway - Web Interface JavaScript
 * =============================================================================
 * Author: Tenergy Innovation Co., Ltd.
 * Date: 14/09/2025
 * Description: JavaScript สำหรับจัดการ Web Interface ของ LoRa Gateway
 */

// ==================== Global Variables ====================
let currentChart = null;
let dataRefreshInterval = null;
let isAuthenticated = false;
let nodeDataCache = {};
let systemData = {};

// ==================== Authentication ====================
function checkPassword() {
    const password = document.getElementById('password-input').value;
    const errorDiv = document.getElementById('password-error');
    
    // ส่งรหัสผ่านไปตรวจสอบที่ ESP32
    fetch('/auth', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password: password })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            isAuthenticated = true;
            document.getElementById('password-modal').style.display = 'none';
            initializeInterface();
        } else {
            errorDiv.textContent = '❌ รหัสผ่านไม่ถูกต้อง';
            document.getElementById('password-input').value = '';
        }
    })
    .catch(error => {
        errorDiv.textContent = '❌ เกิดข้อผิดพลาดในการเชื่อมต่อ';
        console.error('Authentication error:', error);
    });
}

// ==================== Interface Initialization ====================
function initializeInterface() {
    loadSystemData();
    loadNodeData();
    setupAutoRefresh();
    showTab('status');
}

// ==================== Tab Management ====================
function showTab(tabName) {
    // ซ่อน content ทั้งหมด
    const contents = document.querySelectorAll('.tab-content');
    contents.forEach(content => {
        content.classList.remove('active');
    });
    
    // ลบ class active จาก tab ทั้งหมด
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(tab => {
        tab.classList.remove('active');
    });
    
    // แสดง content ที่เลือก
    const selectedContent = document.getElementById(tabName + '-content');
    if (selectedContent) {
        selectedContent.classList.add('active');
    }
    
    // เพิ่ม class active ให้ tab ที่เลือก
    const selectedTab = document.querySelector(`.tab[onclick="showTab('${tabName}')"]`);
    if (selectedTab) {
        selectedTab.classList.add('active');
    }
    
    // โหลดข้อมูลเฉพาะสำหรับแต่ละ tab
    switch(tabName) {
        case 'status':
            updateStatusDisplay();
            break;
        case 'nodes':
            updateNodeSelector();
            break;
        case 'graph':
            updateGraphNodeSelector();
            break;
        case 'settings':
            loadSettings();
            break;
        case 'telegram':
            loadTelegramSettings();
            break;
        case 'log':
            refreshLogs();
            break;
        case 'ota':
            loadOTAInfo();
            break;
    }
}

// ==================== Data Loading Functions ====================
function loadSystemData() {
    fetch('/api/system')
        .then(response => response.json())
        .then(data => {
            systemData = data;
            updateSystemInfo();
        })
        .catch(error => {
            console.error('Error loading system data:', error);
        });
}

function loadNodeData() {
    fetch('/api/nodes')
        .then(response => response.json())
        .then(data => {
            nodeDataCache = data;
            updateNodeDisplay();
            updateNodeSelector();
            updateGraphNodeSelector();
        })
        .catch(error => {
            console.error('Error loading node data:', error);
        });
}

// Robust version: check response.ok and fallback safely
function safeFetchJson(url, options) {
    return fetch(url, options)
        .then(response => {
            if (!response.ok) {
                return response.text().then(text => {
                    console.error(`HTTP ${response.status} ${url}:`, text);
                    throw new Error(`HTTP ${response.status}`);
                });
            }
            return response.text().then(txt => {
                try {
                    return txt ? JSON.parse(txt) : {};
                } catch (e) {
                    console.error('Failed to parse JSON from', url, txt);
                    throw e;
                }
            });
        });
}

function loadNodeData() {
    safeFetchJson('/api/nodes')
        .then(data => {
            if (!data || typeof data !== 'object') {
                console.warn('loadNodeData: server returned non-object, using empty object');
                nodeDataCache = {};
            } else {
                nodeDataCache = data;
            }
            updateNodeDisplay();
            updateNodeSelector();
            updateGraphNodeSelector();
        })
        .catch(error => {
            console.error('Error loading node data:', error);
            nodeDataCache = {};
            updateNodeDisplay();
        });
}

// ==================== Status Display Functions ====================
function updateSystemInfo() {
    if (!systemData) return;
    
    // Gateway Info
    document.getElementById('gateway-id').textContent = `Gateway ID: ${systemData.gateway_id || 'Unknown'}`;
    document.getElementById('gateway-version').textContent = `Version: ${systemData.firmware_version || '1.1.0'}`;
    document.getElementById('system-gateway-id').textContent = systemData.gateway_id || '-';
    document.getElementById('system-firmware').textContent = systemData.firmware_version || '-';
    document.getElementById('system-uptime').textContent = formatUptime(systemData.uptime || 0);
    document.getElementById('system-memory').textContent = `${systemData.free_memory || 0} KB`;
    
    // WiFi Info
    document.getElementById('wifi-ssid').textContent = systemData.wifi_ssid || '-';
    document.getElementById('wifi-ip').textContent = systemData.wifi_ip || '-';
    document.getElementById('wifi-rssi').textContent = `${systemData.wifi_rssi || 0} dBm`;
    
    const wifiIndicator = document.getElementById('wifi-indicator');
    if (systemData.wifi_connected) {
        wifiIndicator.textContent = '🟢 Connected';
        wifiIndicator.style.background = '#d5f4e6';
        wifiIndicator.style.color = '#27ae60';
    } else {
        wifiIndicator.textContent = '🔴 Disconnected';
        wifiIndicator.style.background = '#fadbd8';
        wifiIndicator.style.color = '#e74c3c';
    }
    
    // MQTT Info
    document.getElementById('mqtt-server').textContent = `${systemData.mqtt_server}:${systemData.mqtt_port}`;
    document.getElementById('mqtt-port').textContent = systemData.mqtt_port || '-';
    document.getElementById('mqtt-topic').textContent = systemData.mqtt_topic || '-';
    
    const mqttIndicator = document.getElementById('mqtt-indicator');
    if (systemData.mqtt_connected) {
        mqttIndicator.textContent = '🟢 Connected';
        mqttIndicator.style.background = '#d5f4e6';
        mqttIndicator.style.color = '#27ae60';
    } else {
        mqttIndicator.textContent = '🔴 Disconnected';
        mqttIndicator.style.background = '#fadbd8';
        mqttIndicator.style.color = '#e74c3c';
    }
    
    // Relay Status
    const relayStatus = document.getElementById('relay-status');
    if (relayStatus) {
        if (systemData.relay_status) {
            relayStatus.textContent = '🟢 ON';
            relayStatus.style.background = '#d5f4e6';
            relayStatus.style.color = '#27ae60';
        } else {
            relayStatus.textContent = '🔴 OFF';
            relayStatus.style.background = '#fadbd8';
            relayStatus.style.color = '#e74c3c';
        }
    }
    
    // Node Info
    const nodeCount = Object.keys(nodeDataCache).length;
    document.getElementById('active-nodes').textContent = nodeCount;
    document.getElementById('total-messages').textContent = systemData.total_messages || 0;
    document.getElementById('last-update').textContent = formatLastUpdate(systemData.last_update || 0);
}

function updateStatusDisplay() {
    loadSystemData();
}

// ==================== Node Data Functions ====================
function updateNodeSelector() {
    const select = document.getElementById('node-select');
    const savedNodeId = localStorage.getItem('selectedNodeId');
    
    select.innerHTML = '<option value="">-- เลือก Node --</option>';
    
    Object.keys(nodeDataCache).forEach(nodeId => {
        const option = document.createElement('option');
        option.value = nodeId;
        option.textContent = nodeId;
        select.appendChild(option);
    });
    
    // คืนค่าการเลือก Node ล่าสุด
    if (savedNodeId && nodeDataCache[savedNodeId]) {
        select.value = savedNodeId;
        updateNodeDisplay();
    }
}

function updateNodeDisplay() {
    const selectedNodeId = document.getElementById('node-select')?.value;
    const displayDiv = document.getElementById('node-data-display');
    
    // บันทึกการเลือก Node ใน localStorage
    if (selectedNodeId) {
        localStorage.setItem('selectedNodeId', selectedNodeId);
    }
    
    if (!selectedNodeId || !nodeDataCache[selectedNodeId]) {
        displayDiv.innerHTML = '<p class="text-center">เลือก Node Sensor เพื่อดูข้อมูล</p>';
        return;
    }
    
    const nodeData = nodeDataCache[selectedNodeId];
    
    displayDiv.innerHTML = `
        <div class="node-data-card">
            <h3>📡 ${nodeData.id}</h3>
            <div class="node-data-grid">
                <div class="data-item">
                    <span class="label">📊 Pressure:</span>
                    <span class="value ${nodeData.isOverPressure ? 'text-error' : 'text-success'}">
                        ${nodeData.pressure} bar
                        ${nodeData.isOverPressure ? '⚠️' : '✅'}
                    </span>
                </div>
                <div class="data-item">
                    <span class="label">🌡️ Temperature:</span>
                    <span class="value ${nodeData.isOverTemperature ? 'text-error' : 'text-success'}">
                        ${nodeData.temperature} °C
                        ${nodeData.isOverTemperature ? '⚠️' : '✅'}
                    </span>
                </div>
                <div class="data-item">
                    <span class="label">📡 RSSI:</span>
                    <span class="value">${nodeData.rssi} dBm</span>
                </div>
                <div class="data-item">
                    <span class="label">🔢 Counter:</span>
                    <span class="value">${nodeData.counter}</span>
                </div>
                <div class="data-item">
                    <span class="label">⚡ Firmware:</span>
                    <span class="value">${nodeData.firmware}</span>
                </div>
                <div class="data-item">
                    <span class="label">⏰ Last Update:</span>
                    <span class="value">${nodeData.lastUpdateTime || formatLastUpdate(nodeData.timestamp)}</span>
                </div>
                <div class="data-item">
                    <span class="label">📝 Topic:</span>
                    <span class="value">${nodeData.topic}</span>
                </div>
            </div>
            
            <div class="limits-info">
                <h4>⚠️ Over Limit Settings</h4>
                <div class="limits-grid">
                    <div class="limit-item">
                        <span class="label">Pressure Limit:</span>
                        <span class="value">${nodeData.pressureLimit} bar</span>
                    </div>
                    <div class="limit-item">
                        <span class="label">Temperature Limit:</span>
                        <span class="value">${nodeData.temperatureLimit} °C</span>
                    </div>
                    <div class="limit-item">
                        <span class="label">Limit Source:</span>
                        <span class="value">${nodeData.limitSource === 'gateway' ? 'Gateway' : 'Node Sensor'}</span>
                    </div>
                </div>
            </div>
            
            <div style="margin-top:12px;text-align:right;">
                <button class="btn-danger" onclick="confirmDeleteNode('${nodeData.id}')">🗑️ Delete Node</button>
            </div>
        </div>
    `;
}

// ฟังก์ชันยืนยันและลบ Node
function confirmDeleteNode(nodeId) {
    if (!confirm(`Delete node ${nodeId}? This cannot be undone.`)) return;
    deleteNode(nodeId);
}

function deleteNode(nodeId) {
    fetch('/api/nodes/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: nodeId })
    })
    .then(resp => resp.json())
    .then(data => {
        if (data.success) {
            alert('✅ Node deleted');
            loadNodeData(); // refresh list
        } else {
            alert('❌ Failed to delete node: ' + (data.message || 'unknown'));
        }
    })
    .catch(err => {
        console.error('Error deleting node:', err);
        alert('❌ Error deleting node');
    });
}

// ==================== Graph Functions ====================
function updateGraphNodeSelector() {
    const select = document.getElementById('graph-node-select');
    const typeSelect = document.getElementById('graph-type');
    const savedGraphNodeId = localStorage.getItem('selectedGraphNodeId');
    const savedGraphType = localStorage.getItem('selectedGraphType');
    
    select.innerHTML = '<option value="">-- เลือก Node --</option>';
    
    Object.keys(nodeDataCache).forEach(nodeId => {
        const option = document.createElement('option');
        option.value = nodeId;
        option.textContent = nodeId;
        select.appendChild(option);
    });
    
    // คืนค่าการเลือก Node ล่าสุดสำหรับ Graph
    if (savedGraphNodeId && nodeDataCache[savedGraphNodeId]) {
        select.value = savedGraphNodeId;
    }
    
    // คืนค่าประเภท Graph ล่าสุด
    if (savedGraphType && typeSelect) {
        typeSelect.value = savedGraphType;
    }
    
    // อัปเดต Graph ถ้ามีการเลือกไว้
    if (savedGraphNodeId && nodeDataCache[savedGraphNodeId]) {
        updateGraph();
    }
}

function updateGraph() {
    const nodeId = document.getElementById('graph-node-select').value;
    const graphType = document.getElementById('graph-type').value;
    
    // บันทึกการเลือก Node สำหรับ Graph
    if (nodeId) {
        localStorage.setItem('selectedGraphNodeId', nodeId);
    }
    
    // บันทึกประเภทของ Graph
    if (graphType) {
        localStorage.setItem('selectedGraphType', graphType);
    }
    
    if (!nodeId) {
        return;
    }
    
    fetch(`/api/history/${nodeId}`)
        .then(response => response.json())
        .then(data => {
            createChart(data, graphType);
        })
        .catch(error => {
            console.error('Error loading history data:', error);
        });
}

function createChart(historyData, graphType) {
    const ctx = document.getElementById('dataChart').getContext('2d');
    
    if (currentChart) {
        currentChart.destroy();
    }
    
    const labels = historyData.map(entry => formatTime(entry.timestamp));
    
    let datasets = [];
    
    if (graphType === 'pressure' || graphType === 'both') {
        datasets.push({
            label: '📊 Pressure (bar)',
            data: historyData.map(entry => entry.pressure),
            borderColor: '#3498db',
            backgroundColor: 'rgba(52, 152, 219, 0.1)',
            tension: 0.4
        });
    }
    
    if (graphType === 'temperature' || graphType === 'both') {
        datasets.push({
            label: '🌡️ Temperature (°C)',
            data: historyData.map(entry => entry.temperature),
            borderColor: '#e74c3c',
            backgroundColor: 'rgba(231, 76, 60, 0.1)',
            tension: 0.4
        });
    }
    
    currentChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: datasets
        },
        options: {
            responsive: true,
            scales: {
                y: {
                    beginAtZero: true
                }
            },
            plugins: {
                title: {
                    display: true,
                    text: `📈 ข้อมูล 1 ชั่วโมงล่าสุด - ${document.getElementById('graph-node-select').value}`
                }
            }
        }
    });
}

// ==================== Settings Functions ====================
function loadSettings() {
    fetch('/api/settings')
        .then(response => response.json())
        .then(data => {
            // MQTT Settings
            document.getElementById('mqtt-server-input').value = data.mqtt_server || '';
            document.getElementById('mqtt-port-input').value = data.mqtt_port || 1883;
            document.getElementById('mqtt-user-input').value = data.mqtt_user || '';
            document.getElementById('mqtt-pass-input').value = data.mqtt_pass || '';
            document.getElementById('mqtt-topic-input').value = data.mqtt_topic || 'sensors/data';
            
            // Over Limit Settings
            const limitSource = data.use_gateway_limits ? 'gateway' : 'node';
            document.querySelector(`input[name="limit-source"][value="${limitSource}"]`).checked = true;
            document.getElementById('pressure-limit-input').value = data.pressure_limit || 90;
            document.getElementById('temperature-limit-input').value = data.temperature_limit || 100;

            // Also load MQTT interval from the MQTT API so the UI reflects the firmware value
            try {
                fetch('/api/mqtt')
                    .then(r => r.json())
                    .then(mq => {
                        if (mq && typeof mq.mqtt_interval !== 'undefined') {
                            const el = document.getElementById('mqtt-interval-input');
                            // don't overwrite if the user is actively editing the field
                            if (el && document.activeElement !== el) el.value = mq.mqtt_interval;
                        }
                    })
                    .catch(err => {
                        console.warn('Failed to load mqtt interval:', err);
                    });
            } catch (e) { console.warn('loadSettings: mqtt fetch failed', e); }
        })
        .catch(error => {
            console.error('Error loading settings:', error);
        });
}

// --- Simulation UI handlers ---
function loadSimState() {
    // Read simulation flag directly from firmware endpoint
    fetch('/api/sim')
        .then(r => r.json())
        .then(d => {
            var sim = true;
            if (d && typeof d.simulation !== 'undefined') sim = !!d.simulation;
            setSimUI(sim);
        })
        .catch(err => {
            console.warn('loadSimState error, defaulting to true', err);
            setSimUI(true);
        });
}

function setSimUI(enabled) {
    var cb = document.getElementById('sim-toggle');
    var status = document.getElementById('sim-status');
    if (!cb || !status) return;
    cb.checked = !!enabled;
    status.textContent = enabled ? 'Enabled' : 'Disabled';
}

function toggleSimulation() {
    var cb = document.getElementById('sim-toggle');
    if (!cb) return;
    var enabled = !!cb.checked;
    fetch('/api/sim/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: enabled })
    })
    .then(r => r.json())
    .then(j => {
        // firmware returns { "simulation": true/false }
        var sim = (j && typeof j.simulation !== 'undefined') ? !!j.simulation : enabled;
        setSimUI(sim);
        if (typeof showNotification === 'function') showNotification('Simulation ' + (sim ? 'enabled' : 'disabled'));
    })
    .catch(err => {
        console.error('toggleSimulation', err);
        // revert checkbox
        cb.checked = !enabled;
        alert('Failed to toggle simulation');
    });
}

function publishSimulationNow() {
    fetch('/api/sim/publish', { method: 'POST' })
    .then(r => r.json())
    .then(j => {
        console.log('Published simulation now:', j);
        var nid = j.node_id || j.nodeId || 'unknown';
        var pres = (typeof j.pressure !== 'undefined') ? j.pressure : '';
        var temp = (typeof j.temperature !== 'undefined') ? j.temperature : '';
        alert('Published simulation: ' + nid + '\nPressure: ' + pres + ' bar\nTemp: ' + temp + ' °C');
    })
    .catch(err => {
        console.error('publishSimulationNow', err);
        alert('Failed to publish simulation');
    });
}
// Initialize Simulation UI when document loads
document.addEventListener('DOMContentLoaded', function() {
    try { loadSettings(); } catch (e) {}
    setTimeout(loadSimState, 200);
    // Load sensor state once and start periodic refresh
    try { loadAdxlState(); loadGpsState(); loadNfcList(); } catch(e){}
    try { setupSensorRefresh(); } catch(e){}
});

function saveSettings() {
    // First, save MQTT-specific settings (including interval) so they're persisted
    const mqttPayload = {
        mqtt_server: document.getElementById('mqtt-server-input').value,
        mqtt_port: parseInt(document.getElementById('mqtt-port-input').value) || 1883,
        mqtt_user: document.getElementById('mqtt-user-input').value,
        mqtt_pass: document.getElementById('mqtt-pass-input').value,
        mqtt_topic: document.getElementById('mqtt-topic-input').value || 'sensors/data',
        mqtt_interval: parseInt(document.getElementById('mqtt-interval-input')?.value) || 5
    };

    fetch('/api/mqtt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mqttPayload)
    })
    .then(r => r.json())
    .then(j => {
        if (!(j && j.success)) console.warn('saveSettings: mqtt save returned non-success', j);
    })
    .catch(err => {
        console.warn('saveSettings: failed to save mqtt settings', err);
    })
    .finally(() => {
        // Now save the rest of the general settings and restart as before
        const settings = {
            mqtt_server: document.getElementById('mqtt-server-input').value,
            mqtt_port: parseInt(document.getElementById('mqtt-port-input').value),
            mqtt_user: document.getElementById('mqtt-user-input').value,
            mqtt_pass: document.getElementById('mqtt-pass-input').value,
            mqtt_topic: document.getElementById('mqtt-topic-input').value,
            use_gateway_limits: document.querySelector('input[name="limit-source"]:checked').value === 'gateway',
            pressure_limit: parseFloat(document.getElementById('pressure-limit-input').value),
            temperature_limit: parseFloat(document.getElementById('temperature-limit-input').value),
            web_password: document.getElementById('web-password-input').value
        };

        fetch('/api/settings', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(settings)
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert('✅ บันทึกการตั้งค่าเรียบร้อย! ระบบจะรีสตาร์ทใน 3 วินาที');
                setTimeout(() => {
                    location.reload();
                }, 3000);
            } else {
                alert('❌ เกิดข้อผิดพลาดในการบันทึกการตั้งค่า');
            }
        })
        .catch(error => {
            console.error('Error saving settings:', error);
            alert('❌ เกิดข้อผิดพลาดในการเชื่อมต่อ');
        });
    });
}

// Simple notification fallback used when showNotification is not present
function showNotificationFallback(message, type='info') {
    try {
        // if a nicer notification UI exists, call it
        if (typeof showNotification === 'function') {
            showNotification(message, type);
            return;
        }
    } catch (e) {
        // ignore
    }
    // fallback to alert but non-blocking console log first
    console.log('Notification:', type, message);
    alert(message);
}

// Ensure code uses showNotificationFallback when showNotification is not defined
if (typeof showNotification === 'undefined') {
    window.showNotification = showNotificationFallback;
}

// Override native alert to route through toast/notification UI used by the project
// This avoids changing every alert() call; notifications will use 'info' by default.
try {
    window._nativeAlert = window.alert;
    window.alert = function(msg) {
        try {
            window.showNotification(String(msg), 'info');
        } catch (e) {
            // fallback to native alert if notification system fails
            try { window._nativeAlert(String(msg)); } catch (e2) { /* ignore */ }
        }
    };
} catch (e) {
    // ignore if environment prevents override
}

// --- Lightweight toast notification UI ---
// Create a toast container and helper to show non-blocking messages
(function() {
    const styleId = 'tenergy-toast-styles';
    if (!document.getElementById(styleId)) {
        const css = `
        #tenergy-toast-container { position: fixed; right: 20px; top: 80px; z-index: 9999; display:flex; flex-direction:column; gap:8px; }
        .tenergy-toast { min-width:200px; max-width:420px; padding:10px 14px; border-radius:8px; color:#fff; box-shadow:0 6px 20px rgba(0,0,0,0.12); font-weight:600; }
        .tenergy-toast.info { background: linear-gradient(90deg,#2c3e50,#3498db); }
        .tenergy-toast.success { background: linear-gradient(90deg,#27ae60,#2ecc71); }
        .tenergy-toast.warning { background: linear-gradient(90deg,#f39c12,#f1c40f); color:#222; }
        .tenergy-toast.error { background: linear-gradient(90deg,#c0392b,#e74c3c); }
        .tenergy-toast button { background:transparent; border:0; color:inherit; font-weight:700; margin-left:10px; cursor:pointer; }
        `;
        const s = document.createElement('style'); s.id = styleId; s.appendChild(document.createTextNode(css)); document.head.appendChild(s);
    }

    if (!document.getElementById('tenergy-toast-container')) {
        const cont = document.createElement('div'); cont.id = 'tenergy-toast-container'; document.body.appendChild(cont);
    }

    window.showToast = function(message, type='info', timeout=4000) {
        try {
            const cont = document.getElementById('tenergy-toast-container');
            const toast = document.createElement('div');
            toast.className = `tenergy-toast ${type}`;
            toast.innerHTML = `<span>${message}</span>`;
            // close button
            const btn = document.createElement('button'); btn.textContent = '✕';
            btn.onclick = () => { toast.remove(); };
            toast.appendChild(btn);
            cont.appendChild(toast);
            setTimeout(() => { try { toast.remove(); } catch(e){} }, timeout);
            return toast;
        } catch (e) { console.error('showToast error', e); }
    };

    // Ensure showNotification uses showToast when available
    const originalShowNotification = window.showNotification;
    window.showNotification = function(message, type='info') {
        if (typeof window.showToast === 'function') {
            window.showToast(message, type);
        } else if (typeof originalShowNotification === 'function') {
            originalShowNotification(message, type);
        } else {
            try { window._nativeAlert(String(message)); } catch(e) { console.log(message); }
        }
    };
})();

function resetSettings() {
    if (confirm('คุณต้องการรีเซ็ตการตั้งค่าทั้งหมดหรือไม่?')) {
        fetch('/api/reset', {
            method: 'POST'
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert('✅ รีเซ็ตการตั้งค่าเรียบร้อย! ระบบจะรีสตาร์ทใน 3 วินาที');
                setTimeout(() => {
                    location.reload();
                }, 3000);
            }
        })
        .catch(error => {
            console.error('Error resetting settings:', error);
        });
    }
}

// Restart system without resetting settings
function restartSystem() {
    if (!confirm('Do you want to restart the device (no settings will be changed)?')) return;
    fetch('/api/restart', { method: 'POST' })
        .then(r => r.json())
        .then(j => {
            if (j && j.success) {
                showNotification('Device restarting...', 'info');
                setTimeout(() => location.reload(), 2000);
            } else {
                showNotification('Failed to restart device', 'error');
            }
        })
        .catch(err => {
            console.error('restartSystem error', err);
            showNotification('Network error while requesting restart', 'error');
        });
}

// ==================== Telegram Functions ====================
function loadTelegramSettings() {
    fetch('/api/telegram')
        .then(response => response.json())
        .then(data => {
            document.getElementById('bot-token-input').value = data.bot_token || '';
            document.getElementById('chat-id-input').value = data.chat_id || '';
            document.getElementById('telegram-enabled').checked = data.enabled || false;
        })
        .catch(error => {
            console.error('Error loading telegram settings:', error);
        });
}

function saveTelegramSettings() {
    const settings = {
        bot_token: document.getElementById('bot-token-input').value,
        chat_id: document.getElementById('chat-id-input').value,
        enabled: document.getElementById('telegram-enabled').checked
    };
    
    fetch('/api/telegram', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(settings)
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            alert('✅ บันทึกการตั้งค่า Telegram เรียบร้อย!');
        } else {
            alert('❌ เกิดข้อผิดพลาดในการบันทึกการตั้งค่า');
        }
    })
    .catch(error => {
        console.error('Error saving telegram settings:', error);
        alert('❌ เกิดข้อผิดพลาดในการเชื่อมต่อ');
    });
}

function testTelegramBot() {
    fetch('/api/telegram/test', {
        method: 'POST'
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            alert('✅ ส่งข้อความทดสอบ Telegram เรียบร้อย!');
        } else {
            alert('❌ ไม่สามารถส่งข้อความ Telegram ได้\nกรุณาตรวจสอบ Bot Token และ Chat ID');
        }
    })
    .catch(error => {
        console.error('Error testing telegram bot:', error);
        alert('❌ เกิดข้อผิดพลาดในการเชื่อมต่อ');
    });
}

// ==================== ADXL / GPS / NFC Helpers ====================
function saveAdxlThreshold() {
    const thr = parseFloat(document.getElementById('adxl-threshold').value || '2.0');
    fetch('/api/adxl/threshold', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ threshold: thr })
    })
    .then(r => r.json())
    .then(j => {
        if (j && j.success) {
            showNotification('ADXL threshold saved', 'success');
        } else {
            showNotification('Failed to save ADXL threshold', 'error');
        }
    })
    .catch(err => {
        console.warn('saveAdxlThreshold network error, falling back to localStorage', err);
        // Fallback: save threshold locally so UI keeps the value until device is reachable
        try { localStorage.setItem('adxl_threshold', String(thr)); } catch(e){}
        showNotification('Saved ADXL threshold locally (device unreachable)', 'warning');
    });
}

function saveMqttSettings() {
    const settings = {
        mqtt_server: document.getElementById('mqtt-server-input').value,
        mqtt_port: parseInt(document.getElementById('mqtt-port-input').value) || 1883,
        mqtt_user: document.getElementById('mqtt-user-input').value,
        mqtt_pass: document.getElementById('mqtt-pass-input').value,
        mqtt_topic: document.getElementById('mqtt-topic-input').value || 'sensors/data',
        mqtt_interval: parseInt(document.getElementById('mqtt-interval-input').value) || 5
    };
    fetch('/api/mqtt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings)
    })
    .then(r => r.json())
    .then(j => {
        if (j && j.success) showNotification('MQTT settings saved', 'success');
        else showNotification('Failed to save MQTT settings', 'error');
    })
    .catch(err => {
        console.warn('saveMqttSettings network error, saving to localStorage', err);
        try { localStorage.setItem('mqtt_settings', JSON.stringify(settings)); } catch(e){}
        showNotification('Saved MQTT settings locally (device unreachable)', 'warning');
    });
}

function addNfcId() {
    const id = (document.getElementById('nfc-new-id').value || '').trim();
    if (!id) { showNotification('Please enter an ID', 'warning'); return; }
    fetch('/api/nfc/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: id })
    })
    .then(r => r.json())
    .then(j => {
        if (j && j.success) {
            document.getElementById('nfc-new-id').value = '';
            loadNfcList();
            showNotification('NFC ID added', 'success');
        } else {
            showNotification('Failed to add NFC ID', 'error');
        }
    })
    .catch(err => {
        console.warn('addNfcId network error, adding to local cache', err);
        // Fallback: keep allowed IDs in localStorage under 'nfc_allowed'
        try {
            const key = 'nfc_allowed';
            const raw = localStorage.getItem(key);
            const arr = raw ? JSON.parse(raw) : [];
            if (!arr.includes(id)) arr.push(id);
            localStorage.setItem(key, JSON.stringify(arr));
            document.getElementById('nfc-new-id').value = '';
            loadNfcList();
            showNotification('NFC ID saved locally (device unreachable)', 'warning');
        } catch(e) {
            console.error('local fallback failed', e);
            showNotification('Failed to add NFC ID', 'error');
        }
    });
}

function loadAdxlState() {
    fetch('/api/adxl')
    .then(r => r.json())
    .then(j => {
        if (!j) return;
        document.getElementById('adxl-x').textContent = (j.x || 0).toFixed(2);
        document.getElementById('adxl-y').textContent = (j.y || 0).toFixed(2);
        document.getElementById('adxl-z').textContent = (j.z || 0).toFixed(2);
        document.getElementById('adxl-mag').textContent = (j.mag || 0).toFixed(2);
        // Only update the threshold input if the user is NOT currently editing it
        const thrEl = document.getElementById('adxl-threshold');
        if (typeof j.threshold !== 'undefined' && document.activeElement !== thrEl) {
            thrEl.value = j.threshold;
        }
        // TODO: draw chart when data provided
    })
    .catch(err => {
        console.warn('loadAdxlState failed, using local fallback', err);
        try {
            const stored = localStorage.getItem('adxl_threshold');
            if (stored) document.getElementById('adxl-threshold').value = stored;
        } catch(e){}
    });
}

function loadGpsState() {
    fetch('/api/gps')
    .then(r => r.json())
    .then(j => {
        if (!j) return;
        document.getElementById('gps-lat').textContent = j.lat || '-';
        document.getElementById('gps-lon').textContent = j.lon || '-';
        document.getElementById('gps-speed').textContent = (j.speed || '-') ;
        document.getElementById('gps-sats').textContent = j.sats || '-';
        document.getElementById('gps-time').textContent = j.time || '-';
    })
    .catch(err => {
        console.warn('loadGpsState failed', err);
        // No strong fallback for gps; keep placeholders
    });
}

function loadNfcList() {
    fetch('/api/nfc')
    .then(r => r.json())
    .then(j => {
        if (!j) return;
        document.getElementById('nfc-last-id').textContent = j.last_id || '-';
        document.getElementById('nfc-last-time').textContent = j.last_time || '-';
        const list = document.getElementById('nfc-allowed-list');
        list.innerHTML = '';
        (j.allowed || []).forEach(id => {
            const li = document.createElement('li');
            li.textContent = id;
            const rm = document.createElement('button');
            rm.textContent = 'Remove';
            rm.style.marginLeft = '8px';
            rm.onclick = () => removeNfcId(id);
            li.appendChild(rm);
            list.appendChild(li);
        });
    })
    .catch(err => {
        console.warn('loadNfcList failed, using localStorage fallback', err);
        try {
            const key = 'nfc_allowed';
            const raw = localStorage.getItem(key);
            const arr = raw ? JSON.parse(raw) : [];
            const list = document.getElementById('nfc-allowed-list');
            list.innerHTML = '';
            arr.forEach(id => {
                const li = document.createElement('li');
                li.textContent = id;
                const rm = document.createElement('button');
                rm.textContent = 'Remove'; rm.style.marginLeft = '8px'; rm.onclick = () => removeNfcId(id);
                li.appendChild(rm);
                list.appendChild(li);
            });
        } catch(e) { console.error('nfc local fallback error', e); }
    });
}

function removeNfcId(id) {
    fetch('/api/nfc/remove', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: id })
    })
    .then(r => r.json())
    .then(j => { if (j && j.success) loadNfcList(); else showNotification('Failed to remove NFC ID', 'error'); })
    .catch(err => {
        console.warn('removeNfcId network error, updating localStorage only', err);
        try {
            const key = 'nfc_allowed';
            const raw = localStorage.getItem(key);
            const arr = raw ? JSON.parse(raw) : [];
            const idx = arr.indexOf(id);
            if (idx !== -1) { arr.splice(idx,1); localStorage.setItem(key, JSON.stringify(arr)); }
            loadNfcList();
            showNotification('Removed NFC ID from local cache', 'warning');
        } catch(e) { console.error('local remove failed', e); showNotification('Network error', 'error'); }
    });
}

// Load ADXL/GPS/NFC periodically when in authenticated mode
function setupSensorRefresh() {
    setInterval(() => {
        if (!isAuthenticated) return;
        loadAdxlState();
        loadGpsState();
        loadNfcList();
    }, 3000);
}


// ==================== Log Functions ====================
function refreshLogs() {
    const filter = document.getElementById('log-filter')?.value || 'all';
    
    fetch(`/api/logs?filter=${filter}`)
        .then(response => response.json())
        .then(data => {
            displayLogs(data.logs);
        })
        .catch(error => {
            console.error('Error loading logs:', error);
        });
}

function displayLogs(logs) {
    const logDisplay = document.getElementById('log-display');
    
    if (!logs || logs.length === 0) {
        logDisplay.innerHTML = '<div class="log-entry">ไม่มีข้อมูล Log</div>';
        return;
    }
    
    logDisplay.innerHTML = logs.map(log => {
        const logClass = getLogClass(log.message);
        const time = log.time || 'N/A';                      // ใช้ time field ที่ได้จาก API
        return `<div class="log-entry ${logClass}">[${time}] ${log.message}</div>`;
    }).join('');
    
    // เลื่อนไปที่ log ล่าสุด
    logDisplay.scrollTop = logDisplay.scrollHeight;
}

function getLogClass(message) {
    if (message.toLowerCase().includes('error') || message.toLowerCase().includes('failed')) {
        return 'error';
    } else if (message.toLowerCase().includes('warning') || message.toLowerCase().includes('alert')) {
        return 'warning';
    } else {
        return 'info';
    }
}

function filterLogs() {
    refreshLogs();
}

function clearLogs() {
    if (confirm('คุณต้องการล้าง Log ทั้งหมดหรือไม่?')) {
        fetch('/api/logs', {
            method: 'DELETE'
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                refreshLogs();
                alert('✅ ล้าง Log เรียบร้อย!');
            }
        })
        .catch(error => {
            console.error('Error clearing logs:', error);
        });
    }
}

function downloadLogs() {
    window.open('/api/logs/download', '_blank');
}

// ==================== OTA Functions ====================
function loadOTAInfo() {
    fetch('/api/ota/info')
        .then(response => response.json())
        .then(data => {
            document.getElementById('current-version').textContent = data.version || '1.1.0';
            document.getElementById('build-date').textContent = data.build_date || 'Unknown';
        })
        .catch(error => {
            console.error('Error loading OTA info:', error);
        });
}

function validateFirmware() {
    const fileInput = document.getElementById('firmware-file');
    const fileInfo = document.getElementById('file-info');
    const uploadBtn = document.getElementById('upload-btn');
    
    if (fileInput.files.length === 0) {
        fileInfo.textContent = '';
        uploadBtn.disabled = true;
        return;
    }
    
    const file = fileInput.files[0];
    
    if (!file.name.endsWith('.bin')) {
        fileInfo.textContent = '❌ กรุณาเลือกไฟล์ .bin เท่านั้น';
        fileInfo.className = 'file-info text-error';
        uploadBtn.disabled = true;
        return;
    }
    
    const fileSizeMB = (file.size / (1024 * 1024)).toFixed(2);
    fileInfo.textContent = `✅ ไฟล์: ${file.name} (${fileSizeMB} MB)`;
    fileInfo.className = 'file-info text-success';
    uploadBtn.disabled = false;
}

function uploadFirmware() {
    const fileInput = document.getElementById('firmware-file');
    const progressDiv = document.getElementById('ota-progress');
    const progressFill = document.getElementById('progress-fill');
    const progressText = document.getElementById('progress-text');
    const uploadBtn = document.getElementById('upload-btn');
    
    if (fileInput.files.length === 0) {
        alert('กรุณาเลือกไฟล์ firmware');
        return;
    }
    
    if (!confirm('คุณต้องการอัปเดท firmware หรือไม่?\nระบบจะรีสตาร์ทหลังจากอัปเดทเสร็จ')) {
        return;
    }
    
    const formData = new FormData();
    formData.append('update', fileInput.files[0]);
    
    // แสดง progress bar และปิดปุ่ม
    progressDiv.style.display = 'block';
    uploadBtn.disabled = true;
    uploadBtn.textContent = 'กำลังอัปโหลด...';
    
    const xhr = new XMLHttpRequest();
    
    // ติดตาม progress การอัปโหลด
    xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
            const percentComplete = (e.loaded / e.total) * 100;
            progressFill.style.width = percentComplete + '%';
            progressText.textContent = `อัปโหลด... ${Math.round(percentComplete)}%`;
        }
    });
    
    // เมื่ออัปโหลดเสร็จ
    xhr.addEventListener('load', () => {
        if (xhr.status === 200) {
            try {
                const response = JSON.parse(xhr.responseText);
                if (response.success) {
                    progressText.textContent = '✅ อัปเดทเสร็จสิ้น! กำลังรีสตาร์ท...';
                    progressFill.style.width = '100%';
                    
                    // รอ 3 วินาทีแล้วรีโหลดหน้า
                    setTimeout(() => {
                        location.reload();
                    }, 3000);
                } else {
                    throw new Error(response.message || 'Unknown error');
                }
            } catch (error) {
                alert(`❌ เกิดข้อผิดพลาดในการอัปเดท firmware: ${error.message}`);
                resetUploadForm();
            }
        } else {
            alert(`❌ เกิดข้อผิดพลาดในการอัปเดท firmware (Status: ${xhr.status})`);
            resetUploadForm();
        }
    });
    
    // เมื่อเกิดข้อผิดพลาดในการเชื่อมต่อ
    xhr.addEventListener('error', () => {
        alert('❌ เกิดข้อผิดพลาดในการเชื่อมต่อ');
        resetUploadForm();
    });
    
    // เมื่อถูกยกเลิก
    xhr.addEventListener('abort', () => {
        alert('❌ การอัปโหลดถูกยกเลิก');
        resetUploadForm();
    });
    
    // ส่งไฟล์
    xhr.open('POST', '/api/ota/upload');
    xhr.send(formData);
}

// ฟังก์ชันรีเซ็ตฟอร์มอัปโหลด
function resetUploadForm() {
    const progressDiv = document.getElementById('ota-progress');
    const uploadBtn = document.getElementById('upload-btn');
    const fileInput = document.getElementById('firmware-file');
    
    progressDiv.style.display = 'none';
    uploadBtn.disabled = false;
    uploadBtn.textContent = 'อัปโหลด Firmware';
    fileInput.value = '';
    validateFirmware(); // ตรวจสอบไฟล์ใหม่
}

// ==================== Control Functions ====================
function testBuzzer() {
    fetch('/api/control/buzzer', {
        method: 'POST'
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            console.log('Buzzer tested successfully');
        }
    })
    .catch(error => {
        console.error('Error testing buzzer:', error);
    });
}

function toggleRelay() {
    fetch('/api/control/relay', {
        method: 'POST'
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            alert(`✅ Relay ${data.state ? 'เปิด' : 'ปิด'}`);
            // อัพเดทสถานะ relay ทันที
            loadSystemData();
        }
    })
    .catch(error => {
        console.error('Error toggling relay:', error);
    });
}

function refreshData() {
    loadSystemData();
    loadNodeData();
    alert('✅ รีเฟรชข้อมูลเรียบร้อย!');
}

function clearWiFiCredentials() {
    if (confirm('คุณต้องการลบข้อมูล WiFi ทั้งหมดหรือไม่?\nระบบจะเข้าสู่โหมด AP หลังจากรีสตาร์ท')) {
        fetch('/api/wifi/clear', {
            method: 'POST'
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert('✅ ลบข้อมูล WiFi เรียบร้อย! ระบบจะรีสตาร์ทใน 3 วินาที');
                setTimeout(() => {
                    location.reload();
                }, 3000);
            }
        })
        .catch(error => {
            console.error('Error clearing WiFi credentials:', error);
        });
    }
}

// ==================== Utility Functions ====================
function formatUptime(seconds) {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (days > 0) {
        return `${days}d ${hours}h ${minutes}m`;
    } else if (hours > 0) {
        return `${hours}h ${minutes}m`;
    } else {
        return `${minutes}m`;
    }
}

function formatLastUpdate(timestamp) {
    if (!timestamp) return 'Never';
    
    const now = Date.now();
    const diff = Math.floor((now - timestamp) / 1000);
    
    if (diff < 60) {
        return `${diff} วินาทีที่แล้ว`;
    } else if (diff < 3600) {
        return `${Math.floor(diff / 60)} นาทีที่แล้ว`;
    } else {
        return `${Math.floor(diff / 3600)} ชั่วโมงที่แล้ว`;
    }
}

function formatTime(timestamp) {
    // ถ้า timestamp เป็น Unix timestamp ในหน่วย milliseconds
    const date = new Date(timestamp * 1000);
    return date.toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
}

// ==================== Auto Refresh ====================
function setupAutoRefresh() {
    // รีเฟรชข้อมูลทุก 30 วินาที
    dataRefreshInterval = setInterval(() => {
        if (isAuthenticated) {
            loadSystemData();
            loadNodeData();
        }
    }, 30000);
}

// ==================== Event Listeners ====================
document.addEventListener('DOMContentLoaded', function() {
    // ตรวจสอบการ login เมื่อหน้าโหลด
    const passwordModal = document.getElementById('password-modal');
    if (passwordModal) {
        passwordModal.style.display = 'flex';
    }
    
    // Enter key สำหรับ password
    const passwordInput = document.getElementById('password-input');
    if (passwordInput) {
        passwordInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                checkPassword();
            }
        });
    }
});

// ==================== Error Handling ====================
window.addEventListener('error', function(e) {
    console.error('JavaScript Error:', e.error);
});

// ==================== CSS Styles for Dynamic Content ====================
const additionalCSS = `
<style>
.node-data-card {
    background: rgba(255, 255, 255, 0.9);
    border-radius: 12px;
    padding: 20px;
    box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
    margin-bottom: 20px;
}

.node-data-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
    gap: 15px;
    margin-bottom: 20px;
}

.data-item {
    display: flex;
    justify-content: space-between;
    padding: 10px;
    background: rgba(236, 240, 241, 0.5);
    border-radius: 8px;
}

.data-item .label {
    font-weight: 600;
    color: #7f8c8d;
}

.data-item .value {
    font-weight: 600;
    color: #2c3e50;
}

.limits-info {
    background: rgba(241, 196, 15, 0.1);
    border-radius: 8px;
    padding: 15px;
    border-left: 4px solid #f1c40f;
}

.limits-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 10px;
    margin-top: 10px;
}

.limit-item {
    display: flex;
    justify-content: space-between;
    padding: 5px 0;
}

.limit-item .label {
    font-weight: 600;
    color: #f39c12;
}

.limit-item .value {
    font-weight: 600;
    color: #2c3e50;
}
</style>
`;

// เพิ่ม CSS styles ลงใน head
document.head.insertAdjacentHTML('beforeend', additionalCSS);

// ฟังก์ชันแสดง Add Node Modal
function showAddNodeModal() {
  document.getElementById('addNodeModal').style.display = 'block';
}

// ฟังก์ชันซ่อน Add Node Modal
function hideAddNodeModal() {
  document.getElementById('addNodeModal').style.display = 'none';
  // รีเซ็ตฟอร์ม
  document.getElementById('newNodeId').value = '';
  document.getElementById('newNodeName').value = '';
  document.getElementById('newNodePressureLimit').value = '10.0';
  document.getElementById('newNodeTempLimit').value = '80.0';
  document.getElementById('newNodeNote').value = '';
}

// ฟังก์ชันเพิ่ม Node ใหม่
async function addNewNode() {
  const nodeId = document.getElementById('newNodeId').value.trim();
  const nodeName = document.getElementById('newNodeName').value.trim();
  const pressureLimit = parseFloat(document.getElementById('newNodePressureLimit').value);
  const tempLimit = parseFloat(document.getElementById('newNodeTempLimit').value);
  const note = document.getElementById('newNodeNote').value.trim();
  
  if (!nodeId) {
    alert('กรุณาใส่ Node ID');
    return;
  }
  
  const nodeData = {
    id: nodeId,
    name: nodeName || nodeId,
    pressureLimit: pressureLimit,
    temperatureLimit: tempLimit,
    note: note,
    status: 'manual_added',
    timestamp: Date.now()
  };
  
    try {
        const result = await safeFetchJson('/api/nodes/add', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(nodeData)
        }).catch(e => { throw e; });

        if (result && result.success) {
            hideAddNodeModal();
            try { showNotification('เพิ่ม Node สำเร็จ: ' + nodeId, 'success'); } catch(e){ showNotificationFallback('เพิ่ม Node สำเร็จ: ' + nodeId, 'success'); }
            // refresh using canonical client function
            if (typeof loadNodeData === 'function') loadNodeData();
            else if (typeof loadNodes === 'function') loadNodes();
        } else {
            const msg = (result && result.message) ? result.message : 'Unknown error';
            console.warn('addNewNode failed:', msg, result);
            try { showNotification('เกิดข้อผิดพลาด: ' + msg, 'error'); } catch(e){ alert('เกิดข้อผิดพลาด: ' + msg); }
        }
    } catch (error) {
        console.error('Error adding node (network/parse):', error);
        try { showNotification('เกิดข้อผิดพลาดในการเพิ่ม Node', 'error'); } catch(e){ alert('เกิดข้อผิดพลาดในการเพิ่ม Node'); }
    }
}

// compatibility alias: some code calls loadNodes()
function loadNodes() {
        if (typeof loadNodeData === 'function') return loadNodeData();
}
