import { syncFirebaseToMysql } from '../../scripts/sync-firebase-to-mysql.js';
import sseHub from '../sse/sseHub.js';

export async function handleSyncFirebaseToMysql(req, res) {
  console.log('🔄 [API] Menerima permintaan sinkronisasi Firebase RTDB -> MySQL...');
  try {
    const stats = await syncFirebaseToMysql();

    // Broadcast SSE update ke seluruh browser yang sedang terbuka
    sseHub.broadcast({
      gateUpdatedAt: Date.now(),
      unloadingUpdatedAt: Date.now(),
      scheduleUpdatedAt: Date.now(),
      fuSellerUpdatedAt: Date.now(),
      createPoUpdatedAt: Date.now(),
      lastAction: 'FULL_FIREBASE_MYSQL_SYNC'
    });

    res.json({
      success: true,
      message: 'Sinkronisasi dari Firebase RTDB ke database MySQL berhasil diselesaikan!',
      stats
    });
  } catch (err) {
    console.error('❌ Error handleSyncFirebaseToMysql:', err);
    res.status(500).json({
      success: false,
      message: 'Gagal melakukan sinkronisasi Firebase ke MySQL: ' + (err.message || err)
    });
  }
}
