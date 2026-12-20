// Dao động gió của tháp (phóng đại để nhìn thấy) + quả lắc giảm chấn lắc ngược pha.
// Dùng với builder có setSway(dx, damp) (builders/tower.js). Chỉ chạy khi đạo cụ không bị ẩn trong cảnh
// ("hide": ["sway"] để tắt). Tham số: amp (m lệch đỉnh), damp (m lệch quả lắc), period (giây), damped (true: biên độ tắt dần).
import * as THREE from 'three';

export default function buildingSway({ building, amp = 6, damp = 1.6, period = 3.2, damped = false }) {
  const group = new THREE.Group();
  return {
    group,
    update(ctx) {
      if (!building?.setSway) return;
      const on = group.visible, k = damped ? Math.exp(-ctx.u * 2.2) : 1;
      const w = Math.sin((ctx.t / period) * Math.PI * 2);
      building.setSway(on ? amp * k * w : 0, on ? damp * w : 0);
    },
  };
}
