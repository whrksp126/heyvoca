import { compareVersions, updateKind } from '../src/v2/lib/appVersion'

test('x.y.z 를 숫자로 비교한다', () => {
  expect(compareVersions('1.2.0', '1.10.0')).toBe(-1)
  expect(compareVersions('1.2.0', '1.2.0')).toBe(0)
  expect(compareVersions('2.0.0', '1.9.9')).toBe(1)
  expect(compareVersions('1.2', '1.2.0')).toBe(0)
  expect(compareVersions('1.2', '1.2.1')).toBe(-1)
})

test('읽을 수 없는 값은 같다고 본다(안내 안 띄움)', () => {
  expect(compareVersions('1.2.0', undefined)).toBe(0)
  expect(compareVersions('1.2.0', '')).toBe(0)
  expect(compareVersions('1.2.0', '1.3.0-beta')).toBe(0)
})

test('안내 종류', () => {
  const data = { min_app_version: '1.2.0', app_ios_version: '1.3.0', app_android_version: '1.2.0' }
  expect(updateKind('1.1.9', data, 'android')).toBe('force')
  expect(updateKind('1.2.0', data, 'ios')).toBe('optional')
  expect(updateKind('1.2.0', data, 'android')).toBeNull()
  expect(updateKind('1.4.0', data, 'ios')).toBeNull()
  expect(updateKind('1.2.0', null, 'ios')).toBeNull()
})
