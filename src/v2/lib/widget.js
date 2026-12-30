// 홈 화면·잠금 화면 위젯 — 연속 학습 내용을 네이티브(HeyWidget)에 보내고, 위젯이 놓였는지 묻는다.
import { NativeModules } from 'react-native'
import { backendUrl } from '../../webutils/common'
import { buildWidgetPlan } from './widgetPlan'

const native = () => NativeModules.HeyWidget
// base — 위젯이 시즌 디자인을 직접 받아 올 서버
const send = (data) => { try { native()?.update(JSON.stringify({ kind: 'streak', base: backendUrl, data })) } catch { /* 위젯은 앱 사용을 막지 않는다 */ } }

/** 연속 학습(/v2/home 의 streak)이 바뀔 때마다 보낸다 */
export function pushWidget(streak) {
  const plan = buildWidgetPlan(streak)
  if (plan.length) send({ plan })
}

/** 로그아웃·계정 삭제 — 앞 사람의 기록이 홈 화면에 남지 않게 비운다 */
export function clearWidget() { send({ plan: [] }) }

/** { home 놓인 홈 위젯 수, lock 놓인 잠금 화면 위젯 수, pin 앱에서 바로 추가할 수 있나, lockable 잠금 위젯을 쓸 수 있나 } — 모르면 null */
export async function widgetStatus() {
  try { return (await native()?.status()) || null } catch { return null }
}

/** Android — 시스템의 '홈 화면에 추가' 창을 띄운다. size: small | medium. 못 띄우면 false */
export async function pinWidget(size = 'small') {
  try { return !!(await native()?.pin(size)) } catch { return false }
}
